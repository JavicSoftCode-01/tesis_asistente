import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

// Polyfill seguro para serialización de campos BigInt en respuestas JSON de Fastify / Express
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as { toJSON?: () => string }).toJSON) {
  (BigInt.prototype as { toJSON?: () => string }).toJSON = function () {
    return this.toString();
  };
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
