import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { describeSchema, navigateSchema, ocrScanSchema } from './vision.schema.js';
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

  // GET /api/vision/local-model-info - Información del motor de visión local embebido (ML Kit + EfficientNet-Lite2)
  app.get('/local-model-info', async (_request, reply) => {
    return reply.send({
      statusCode: 200,
      modelId: 'mlkit-dual-bundled-v2',
      version: '7.0.0',
      bundled: true,
      engines: [
        'mlkit-text-recognition',
        'mlkit-image-labeling',
        'efficientnet-lite2-tflite',
        'mlkit-object-detection',
      ],
      files: [],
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

  // POST /api/vision/navigate - Guía peatonal en vivo (solo Gemini API + respaldos)
  app.post('/navigate', async (request, reply) => {
    const parseResult = navigateSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de imagen para navegación fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const id_usuario = (request.user as any)?.id_usuario
        ? BigInt((request.user as any).id_usuario)
        : null;

      const result = await visionService.analyzeNavigationScene(id_usuario, parseResult.data);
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
