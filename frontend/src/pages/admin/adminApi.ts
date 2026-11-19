/**
 * Servicio de datos del Panel Administrativo: consume /api/admin/* del backend
 * con el token de la sesión (Authorization: Bearer). No hay datos de ejemplo:
 * si el backend no responde, las pantallas muestran el estado de error.
 *
 * El panel es de solo consulta: la única escritura es marcarRevisado().
 */
import { fetchWithApiFallback } from '../../config/api';
import { leerToken } from '../../core/backend/sesionBackend';
import type {
  Comentario,
  ContadoresComentarios,
  ContadoresErrores,
  CuentaAdmin,
  EstadisticasUsuario,
  EventoAuditoria,
  FiltrosAuditoria,
  FiltrosErrores,
  GrupoActividad,
  RegistroError,
  ResumenAdmin,
  TipoActividad,
  UsuarioResumen,
} from './adminTypes';
import { sanearTextoTecnico } from './adminFormato';
import { SECCION_APP, colorDeUsuario } from './adminPaleta';

/** Reloj de referencia del panel */
export function ahora(): Date {
  return new Date();
}

/** Registros que se piden por lista (el backend pagina; máximo 100 por página) */
export const LIMITE_LISTAS = 100;

/** Grupo de filtro → tipos que entiende GET /api/admin/auditoria */
export const GRUPO_A_TIPOS: Record<GrupoActividad, string[]> = {
  SESIONES: ['sesion_inicio', 'sesion_fin'],
  SOS: ['sos'],
  DETECCION: ['deteccion'],
  ESCANER: ['escaner'],
  PRACTICA_VOZ: ['practica_voz'],
  HISTORIAL: ['historial'],
};

export class ErrorApi extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  const token = leerToken();
  const res = await fetchWithApiFallback(`/api/admin${ruta}`, {
    ...init,
    headers: {
      ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new ErrorApi(res.status);
  return (await res.json()) as T;
}

function query(params: Record<string, string | string[] | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    q.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

const opcional = <T>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);

// ---------------------------------------------------------------
// Respuestas del backend
// ---------------------------------------------------------------

interface Pagina<T> {
  datos: T[];
  total: number;
  pagina: number;
  limite: number;
}

interface EventoApi {
  id: string;
  idUsuario: string;
  usuario: string;
  tipo: TipoActividad;
  titulo: string;
  detalle: string | null;
  detalleCorto: string | null;
  fecha: string;
}

interface ComentarioApi extends Omit<Comentario, 'color' | 'seccion' | 'revisadoPor' | 'revisadoEn'> {
  seccion: string | null;
  revisadoPor: string | null;
  revisadoEn: string | null;
}

type RegistroApi = {
  [K in keyof RegistroError]-?: RegistroError[K] | null;
};

const evento = (e: EventoApi): EventoAuditoria => ({
  id: e.id,
  idUsuario: e.idUsuario,
  usuario: e.usuario,
  tipo: e.tipo,
  fecha: e.fecha,
  detalle: opcional(e.detalle),
  detalleCorto: opcional(e.detalleCorto),
});

const comentario = (c: ComentarioApi): Comentario => ({
  ...c,
  color: colorDeUsuario(c.idUsuario),
  seccion: opcional(c.seccion),
  revisadoPor: opcional(c.revisadoPor),
  revisadoEn: opcional(c.revisadoEn),
});

/** Doble barrera: el backend ya sanea, pero nunca se muestra un secreto. */
const registro = (r: Partial<RegistroApi>): RegistroError => {
  const limpio = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v === null ? undefined : v])) as unknown as RegistroError;
  return {
    ...limpio,
    mensaje: sanearTextoTecnico(limpio.mensaje ?? ''),
    stack: limpio.stack ? sanearTextoTecnico(limpio.stack) : undefined,
  };
};

// ---------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------

export async function obtenerUsuarios(): Promise<UsuarioResumen[]> {
  const lista = await api<Omit<UsuarioResumen, 'color'>[]>('/usuarios');
  return lista.map((u) => ({ ...u, color: colorDeUsuario(u.id) }));
}

export async function obtenerResumen(): Promise<ResumenAdmin> {
  const r = await api<Omit<ResumenAdmin, 'actividadReciente'> & { actividadReciente: EventoApi[] }>('/resumen');
  return { ...r, actividadReciente: r.actividadReciente.map(evento) };
}

export async function obtenerAuditoria(f: FiltrosAuditoria): Promise<EventoAuditoria[]> {
  const tipos = f.tipos?.length ? f.tipos.flatMap((g) => GRUPO_A_TIPOS[g]) : undefined;
  const r = await api<{ dias: { dia: string; eventos: EventoApi[] }[] }>(
    `/auditoria${query({ usuarioId: f.idUsuario, desde: f.desde, hasta: f.hasta, tipos, limite: LIMITE_LISTAS })}`
  );
  return r.dias.flatMap((d) => d.eventos.map(evento));
}

export async function obtenerEstadisticasUsuario(
  idUsuario: string,
  anio: number,
  mes: number
): Promise<EstadisticasUsuario> {
  const r = await api<{
    sesionesMes: number;
    promedioDuracionMin: number;
    ultimaSesion: string | null;
    calendario: { dia: string; sesiones: number }[];
    seccionesMasUsadas: { seccion: TipoActividad; porcentaje: number }[];
  }>(
    `/auditoria/usuarios/${encodeURIComponent(idUsuario)}/resumen${query({
      mes: `${anio}-${String(mes + 1).padStart(2, '0')}`,
    })}`
  );
  return {
    sesionesMes: r.sesionesMes,
    promedioMin: r.promedioDuracionMin,
    ultimaSesion: r.ultimaSesion,
    sesionesPorDia: Object.fromEntries(r.calendario.filter((c) => c.sesiones > 0).map((c) => [c.dia, c.sesiones])),
    secciones: r.seccionesMasUsadas.map((s) => ({
      nombre: SECCION_APP[s.seccion]?.nombre ?? s.seccion,
      porcentaje: s.porcentaje,
      color: SECCION_APP[s.seccion]?.color ?? 'var(--color-muted)',
    })),
  };
}

export async function obtenerComentarios(): Promise<Comentario[]> {
  const r = await api<Pagina<ComentarioApi>>(`/comentarios${query({ estado: 'todos', limite: LIMITE_LISTAS })}`);
  return r.datos.map(comentario);
}

export function obtenerContadoresComentarios(): Promise<ContadoresComentarios> {
  return api('/comentarios/contadores');
}

/** CU22 — única acción de escritura del panel. */
export async function marcarRevisado(
  idComentario: string
): Promise<{ comentario: Comentario; contadores: ContadoresComentarios }> {
  const r = await api<{ comentario: ComentarioApi; contadores: ContadoresComentarios }>(
    `/comentarios/${encodeURIComponent(idComentario)}/revisado`,
    { method: 'PATCH', body: '{}' }
  );
  return { comentario: comentario(r.comentario), contadores: r.contadores };
}

export async function obtenerErrores(f: FiltrosErrores): Promise<RegistroError[]> {
  const r = await api<Pagina<Partial<RegistroApi>>>(
    `/errores${query({
      usuarioId: f.idUsuario,
      desde: f.desde,
      hasta: f.hasta,
      nivel: f.niveles,
      origen: f.origenes,
      limite: LIMITE_LISTAS,
    })}`
  );
  return r.datos.map(registro);
}

export function obtenerContadoresErrores(f: FiltrosErrores): Promise<ContadoresErrores> {
  return api(`/errores/contadores${query({ usuarioId: f.idUsuario, desde: f.desde, hasta: f.hasta, origen: f.origenes })}`);
}

export async function obtenerError(id: string): Promise<RegistroError | null> {
  try {
    return registro(await api<Partial<RegistroApi>>(`/errores/${encodeURIComponent(id)}`));
  } catch (err) {
    if (err instanceof ErrorApi && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}

export function obtenerCuenta(): Promise<CuentaAdmin> {
  return api('/cuenta');
}
