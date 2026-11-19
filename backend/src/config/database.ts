import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { logger } from './logs.js';

// Polyfill seguro para serialización de campos BigInt en respuestas JSON de Fastify / Express
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as { toJSON?: () => string }).toJSON) {
  (BigInt.prototype as { toJSON?: () => string }).toJSON = function () {
    return this.toString();
  };
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Los avisos de Prisma pasan por el logger del proyecto (terminal + archivo; los warn también a la BD).
 * Los errores de Prisma van solo a terminal/archivo: el error real ya lo registra quien lo maneja
 * (respuesta 5xx o catch con logger), así no se duplica en la pestaña Errores.
 */
function crearCliente(): PrismaClient {
  const cliente = new PrismaClient({
    log: [
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });
  cliente.$on('warn', (e) => logger.warn(`[Prisma] ${e.message}`, { codigo: 'PRISMA_WARN' }));
  cliente.$on('error', (e) =>
    logger.error(`[Prisma] ${e.message}`, { codigo: 'PRISMA_ERROR', soloArchivo: true })
  );
  return cliente as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? crearCliente();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
