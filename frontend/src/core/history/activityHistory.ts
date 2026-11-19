/**
 * Registro de ACCIONES del usuario en Contactos y Ajustes (para la pestaña "Sesiones" del Historial).
 *
 * - Se guarda en localStorage SEPARADO POR USUARIO (clave con el correo normalizado).
 * - Solo se conservan los últimos 30 días.
 * - NUNCA se guarda nombre, teléfono ni correo de un contacto (solo el parentesco), ni la
 *   palabra de activación.
 * - Los nombres de campos siguen la tabla `logs_auditoria` de backend/prisma/schema.prisma:
 *   id_log, id_usuario, categoria, accion, detalle_contexto (Json), fecha_hora.
 *   (`comando_voz_escuchado` no aplica: estas acciones se hacen en pantalla.)
 *
 * TODO(backend): el dueño del backend conectará este registro a la API (p. ej. POST /api/logs),
 * mapeando `id_usuario` (correo) → id numérico real y enviando `detalle_contexto` tal cual.
 */
import { normalizeUserKey, RETENTION_DAYS } from './sessionHistory';

/** = logs_auditoria.categoria */
export type CategoriaActividad = 'CONTACTOS' | 'AJUSTES';

/** = logs_auditoria.accion */
export type AccionActividad =
  | 'CONTACTO_AGREGADO'
  | 'CONTACTO_EDITADO'
  | 'CONTACTO_ELIMINADO'
  | 'CONTACTO_PRINCIPAL'
  | 'VELOCIDAD_VOZ'
  | 'PALABRA_ACTIVACION'
  | 'VIBRACION';

/** = logs_auditoria.detalle_contexto (Json) */
export interface DetalleActividad {
  /** Texto corto sin datos personales: "Agregó un contacto", "Cambió la velocidad de voz de 1.0x a 1.3x". */
  descripcion: string;
  /** Solo para Contactos: parentesco del contacto ("Madre"). Nunca nombre, teléfono ni correo. */
  parentesco?: string;
  valor_anterior?: number | boolean;
  valor_nuevo?: number | boolean;
}

export interface LogActividadLocal {
  /** Id local; el backend asignará su propio BigInt. */
  id_log: string;
  /** Correo en minúsculas hasta tener el id_usuario real del backend. */
  id_usuario: string;
  categoria: CategoriaActividad;
  accion: AccionActividad;
  detalle_contexto: DetalleActividad;
  /** ISO 8601 */
  fecha_hora: string;
  /** Solo en datos de prueba (window.__historialDemo). No se envía al backend. */
  demo?: true;
}

export const ACTIVITIES_CHANGED_EVENT = 'asistente:historial-actividades';

const activitiesKey = (user: string) => `asistente_actividades_v1::${normalizeUserKey(user)}`;

function isRecent(a: LogActividadLocal, nowMs: number): boolean {
  const t = new Date(a.fecha_hora).getTime();
  return !Number.isNaN(t) && nowMs - t <= RETENTION_DAYS * 24 * 60 * 60 * 1000;
}

/** Actividades del usuario (últimos 30 días), lo más reciente primero. */
export function loadActivities(user: string): LogActividadLocal[] {
  let list: unknown = null;
  try {
    const raw = localStorage.getItem(activitiesKey(user));
    list = raw ? JSON.parse(raw) : null;
  } catch {
    list = null;
  }
  if (!Array.isArray(list)) return [];
  const nowMs = Date.now();
  return (list as LogActividadLocal[])
    .filter((a) => a && typeof a.fecha_hora === 'string' && a.detalle_contexto && isRecent(a, nowMs))
    .sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora));
}

/** Reemplaza la lista guardada (recorta a 30 días) y avisa al Historial. */
export function saveActivities(user: string, list: LogActividadLocal[]): void {
  const nowMs = Date.now();
  try {
    localStorage.setItem(activitiesKey(user), JSON.stringify(list.filter((a) => isRecent(a, nowMs))));
  } catch {
    // Almacenamiento lleno o bloqueado: el historial es secundario, no romper la pantalla.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ACTIVITIES_CHANGED_EVENT));
  }
}

/** Registra una acción ya guardada con éxito. */
export function recordActivity(
  user: string,
  categoria: CategoriaActividad,
  accion: AccionActividad,
  detalle: DetalleActividad
): void {
  const id_usuario = normalizeUserKey(user);
  const log: LogActividadLocal = {
    id_log: `l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    id_usuario,
    categoria,
    accion,
    detalle_contexto: detalle,
    fecha_hora: new Date().toISOString(),
  };
  saveActivities(id_usuario, [log, ...loadActivities(id_usuario)]);
}

/** Texto visible: "Agregó un contacto (Madre)". */
export function activityText(a: LogActividadLocal): string {
  const { descripcion, parentesco } = a.detalle_contexto;
  return parentesco ? `${descripcion} (${parentesco})` : descripcion;
}

/** Texto para lector de pantalla: "agregó un contacto, madre". */
export function activitySpokenText(a: LogActividadLocal): string {
  const { descripcion, parentesco } = a.detalle_contexto;
  const base = descripcion.charAt(0).toLowerCase() + descripcion.slice(1);
  return parentesco ? `${base}, ${parentesco.toLowerCase()}` : base;
}
