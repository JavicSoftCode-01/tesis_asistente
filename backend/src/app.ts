import cors from '@fastify/cors';
import fastifyJwt from '@fastify/jwt';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';
import Fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { env } from './config/env.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { contactsRoutes } from './modules/contacts/contacts.routes.js';
import { sosRoutes } from './modules/sos/sos.routes.js';
import { visionRoutes } from './modules/vision/vision.routes.js';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Polyfill seguro BigInt toJSON para serialización Fastify
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    return this.toString();
  };
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { id_usuario: string; correo: string; rol: string };
    user: { id_usuario: string; correo: string; rol: string };
  }
}

export function buildApp(): FastifyInstance {
  const app = Fastify({
    bodyLimit: 10 * 1024 * 1024,
    logger: {
      level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
    },
  });

  // CORS
  app.register(cors, {
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN,
  });

  // JWT Plugin
  app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  });

  // Decorador de autenticación reutilizable
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Token de acceso no válido o ausente',
      });
    }
  });

  // Static folder for APK downloads
  const publicDir = path.resolve(__dirname, '..', 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  app.register(fastifyStatic, {
    root: publicDir,
    prefix: '/public/',
  });

  // Healthcheck
  app.get('/health', async () => {
    return {
      status: 'ok',
      service: 'tesis-asistente-backend',
      timestamp: new Date().toISOString(),
    };
  });

  // Endpoint de Auto-Actualización de APK
  app.get('/api/app/latest-version', async () => {
    const versionFile = path.resolve(publicDir, 'updates', 'version.json');
    if (fs.existsSync(versionFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
        return data;
      } catch {
        // Fallback
      }
    }
    return {
      version: '1.0.1',
      apkUrl: `http://${env.HOST === '0.0.0.0' ? '10.39.207.111' : env.HOST}:${env.PORT}/public/updates/AsistenteVisual.apk`,
      changelog: 'Versión inicial con persistencia nativa en teléfono',
      mandatory: false,
    };
  });

  // Registro de Módulos REST
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(contactsRoutes, { prefix: '/api/contacts' });
  app.register(sosRoutes, { prefix: '/api/sos' });
  app.register(visionRoutes, { prefix: '/api/vision' });

  return app;
}
