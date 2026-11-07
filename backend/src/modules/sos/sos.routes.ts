import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { cancelSosSchema, dispatchSosSchema } from './sos.schema.js';
import { SosService } from './sos.service.js';

export const sosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const sosService = new SosService();

  // All SOS routes require authentication
  app.addHook('onRequest', app.authenticate);

  // POST /api/sos/dispatch
  app.post('/dispatch', async (request, reply) => {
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
      const id_usuario = BigInt(request.user.id_usuario);
      const result = await sosService.dispatch(id_usuario, parseResult.data);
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
  app.post('/cancel', async (request, reply) => {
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
