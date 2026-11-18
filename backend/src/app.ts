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
import { adminRoutes } from './modules/admin/admin.routes.js';
import { actividadRoutes } from './modules/actividad/actividad.routes.js';
import { comentariosRoutes } from './modules/comentarios/comentarios.routes.js';
import { registrosRoutes } from './modules/registros/registros.routes.js';
import { registrar } from './modules/registros/registro.service.js';
import { streamLogs } from './config/logs.js';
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

declare module 'fastify' {
  interface FastifyRequest {
    /** Marca que el error de esta petición ya quedó en registros_error */
    errorRegistrado?: boolean;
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
    // Logs: terminal + archivo diario (todos los niveles) + BD para warn/error (config/logs.ts)
    logger: {
      level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
      stream: streamLogs,
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          '*.password',
          '*.password_hash',
          '*.token',
          '*.imagen_base64',
        ],
        censor: '[OCULTO]',
      },
    },
    // Se reemplaza el log doble de Fastify por una línea por petición (hook onResponse)
    disableRequestLogging: true,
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

  // ---------------------------------------------------------------
  // Registro de errores del servidor (CU20) — nunca bloquea la respuesta
  // ---------------------------------------------------------------
  const usuarioDe = (request: FastifyRequest): string | null => {
    if (request.user?.id_usuario) return request.user.id_usuario;
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    try {
      return app.jwt.verify<{ id_usuario: string }>(auth.slice(7)).id_usuario ?? null;
    } catch {
      return null;
    }
  };
  const dispositivoDe = (request: FastifyRequest): string | null => {
    const ua = String(request.headers['user-agent'] ?? '');
    if (!ua) return null;
    if (/Android/i.test(ua)) return 'Android';
    if (/iPhone|iPad|iOS/i.test(ua)) return 'iOS';
    if (/Mozilla|Chrome|Safari|Firefox|Edg/i.test(ua)) return 'Navegador · PC';
    return ua.slice(0, 100);
  };

  // Una línea por petición en terminal y archivo: EXITO (2xx/3xx), RECHAZADO (4xx) o ERROR (5xx).
  // persistido: true → no se duplica en la BD (los 5xx ya se guardan abajo con más detalle).
  app.addHook('onResponse', async (request, reply) => {
    const status = reply.statusCode;
    const ruta = request.routeOptions?.url ?? request.url.split('?')[0];
    const datos = {
      resultado: status < 400 ? 'EXITO' : status < 500 ? 'RECHAZADO' : 'ERROR',
      metodo: request.method,
      ruta,
      status,
      ms: Math.round(reply.elapsedTime),
      persistido: true,
    };
    const msg = `${request.method} ${ruta} ${status} en ${datos.ms} ms`;
    if (status >= 500) request.log.error(datos, msg);
    else request.log.info(datos, msg);
  });

  // Errores no controlados: se guardan con stack saneado
  app.setErrorHandler((error: any, request, reply) => {
    const status = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    if (status >= 500) {
      request.errorRegistrado = true;
      registrar({
        nivel: 'ERROR',
        origen: 'SERVIDOR',
        mensaje: error.message || 'Error interno del servidor',
        id_usuario: usuarioDe(request),
        ruta: request.routeOptions?.url ?? request.url,
        metodo_http: request.method,
        codigo: error.code ?? status,
        dispositivo: dispositivoDe(request),
        stack: error.stack,
      });
    }
    return reply.status(status).send({
      statusCode: status,
      error: status >= 500 ? 'Internal Server Error' : error.name || 'Error',
      message: status >= 500 ? 'Ocurrió un error interno. Inténtalo más tarde.' : error.message,
    });
  });

  // Respuestas 5xx que los módulos manejan por su cuenta (try/catch propio)
  app.addHook('onSend', async (request, reply, payload) => {
    if (reply.statusCode >= 500 && !request.errorRegistrado && !request.url.startsWith('/api/logs')) {
      let mensaje = `Respuesta ${reply.statusCode}`;
      let codigo: string | number = reply.statusCode;
      if (typeof payload === 'string') {
        try {
          const cuerpo = JSON.parse(payload);
          if (cuerpo?.message) mensaje = String(cuerpo.message);
          if (cuerpo?.errorCode || cuerpo?.code) codigo = cuerpo.errorCode ?? cuerpo.code;
        } catch {
          // cuerpo no JSON
        }
      }
      registrar({
        nivel: 'ERROR',
        origen: 'SERVIDOR',
        mensaje,
        id_usuario: usuarioDe(request),
        ruta: request.routeOptions?.url ?? request.url,
        metodo_http: request.method,
        codigo,
        dispositivo: dispositivoDe(request),
      });
    }
    return payload;
  });

  // Registro de Módulos REST
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(contactsRoutes, { prefix: '/api/contacts' });
  app.register(sosRoutes, { prefix: '/api/sos' });
  app.register(visionRoutes, { prefix: '/api/vision' });
  app.register(adminRoutes, { prefix: '/api/admin' });
  app.register(actividadRoutes, { prefix: '/api/actividad' });
  app.register(comentariosRoutes, { prefix: '/api/comentarios' });
  app.register(registrosRoutes, { prefix: '/api/logs' });

  return app;
}
