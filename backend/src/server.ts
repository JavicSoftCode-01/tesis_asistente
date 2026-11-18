import { buildApp } from './app.js';
import { env } from './config/env.js';
import { DIRECTORIO_LOGS, RETENCION_ARCHIVOS_DIAS, limpiarArchivosViejos, logger } from './config/logs.js';
import {
  RETENCION_BD_DIAS,
  guardarRegistro,
  limpiarRegistrosViejos,
} from './modules/registros/registro.service.js';

const app = buildApp();

// ---------------------------------------------------------------
// Fallos fuera de una petición: antes solo salían por la terminal (o se perdían)
// ---------------------------------------------------------------
process.on('unhandledRejection', (razon) => {
  const err = razon instanceof Error ? razon : new Error(String(razon));
  logger.error(`Promesa rechazada sin capturar: ${err.message}`, { err, codigo: 'UNHANDLED_REJECTION' });
});

process.on('uncaughtException', (err) => {
  // Se guarda antes de terminar el proceso (máximo 1,5 s de espera), como hace Node por defecto
  const guardado = guardarRegistro({
    nivel: 'ERROR',
    origen: 'SERVIDOR',
    mensaje: `Excepción no controlada: ${err.message}`,
    codigo: 'UNCAUGHT_EXCEPTION',
    stack: err.stack,
  });
  void Promise.race([guardado, new Promise((r) => setTimeout(r, 1500))]).finally(() => process.exit(1));
});

// ---------------------------------------------------------------
// Retención: archivos de log (14 días) y registros_error (90 días), al iniciar y cada 24 h
// ---------------------------------------------------------------
async function aplicarRetencion() {
  const archivos = limpiarArchivosViejos();
  const filas = await limpiarRegistrosViejos();
  if (archivos || filas) {
    logger.info(`Retención de logs: ${archivos} archivo(s) y ${filas} registro(s) antiguos eliminados`, {
      retencionArchivosDias: RETENCION_ARCHIVOS_DIAS,
      retencionBdDias: RETENCION_BD_DIAS,
    });
  }
}

async function start() {
  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    logger.exito(`Servidor iniciado en http://${env.HOST}:${env.PORT}`, { logs: DIRECTORIO_LOGS });
    if (!env.GEMINI_API_KEY) {
      // Una sola advertencia al arrancar (no una por cada petición de visión)
      logger.warn('GEMINI_API_KEY no está configurada: el escáner y la guía usarán solo la IA local', {
        codigo: 'GEMINI_SIN_CLAVE',
        // En desarrollo tsx reinicia en cada guardado: no llenar la BD con el mismo aviso
        soloArchivo: env.NODE_ENV === 'development',
      });
    }
    void aplicarRetencion();
    setInterval(() => void aplicarRetencion(), 24 * 60 * 60 * 1000).unref();
  } catch (err) {
    logger.fatal('No se pudo iniciar el servidor', { err, codigo: 'ARRANQUE' });
    // Espera breve para que el registro llegue a la base de datos si está disponible
    setTimeout(() => process.exit(1), 1500);
  }
}

start();
