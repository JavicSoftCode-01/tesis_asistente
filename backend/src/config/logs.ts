/**
 * Logs del backend (opción C: híbrido).
 *
 * Un solo flujo de logs (formato JSON de pino, el logger de Fastify) que se reparte así:
 *   1. Terminal: igual que antes.
 *   2. Archivo diario: logs/backend-AAAA-MM-DD.log (fecha de America/Guayaquil), con TODOS
 *      los niveles: éxito (info + resultado "EXITO"), info, advertencia y error.
 *      Se conservan RETENCION_ARCHIVOS_DIAS días.
 *   3. Base de datos (registros_error, pestaña Errores del panel): solo warn/error/fatal
 *      del servidor. Los éxitos NO van a la base de datos.
 *
 * Marcas que puede llevar una línea:
 *   persistido: true  → ya se guardó en la BD (no duplicar).
 *   soloArchivo: true → ruido técnico que va a terminal/archivo pero no a la BD.
 *
 * Toda línea pasa por el saneado: nunca se escriben tokens, contraseñas ni imágenes.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sanearTextoTecnico } from '../utils/sanear.js';
import { claveDia } from '../utils/zonaHoraria.js';

export const DIRECTORIO_LOGS = path.resolve(process.cwd(), process.env.LOG_DIR || 'logs');
export const RETENCION_ARCHIVOS_DIAS = 14;

const EN_TEST = process.env.NODE_ENV === 'test';

/** Niveles numéricos de pino */
export const NIVEL = { info: 30, warn: 40, error: 50, fatal: 60 } as const;

export type EntradaLog = Record<string, any> & { level: number; msg?: string };

// ---------------------------------------------------------------
// Destino 3: base de datos (lo conecta registro.service para evitar dependencias circulares)
// ---------------------------------------------------------------
let persistir: ((e: EntradaLog) => void) | null = null;
export function configurarPersistencia(fn: (e: EntradaLog) => void) {
  persistir = fn;
}

// ---------------------------------------------------------------
// Destino 2: archivo diario
// ---------------------------------------------------------------
let archivoActual: { dia: string; stream: fs.WriteStream } | null = null;
let archivoDeshabilitado = false;

function escribirArchivo(linea: string) {
  if (archivoDeshabilitado) return;
  try {
    const dia = claveDia(new Date());
    if (!archivoActual || archivoActual.dia !== dia) {
      archivoActual?.stream.end();
      fs.mkdirSync(DIRECTORIO_LOGS, { recursive: true });
      const stream = fs.createWriteStream(path.join(DIRECTORIO_LOGS, `backend-${dia}.log`), { flags: 'a' });
      stream.on('error', () => {
        archivoDeshabilitado = true; // disco lleno o sin permisos: se sigue con terminal y BD
      });
      archivoActual = { dia, stream };
    }
    archivoActual.stream.write(linea);
  } catch {
    archivoDeshabilitado = true;
  }
}

/** Borra archivos de log con más de RETENCION_ARCHIVOS_DIAS días. Devuelve cuántos borró. */
export function limpiarArchivosViejos(): number {
  let borrados = 0;
  try {
    const limite = claveDia(new Date(Date.now() - RETENCION_ARCHIVOS_DIAS * 86_400_000));
    for (const nombre of fs.readdirSync(DIRECTORIO_LOGS)) {
      const m = /^backend-(\d{4}-\d{2}-\d{2})\.log$/.exec(nombre);
      if (m && m[1] < limite) {
        fs.unlinkSync(path.join(DIRECTORIO_LOGS, nombre));
        borrados++;
      }
    }
  } catch {
    // la carpeta aún no existe
  }
  return borrados;
}

// ---------------------------------------------------------------
// Stream único (lo usa Fastify y el logger de abajo)
// ---------------------------------------------------------------
function escribir(chunk: string) {
  if (EN_TEST) return;
  const linea = sanearTextoTecnico(chunk.endsWith('\n') ? chunk : `${chunk}\n`);
  process.stdout.write(linea);
  escribirArchivo(linea);
  if (!persistir) return;
  try {
    const e = JSON.parse(linea) as EntradaLog;
    if (e.level >= NIVEL.warn && !e.persistido && !e.soloArchivo) persistir(e);
  } catch {
    // línea no JSON: solo terminal y archivo
  }
}

export const streamLogs = { write: escribir };

// ---------------------------------------------------------------
// Logger para código fuera de una petición (arranque, Prisma, Gemini, procesos)
// ---------------------------------------------------------------
const hostname = os.hostname();

/** Error → objeto serializable (como lo hace pino) */
export function serializarError(err: unknown) {
  if (!(err instanceof Error)) return { message: String(err) };
  return { type: err.name, message: err.message, stack: err.stack, code: (err as any).code };
}

function emitir(level: number, msg: string, datos: Record<string, unknown> = {}) {
  const { err, ...resto } = datos;
  escribir(
    JSON.stringify({
      level,
      time: Date.now(),
      pid: process.pid,
      hostname,
      ...resto,
      ...(err !== undefined ? { err: serializarError(err) } : {}),
      msg,
    })
  );
}

export const logger = {
  info: (msg: string, datos?: Record<string, unknown>) => emitir(NIVEL.info, msg, datos),
  /** Info con resultado "EXITO" (solo terminal y archivo) */
  exito: (msg: string, datos?: Record<string, unknown>) => emitir(NIVEL.info, msg, { ...datos, resultado: 'EXITO' }),
  warn: (msg: string, datos?: Record<string, unknown>) => emitir(NIVEL.warn, msg, datos),
  error: (msg: string, datos?: Record<string, unknown>) => emitir(NIVEL.error, msg, datos),
  fatal: (msg: string, datos?: Record<string, unknown>) => emitir(NIVEL.fatal, msg, datos),
};
