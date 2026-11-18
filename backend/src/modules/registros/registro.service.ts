/**
 * Registro de errores, advertencias e información técnica (CU20) en registros_error.
 * Es "fail-safe": nunca lanza ni bloquea la petición que lo llama.
 *
 * Todo lo que se registra aquí también se escribe en la terminal y en el archivo de log
 * del día (config/logs.ts). A la inversa, cualquier warn/error del logger del servidor
 * llega a esta tabla automáticamente.
 */
import prisma from '../../config/database.js';
import { NIVEL, configurarPersistencia, logger, type EntradaLog } from '../../config/logs.js';
import { sanearYRecortar } from '../../utils/sanear.js';

export type NivelRegistro = 'ERROR' | 'ADVERTENCIA' | 'INFO';
export type OrigenRegistro = 'APP' | 'SERVIDOR';

export const RETENCION_BD_DIAS = 90;

export interface DatosRegistro {
  nivel: NivelRegistro;
  origen: OrigenRegistro;
  mensaje: string;
  id_usuario?: bigint | string | null;
  ruta?: string | null;
  metodo_http?: string | null;
  modelo?: string | null;
  codigo?: string | number | null;
  dispositivo?: string | null;
  version_app?: string | null;
  stack?: string | null;
}

function aBigInt(v: DatosRegistro['id_usuario']): bigint | null {
  if (v === null || v === undefined || v === '') return null;
  try {
    return BigInt(v);
  } catch {
    return null;
  }
}

/** Solo escribe en la tabla (sin pasar por el logger). */
async function insertar(d: DatosRegistro): Promise<void> {
  try {
    const id_usuario = aBigInt(d.id_usuario);
    // Si el usuario ya no existe, se guarda sin usuario para no perder el registro
    const existe = id_usuario
      ? await prisma.usuario.findUnique({ where: { id_usuario }, select: { id_usuario: true } })
      : null;
    await prisma.registroError.create({
      data: {
        nivel: d.nivel,
        origen: d.origen,
        mensaje: sanearYRecortar(d.mensaje, 500) ?? 'Sin mensaje',
        id_usuario: existe ? id_usuario : null,
        ruta: sanearYRecortar(d.ruta?.split('?')[0], 255),
        metodo_http: sanearYRecortar(d.metodo_http, 10),
        modelo: sanearYRecortar(d.modelo, 100),
        codigo: sanearYRecortar(d.codigo === undefined || d.codigo === null ? null : String(d.codigo), 50),
        dispositivo: sanearYRecortar(d.dispositivo, 100),
        version_app: sanearYRecortar(d.version_app, 30),
        stack: sanearYRecortar(d.stack, 8000),
      },
    });
  } catch (err) {
    // soloArchivo: si la BD falla, no se intenta guardar este aviso en la BD (evita bucles)
    logger.warn('No se pudo guardar el registro técnico en la base de datos', { err, soloArchivo: true });
  }
}

const LOG_POR_NIVEL = { ERROR: logger.error, ADVERTENCIA: logger.warn, INFO: logger.info } as const;

/** Guarda en la BD y lo deja en terminal/archivo. */
export async function guardarRegistro(d: DatosRegistro): Promise<void> {
  const { mensaje, stack, ...contexto } = d;
  LOG_POR_NIVEL[d.nivel](mensaje, {
    ...contexto,
    id_usuario: contexto.id_usuario?.toString(),
    ...(stack ? { stack } : {}),
    persistido: true,
  });
  await insertar(d);
}

/** Versión "dispara y olvida" para usar desde cualquier servicio. */
export function registrar(d: DatosRegistro): void {
  void guardarRegistro(d);
}

/** warn/error/fatal del logger del servidor → fila en registros_error */
function desdeLog(e: EntradaLog): void {
  const err = e.err as { message?: string; stack?: string; code?: string } | undefined;
  void insertar({
    nivel: e.level >= NIVEL.error ? 'ERROR' : 'ADVERTENCIA',
    origen: 'SERVIDOR',
    mensaje: e.msg || err?.message || 'Sin mensaje',
    id_usuario: e.id_usuario ?? null,
    ruta: e.ruta ?? e.req?.url ?? null,
    metodo_http: e.metodo ?? e.req?.method ?? null,
    modelo: e.modelo ?? null,
    codigo: e.codigo ?? err?.code ?? null,
    stack: err?.stack ?? e.stack ?? null,
  });
}
configurarPersistencia(desdeLog);

/** Borra registros con más de RETENCION_BD_DIAS días. Devuelve cuántos borró. */
export async function limpiarRegistrosViejos(): Promise<number> {
  try {
    const limite = new Date(Date.now() - RETENCION_BD_DIAS * 86_400_000);
    const r = await prisma.registroError.deleteMany({ where: { fecha: { lt: limite } } });
    return r.count;
  } catch (err) {
    logger.warn('No se pudo limpiar registros_error antiguos', { err, soloArchivo: true });
    return 0;
  }
}
