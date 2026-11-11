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

  // GET /api/vision/local-model-info - Información y manifiesto del modelo multimodal local
  app.get('/local-model-info', async (_request, reply) => {
    return reply.send({
      statusCode: 200,
      modelId: 'gemma-4-26b-a4b-it-iq2',
      version: '2.0.0',
      files: [
        {
          fileName: 'gemma-4-26B-mmproj-BF16.gguf',
          downloadUrl: '/public/models/gemma-4-26B-mmproj-BF16.gguf',
          directUrl:
            'https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/resolve/main/mmproj-BF16.gguf',
          sizeBytes: 1194828256,
        },
        {
          fileName: 'gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
          downloadUrl: '/public/models/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
          directUrl:
            'https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/resolve/main/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
          sizeBytes: 9922480608,
        },
      ],
      fileName: 'gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
      downloadUrl: '/public/models/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
      sizeBytes: 9922480608,
      sha256: 'gemma4-26b-a4b-moe-iq2-xxs-2026',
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
