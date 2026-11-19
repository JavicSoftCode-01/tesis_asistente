import { FastifyReply } from 'fastify';

/**
 * Evita exponer trazas técnicas, rutas de archivos o errores internos de Prisma al cliente/lector de voz.
 */
export function sendSafeRouteError(
  reply: FastifyReply,
  err: any,
  defaultStatus: number = 500
) {
  const rawMsg = String(err?.message || '');
  const rawName = String(err?.name || '');
  const status = typeof err?.statusCode === 'number' ? err.statusCode : defaultStatus;

  const isInternalOrDbLeak =
    status >= 500 ||
    rawName.includes('Prisma') ||
    /Invalid `|invocation in|Authentication failed against database|ECONNREFUSED|C:\\|\/src\//i.test(
      rawMsg
    );

  if (isInternalOrDbLeak) {
    console.error('[HTTP Error Sanitized]', rawName, rawMsg);
    const safeStatus = status >= 500 ? status : 503;
    return reply.status(safeStatus).send({
      statusCode: safeStatus,
      error: 'Service Unavailable',
      code: 'SERVER_ERROR',
      message: 'Servicio no disponible en este momento. Intenta más tarde.',
    });
  }

  return reply.status(status).send({
    statusCode: status,
    error: err?.name || 'Error',
    ...(err?.code ? { code: err.code } : {}),
    message: rawMsg || 'No se pudo completar la operación.',
  });
}
