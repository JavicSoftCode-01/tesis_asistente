import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { describeSchema, ocrScanSchema } from './vision.schema.js';
import { VisionService } from './vision.service.js';

export const visionRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const visionService = new VisionService();

  // GET /api/vision/status - Verifica disponibilidad de red/modelos sin enviar frame de imagen
  app.get('/status', async (_request, reply) => {
    const status = await visionService.checkModelsAvailability();
    return reply.send({
      statusCode: 200,
      ...status,
    });
  });

  // POST /api/vision/ocr-scan
  app.post('/ocr-scan', async (request, reply) => {
    const parseResult = ocrScanSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de imagen OCR fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      // Usuario autenticado opcional
      const id_usuario = (request.user as any)?.id_usuario
        ? BigInt((request.user as any).id_usuario)
        : null;

      const result = await visionService.scanOcr(id_usuario, parseResult.data);
      return reply.send({
        statusCode: 200,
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

  // POST /api/vision/describe
  app.post('/describe', async (request, reply) => {
    const parseResult = describeSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de descripción visual fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const id_usuario = (request.user as any)?.id_usuario
        ? BigInt((request.user as any).id_usuario)
        : null;

      const result = await visionService.describeScene(id_usuario, parseResult.data);
      return reply.send({
        statusCode: 200,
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
};
