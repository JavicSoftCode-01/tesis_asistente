import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { cancelSosSchema, dispatchSosSchema } from './sos.schema.js';
import { SosService } from './sos.service.js';

export const sosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const sosService = new SosService();

  // POST /api/sos/dispatch (acepta JWT si está presente, o respaldo por correo_usuario para emergencias)
  app.post('/dispatch', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      // Permitir despacho SOS aunque no haya JWT activo (ej. sesión local/token expirado)
    }

    const parseResult = dispatchSosSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de alerta SOS fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const jwtUserId = (request.user as any)?.id_usuario
        ? BigInt((request.user as any).id_usuario)
        : null;
      const result = await sosService.dispatch(jwtUserId, parseResult.data);
      return reply.status(201).send({
        statusCode: 201,
        ...result,
      });
    } catch (err: any) {
      const status = err.statusCode || 500;
      return reply.status(status).send({
        statusCode: status,
        error: err.name || 'Error',
        message: err.message,
      });
    }
  });

  // POST /api/sos/cancel
  app.post('/cancel', { onRequest: [app.authenticate] }, async (request, reply) => {
    const parseResult = cancelSosSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Parámetros de cancelación inválidos',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const id_usuario = BigInt(request.user.id_usuario);
      const result = await sosService.cancel(id_usuario, parseResult.data);
      return reply.send({
        statusCode: 200,
        ...result,
      });
    } catch (err: any) {
      const status = err.statusCode || 400;
      return reply.status(status).send({
        statusCode: status,
        error: err.code || err.name || 'Error',
        message: err.message,
      });
    }
  });
};
