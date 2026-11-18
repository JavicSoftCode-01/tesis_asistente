import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { guardarRegistro } from './registro.service.js';

const logSchema = z.object({
  nivel: z.enum(['ERROR', 'ADVERTENCIA', 'INFO']).default('ERROR'),
  mensaje: z.string().min(1).max(2000),
  ruta: z.string().max(255).optional(),
  codigo: z.string().max(50).optional(),
  dispositivo: z.string().max(100).optional(),
  version_app: z.string().max(30).optional(),
  modelo: z.string().max(100).optional(),
  stack: z.string().max(20_000).optional(),
});

// Límite simple en memoria para que un cliente con fallos repetidos no inunde la tabla
const ventana = new Map<string, { inicio: number; n: number }>();
const MAX_POR_MINUTO = 30;

function permitido(clave: string): boolean {
  const ahora = Date.now();
  const v = ventana.get(clave);
  if (!v || ahora - v.inicio > 60_000) {
    if (ventana.size > 5000) ventana.clear();
    ventana.set(clave, { inicio: ahora, n: 1 });
    return true;
  }
  v.n += 1;
  return v.n <= MAX_POR_MINUTO;
}

/**
 * POST /api/logs — la app reporta sus fallos (permiso de cámara denegado, errores no controlados...).
 * El token es opcional: si viene y es válido, el registro se asocia al usuario.
 */
export const registrosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.post('/', { bodyLimit: 64 * 1024 }, async (request, reply) => {
    if (!permitido(request.ip)) {
      return reply.status(429).send({ statusCode: 429, error: 'Too Many Requests', message: 'Demasiados registros' });
    }
    const r = logSchema.safeParse(request.body);
    if (!r.success) {
      return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Registro inválido' });
    }
    let id_usuario: string | null = null;
    try {
      await request.jwtVerify();
      id_usuario = request.user.id_usuario;
    } catch {
      // Sin sesión: se guarda sin usuario
    }
    await guardarRegistro({ ...r.data, origen: 'APP', id_usuario });
    return reply.status(201).send({ statusCode: 201, registrado: true });
  });
};
