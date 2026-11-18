import { FastifyInstance, FastifyPluginAsync, FastifyReply } from 'fastify';
import { eventoSchema, finSesionSchema, inicioSesionSchema } from './actividad.schema.js';
import { ActividadService } from './actividad.service.js';

const invalido = (reply: FastifyReply, errores: { message: string }[]) =>
  reply.status(400).send({
    statusCode: 400,
    error: 'Bad Request',
    message: 'Datos de actividad inválidos',
    diagnostics: errores.map((e) => e.message),
  });

/**
 * /api/actividad — la app registra aquí sus sesiones y el uso de secciones.
 * La app las envía en segundo plano y no espera por ellas.
 */
export const actividadRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const servicio = new ActividadService();
  app.addHook('onRequest', app.authenticate);

  // POST /api/actividad/sesion/inicio
  app.post('/sesion/inicio', async (request, reply) => {
    const r = inicioSesionSchema.safeParse(request.body ?? {});
    if (!r.success) return invalido(reply, r.error.errors);
    const sesion = await servicio.iniciarSesion(BigInt(request.user.id_usuario), r.data.dispositivo);
    return reply.status(201).send({ statusCode: 201, ...sesion });
  });

  // POST /api/actividad/sesion/fin
  app.post('/sesion/fin', async (request, reply) => {
    const r = finSesionSchema.safeParse(request.body ?? {});
    if (!r.success) return invalido(reply, r.error.errors);
    const res = await servicio.cerrarSesion(BigInt(request.user.id_usuario), r.data.id_sesion_app);
    return reply.send({ statusCode: 200, ...res });
  });

  // POST /api/actividad/evento
  app.post('/evento', async (request, reply) => {
    const r = eventoSchema.safeParse(request.body);
    if (!r.success) return invalido(reply, r.error.errors);
    await servicio.registrarEvento(BigInt(request.user.id_usuario), r.data);
    return reply.status(201).send({ statusCode: 201, registrado: true });
  });
};
