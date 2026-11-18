/**
 * Tipos de datos que usan las pantallas del Panel Administrativo.
 * adminApi.ts los arma a partir de las respuestas de /api/admin/*.
 * Todas las fechas viajan como ISO 8601.
 */

export interface UsuarioResumen {
  id: string;
  nombre: string;
  correo: string;
  iniciales: string;
  /** Color de fondo del avatar */
  color: string;
}

/** Tipos de actividad registrados (CU16) */
export type TipoActividad =
  | 'SESION_INICIO'
  | 'SESION_CIERRE'
  | 'SOS'
  | 'DETECCION'
  | 'ESCANER'
  | 'PRACTICA_VOZ'
  | 'HISTORIAL';

/** Grupos que aparecen como chips en el panel de filtros */
export type GrupoActividad =
  | 'SESIONES'
  | 'SOS'
  | 'DETECCION'
  | 'ESCANER'
  | 'PRACTICA_VOZ'
  | 'HISTORIAL';

export interface EventoAuditoria {
  id: string;
  idUsuario: string;
  usuario: string;
  tipo: TipoActividad;
  /** Detalle largo para la línea de tiempo: "ubicación GPS compartida" */
  detalle?: string;
  /** Detalle corto para la tabla de PC: "GPS compartido" */
  detalleCorto?: string;
  fecha: string;
}

export interface SeccionUso {
  nombre: string;
  porcentaje: number;
  color: string;
}

export interface EstadisticasUsuario {
  sesionesMes: number;
  promedioMin: number;
  ultimaSesion: string | null;
  /** Clave "YYYY-MM-DD" → número de sesiones */
  sesionesPorDia: Record<string, number>;
  secciones: SeccionUso[];
}

export type EstadoComentario = 'NUEVO' | 'REVISADO';

export interface Comentario {
  id: string;
  idUsuario: string;
  usuario: string;
  iniciales: string;
  color: string;
  texto: string;
  seccion?: string;
  fecha: string;
  estado: EstadoComentario;
  revisadoPor?: string;
  revisadoEn?: string;
}

export type NivelRegistro = 'ERROR' | 'ADVERTENCIA' | 'INFO';
export type OrigenRegistro = 'APP' | 'SERVIDOR';

export interface RegistroError {
  id: string;
  nivel: NivelRegistro;
  origen: OrigenRegistro;
  fecha: string;
  mensaje: string;
  idUsuario?: string;
  usuario?: string;
  metodo?: string;
  ruta?: string;
  modelo?: string;
  codigo?: string;
  dispositivo?: string;
  versionApp?: string;
  /** Stack ya saneado por el backend (sin contraseñas, tokens ni imágenes) */
  stack?: string;
}

export interface ResumenAdmin {
  usuariosActivosHoy: number;
  /** Activos hoy menos activos ayer (puede ser negativo) */
  diferenciaVsAyer: number;
  sesionesMes: number;
  promedioDuracionMin: number;
  alertasSosMes: number;
  ultimaAlertaSos: string | null;
  comentariosNuevos: number;
  errores24h: { error: number; advertencia: number; info: number; total: number };
  actividadReciente: EventoAuditoria[];
}

export interface ContadoresComentarios {
  nuevos: number;
  revisados: number;
  todos: number;
}

export interface ContadoresErrores {
  error: number;
  advertencia: number;
  info: number;
}

export interface CuentaAdmin {
  nombre: string;
  iniciales: string;
  correo: string;
  rol: string;
  sesionActual: { inicio: string; dispositivo: string } | null;
  ultimaVez: string | null;
}

export interface RangoFechas {
  /** ISO inclusivo */
  desde?: string;
  /** ISO inclusivo */
  hasta?: string;
}

export interface FiltrosAuditoria extends RangoFechas {
  idUsuario?: string;
  tipos?: GrupoActividad[];
}

export interface FiltrosErrores extends RangoFechas {
  idUsuario?: string;
  niveles?: NivelRegistro[];
  origenes?: OrigenRegistro[];
}
