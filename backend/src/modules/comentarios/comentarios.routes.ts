import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import prisma from '../../config/database.js';

export const SECCIONES_COMENTARIO = [
  'General',
  'Detección de objetos',
  'Escáner visual',
  'Práctica de voz',
  'Historial',
  'Contactos',
  'Alerta SOS',
] as const;

const comentarioSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(3, 'El comentario debe tener al menos 3 caracteres')
    .max(1000, 'El comentario no puede superar los 1000 caracteres'),
  seccion: z.enum(SECCIONES_COMENTARIO).optional(),
});

/** /api/comentarios — el usuario envía su opinión desde Ajustes (la revisa el admin). */
export const comentariosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.addHook('onRequest', app.authenticate);

  // POST /api/comentarios
  app.post('/', async (request, reply) => {
    const r = comentarioSchema.safeParse(request.body);
    if (!r.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: r.error.errors[0]?.message ?? 'Comentario inválido',
        diagnostics: r.error.errors.map((e) => e.message),
      });
    }
    const c = await prisma.comentario.create({
      data: {
        id_usuario: BigInt(request.user.id_usuario),
        texto: r.data.texto,
        seccion: r.data.seccion ?? null,
      },
    });
    return reply.status(201).send({
      statusCode: 201,
      message: 'Comentario enviado',
      comentario: { id: c.id_comentario.toString(), fecha: c.creado_en.toISOString() },
    });
  });
};
