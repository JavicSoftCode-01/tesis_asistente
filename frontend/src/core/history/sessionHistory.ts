/**
 * Registro de sesiones de uso de los módulos (Detección de objetos, Escáner visual, Práctica de voz).
 *
 * - Se guarda en localStorage SEPARADO POR USUARIO (clave con el correo normalizado).
 * - Solo se conservan los últimos 30 días.
 * - NUNCA se guardan imágenes, fotos ni el texto leído: solo la cantidad de operaciones.
 * - Los nombres de campos siguen la tabla `sesiones_asistencia` de backend/prisma/schema.prisma.
 *
 * TODO(backend): el dueño del backend conectará este registro a la API (p. ej. POST /api/sesiones),
 * mapeando `codigo_modulo` → `id_modulo` (modulos_asistencia.codigo), `tipo_conectividad` →
 * `id_tipo_conectividad` (tipos_conectividad.nombre) e `id_usuario` (correo) → id numérico real.
 */

/** = modulos_asistencia.codigo (ver backend/prisma/seed.ts) */
export type CodigoModulo = 'GUIA_CAMINO' | 'ESCANER_VISUAL' | 'PRACTICA_VOZ';
/** = tipos_conectividad.nombre */
export type TipoConectividad = 'ONLINE_CLOUD' | 'OFFLINE_LOCAL' | 'HIBRIDO';
/** = sesiones_asistencia.estado */
export type EstadoSesion = 'EN_PROCESO' | 'FINALIZADA' | 'SIN_CONEXION' | 'INTERRUMPIDA';

export interface SesionAsistenciaLocal {
  /** Id local; el backend asignará su propio BigInt. */
  id_sesion: string;
  /** Correo en minúsculas hasta tener el id_usuario real del backend. */
  id_usuario: string;
  codigo_modulo: CodigoModulo;
  tipo_conectividad: TipoConectividad;
  /** ISO 8601 */
  fecha_inicio: string;
  /** ISO 8601 */
  fecha_fin: string | null;
  /** ISO 8601: última hora conocida con la sesión activa. */
  ultima_actividad: string;
  /** Detecciones, lecturas o comandos según el módulo. Solo la cantidad. */
  total_operaciones: number;
  estado: EstadoSesion;
  /** Solo en datos de prueba (window.__historialDemo). No se envía al backend. */
  demo?: true;
}

/** Sesión abierta: lleva datos extra internos para decidir estado y conectividad al cerrarla. */
interface SesionAbierta extends SesionAsistenciaLocal {
  /** Identifica la ejecución actual de la app; otra ejecución = la app se cerró de golpe. */
  instancia: string;
  /** Si la app está en segundo plano, desde cuándo (ISO). */
  suspendida_en: string | null;
  ops_sin_conexion: number;
  uso_sin_conexion: boolean;
}

export const MIN_SESSION_MS = 3000;
export const RESUME_WINDOW_MS = 30_000;
export const RETENTION_DAYS = 30;
const HEARTBEAT_MS = 10_000;

export const SESSIONS_CHANGED_EVENT = 'asistente:historial-sesiones';

const RUNTIME_ID = `rt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export function normalizeUserKey(email: string | null | undefined): string {
  return (email || '').trim().toLowerCase() || 'anonimo';
}

const sessionsKey = (user: string) => `asistente_sesiones_v2::${normalizeUserKey(user)}`;
const openKey = (user: string) => `asistente_sesion_abierta::${normalizeUserKey(user)}`;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Almacenamiento lleno o bloqueado: el historial es secundario, no romper la pantalla.
  }
}

function notifyChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSIONS_CHANGED_EVENT));
  }
}

function isRecent(s: SesionAsistenciaLocal, nowMs: number): boolean {
  const t = new Date(s.fecha_inicio).getTime();
  return !Number.isNaN(t) && nowMs - t <= RETENTION_DAYS * 24 * 60 * 60 * 1000;
}

/** Sesiones cerradas del usuario (últimos 30 días), lo más reciente primero. */
export function loadSessions(user: string): SesionAsistenciaLocal[] {
  const list = readJson<SesionAsistenciaLocal[]>(sessionsKey(user));
  if (!Array.isArray(list)) return [];
  const nowMs = Date.now();
  return list
    .filter((s) => s && typeof s.fecha_inicio === 'string' && isRecent(s, nowMs))
    .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
}

/** Reemplaza la lista guardada (recorta a 30 días). Uso interno y para la demo. */
export function saveSessions(user: string, list: SesionAsistenciaLocal[]): void {
  const nowMs = Date.now();
  writeJson(
    sessionsKey(user),
    list.filter((s) => isRecent(s, nowMs))
  );
  notifyChanged();
}

function computeConectividad(s: SesionAbierta): TipoConectividad {
  if (!s.uso_sin_conexion) return 'ONLINE_CLOUD';
  return s.total_operaciones - s.ops_sin_conexion > 0 ? 'HIBRIDO' : 'OFFLINE_LOCAL';
}

/** Cierra una sesión abierta y la guarda (si duró 3 s o más). */
function closeOpenSession(
  open: SesionAbierta,
  fechaFin: string,
  interrumpida: boolean
): void {
  writeJson(openKey(open.id_usuario), null);

  const duracion = new Date(fechaFin).getTime() - new Date(open.fecha_inicio).getTime();
  if (!(duracion >= MIN_SESSION_MS)) {
    notifyChanged();
    return; // Entrada por error: no se registra
  }

  const cerrada: SesionAsistenciaLocal = {
    id_sesion: open.id_sesion,
    id_usuario: open.id_usuario,
    codigo_modulo: open.codigo_modulo,
    tipo_conectividad: computeConectividad(open),
    fecha_inicio: open.fecha_inicio,
    fecha_fin: fechaFin,
    ultima_actividad: fechaFin,
    total_operaciones: open.total_operaciones,
    estado: interrumpida
      ? 'INTERRUMPIDA'
      : open.uso_sin_conexion
      ? 'SIN_CONEXION'
      : 'FINALIZADA',
  };
  saveSessions(open.id_usuario, [cerrada, ...loadSessions(open.id_usuario)]);
}

/**
 * Al abrir la app: si quedó una sesión abierta de una ejecución anterior, la cierra.
 * - Si la app estaba en segundo plano cuando se cerró, la sesión ya había terminado en ese
 *   momento (al mandarla a segundo plano) → cierre normal con esa hora.
 * - Si no, la app se cerró de golpe → "INTERRUMPIDA" con la última hora conocida.
 */
export function recoverOrphanSession(user: string): void {
  const open = readJson<SesionAbierta>(openKey(user));
  if (!open || open.instancia === RUNTIME_ID) return;
  if (open.suspendida_en) closeOpenSession(open, open.suspendida_en, false);
  else closeOpenSession(open, open.ultima_actividad || open.fecha_inicio, true);
}

/** Controla la sesión de una pantalla. Lo usa el hook useSessionTracker. */
export class SessionTracker {
  private session: SesionAbierta | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private readonly user: string;
  private readonly modulo: CodigoModulo;

  constructor(user: string, modulo: CodigoModulo) {
    this.user = user;
    this.modulo = modulo;
  }

  start(): void {
    if (this.session) return;
    const user = normalizeUserKey(this.user);
    recoverOrphanSession(user);

    // Por seguridad: si otra pantalla de esta misma ejecución dejó algo abierto, se cierra normal.
    const leftover = readJson<SesionAbierta>(openKey(user));
    if (leftover) closeOpenSession(leftover, leftover.suspendida_en || new Date().toISOString(), false);

    const now = new Date().toISOString();
    this.session = {
      id_sesion: `s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      id_usuario: user,
      codigo_modulo: this.modulo,
      tipo_conectividad: 'ONLINE_CLOUD',
      fecha_inicio: now,
      fecha_fin: null,
      ultima_actividad: now,
      total_operaciones: 0,
      estado: 'EN_PROCESO',
      instancia: RUNTIME_ID,
      suspendida_en: null,
      ops_sin_conexion: 0,
      uso_sin_conexion: false,
    };
    this.persist();
    this.startHeartbeat();
  }

  /** Salir de la pantalla: cierre normal. */
  stop(): void {
    this.stopHeartbeat();
    const s = this.session;
    this.session = null;
    if (!s) return;
    closeOpenSession(s, s.suspendida_en || new Date().toISOString(), false);
  }

  /** App a segundo plano: la sesión queda en espera hasta 30 s. */
  suspend(): void {
    const s = this.session;
    if (!s || s.suspendida_en) return;
    this.stopHeartbeat();
    const now = new Date().toISOString();
    s.suspendida_en = now;
    s.ultima_actividad = now;
    this.persist();
  }

  /** App vuelve al primer plano: continúa la misma sesión si pasaron ≤ 30 s; si no, empieza otra. */
  resume(): void {
    const s = this.session;
    if (!s) {
      this.start();
      return;
    }
    if (!s.suspendida_en) return;

    const away = Date.now() - new Date(s.suspendida_en).getTime();
    if (away <= RESUME_WINDOW_MS) {
      s.suspendida_en = null;
      s.ultima_actividad = new Date().toISOString();
      this.persist();
      this.startHeartbeat();
    } else {
      this.session = null;
      closeOpenSession(s, s.suspendida_en, false);
      this.start();
    }
  }

  /** Suma una operación (detección, lectura o comando). `offline` = hecha sin internet. */
  countOperation(offline: boolean = false): void {
    const s = this.session;
    if (!s || s.suspendida_en) return;
    s.total_operaciones += 1;
    if (offline) {
      s.ops_sin_conexion += 1;
      s.uso_sin_conexion = true;
    }
    s.ultima_actividad = new Date().toISOString();
    this.persist();
  }

  /** Marca que la sesión se usó sin internet (modo local o guía bloqueada por falta de red). */
  markOffline(): void {
    const s = this.session;
    if (!s || s.uso_sin_conexion) return;
    s.uso_sin_conexion = true;
    this.persist();
  }

  private persist(): void {
    if (this.session) writeJson(openKey(this.session.id_usuario), this.session);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => {
      if (this.session && !this.session.suspendida_en) {
        this.session.ultima_actividad = new Date().toISOString();
        this.persist();
      }
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }
}
