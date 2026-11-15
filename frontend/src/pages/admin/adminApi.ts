/**
 * Servicio de datos del Panel Administrativo.
 *
 * Modo "mock" (por defecto): usa adminMockData.ts, simulando latencia.
 * Modo "api": consume /api/admin/* del backend. Se activa con
 *   VITE_ADMIN_DATA=api   en frontend/.env.local
 *
 * Para revisar los estados de pantalla en modo mock se puede añadir a la URL:
 *   ?demo=cargando   ?demo=vacio   ?demo=error
 *
 * El panel es de solo consulta: la única escritura es marcarRevisado().
 */
import { API_BASE_URL } from '../../config/api';
import type {
  Comentario,
  EstadisticasUsuario,
  EventoAuditoria,
  FiltrosAuditoria,
  FiltrosErrores,
  GrupoActividad,
  RegistroError,
  ResumenAdmin,
  SesionAdmin,
  TipoActividad,
  UsuarioResumen,
} from './adminTypes';
import {
  COMENTARIOS,
  EVENTOS,
  MOCK_AHORA,
  REGISTROS,
  RESUMEN_BASE,
  SESION_ADMIN,
  USUARIOS,
  estadisticasDe,
} from './adminMockData';
import { sanearTextoTecnico } from './adminFormato';

export const MODO_DATOS: 'mock' | 'api' =
  (import.meta as any).env?.VITE_ADMIN_DATA === 'api' ? 'api' : 'mock';

/** Reloj de referencia: en mock es fijo (hoy 01:20) para que los datos cuadren. */
export function ahora(): Date {
  return MODO_DATOS === 'mock' ? new Date(MOCK_AHORA) : new Date();
}

/** Clave donde se guardará el JWT cuando el login use el backend (fase 2). */
export const CLAVE_TOKEN = 'asistente_token';

// ---------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------

export const GRUPO_A_TIPOS: Record<GrupoActividad, TipoActividad[]> = {
  SESIONES: ['SESION_INICIO', 'SESION_CIERRE'],
  SOS: ['SOS'],
  DETECCION: ['DETECCION'],
  ESCANER: ['ESCANER'],
  PRACTICA_VOZ: ['PRACTICA_VOZ'],
  HISTORIAL: ['HISTORIAL'],
};

const LATENCIA_MS = 350;

function modoDemo(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('demo');
  } catch {
    return null;
  }
}

/** Resuelve un valor mock respetando ?demo=cargando|vacio|error */
function mock<T>(valor: () => T, vacio: () => T): Promise<T> {
  const demo = modoDemo();
  if (demo === 'cargando') return new Promise<T>(() => {});
  return new Promise<T>((resolve, reject) => {
    setTimeout(() => {
      if (demo === 'error') reject(new Error('Sin conexión (demo)'));
      else resolve(demo === 'vacio' ? vacio() : valor());
    }, LATENCIA_MS);
  });
}

async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem(CLAVE_TOKEN);
  const res = await fetch(`${API_BASE_URL}/api/admin${ruta}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

function query(params: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    q.set(k, Array.isArray(v) ? v.join(',') : v);
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

const enRango = (iso: string, desde?: string, hasta?: string) =>
  (!desde || iso >= desde) && (!hasta || iso <= hasta);

const sanearRegistro = (r: RegistroError): RegistroError => ({
  ...r,
  mensaje: sanearTextoTecnico(r.mensaje),
  stack: r.stack ? sanearTextoTecnico(r.stack) : undefined,
});

// ---------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------

export function obtenerUsuarios(): Promise<UsuarioResumen[]> {
  if (MODO_DATOS === 'api') return api('/usuarios');
  return mock(() => [...USUARIOS], () => []);
}

export function obtenerResumen(): Promise<ResumenAdmin> {
  if (MODO_DATOS === 'api') return api('/resumen');
  const ref = ahora();
  const hace24 = new Date(ref.getTime() - 86_400_000).toISOString();
  const recientes = REGISTROS.filter((r) => r.fecha >= hace24 && r.fecha <= ref.toISOString());
  const sosMes = EVENTOS.filter((e) => {
    const d = new Date(e.fecha);
    return e.tipo === 'SOS' && d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
  });
  const valor = (): ResumenAdmin => ({
    ...RESUMEN_BASE,
    alertasSosMes: sosMes.length,
    ultimaSos: sosMes[0]?.fecha ?? null,
    errores24h: {
      errores: recientes.filter((r) => r.nivel === 'ERROR').length,
      advertencias: recientes.filter((r) => r.nivel === 'ADVERTENCIA').length,
    },
  });
  return mock(valor, () => ({
    usuariosActivosHoy: 0,
    diferenciaAyer: 0,
    sesionesMes: 0,
    promedioMin: 0,
    alertasSosMes: 0,
    ultimaSos: null,
    errores24h: { errores: 0, advertencias: 0 },
  }));
}

export function obtenerAuditoria(f: FiltrosAuditoria): Promise<EventoAuditoria[]> {
  if (MODO_DATOS === 'api') {
    return api(`/auditoria${query({ usuario: f.idUsuario, desde: f.desde, hasta: f.hasta, tipos: f.tipos })}`);
  }
  const tipos = f.tipos?.length ? f.tipos.flatMap((g) => GRUPO_A_TIPOS[g]) : null;
  return mock(
    () =>
      EVENTOS.filter(
        (e) =>
          (!f.idUsuario || e.idUsuario === f.idUsuario) &&
          (!tipos || tipos.includes(e.tipo)) &&
          enRango(e.fecha, f.desde, f.hasta)
      ),
    () => []
  );
}

export function obtenerEstadisticasUsuario(
  idUsuario: string,
  anio: number,
  mes: number
): Promise<EstadisticasUsuario> {
  if (MODO_DATOS === 'api') {
    return api(`/usuarios/${encodeURIComponent(idUsuario)}/estadisticas${query({ anio: String(anio), mes: String(mes + 1) })}`);
  }
  return mock(
    () => estadisticasDe(idUsuario, anio, mes),
    () => ({ sesionesMes: 0, promedioMin: 0, ultimaSesion: null, sesionesPorDia: {}, secciones: [] })
  );
}

export function obtenerComentarios(): Promise<Comentario[]> {
  if (MODO_DATOS === 'api') return api('/comentarios');
  return mock(() => COMENTARIOS.map((c) => ({ ...c })), () => []);
}

/** CU22 — única acción de escritura del panel. Devuelve el comentario actualizado. */
export async function marcarRevisado(idComentario: string): Promise<Comentario> {
  if (MODO_DATOS === 'api') {
    return api(`/comentarios/${encodeURIComponent(idComentario)}/revisar`, { method: 'PATCH' });
  }
  await new Promise((r) => setTimeout(r, LATENCIA_MS));
  const c = COMENTARIOS.find((x) => x.id === idComentario);
  if (!c) throw new Error('Comentario no encontrado');
  c.estado = 'REVISADO';
  c.revisadoPor = 'Administrador';
  c.revisadoEn = ahora().toISOString();
  return { ...c };
}

export function obtenerErrores(f: FiltrosErrores): Promise<RegistroError[]> {
  if (MODO_DATOS === 'api') {
    return api<RegistroError[]>(
      `/errores${query({ usuario: f.idUsuario, desde: f.desde, hasta: f.hasta, niveles: f.niveles, origenes: f.origenes })}`
    ).then((l) => l.map(sanearRegistro));
  }
  return mock(
    () =>
      REGISTROS.filter(
        (r) =>
          (!f.idUsuario || r.idUsuario === f.idUsuario) &&
          (!f.niveles?.length || f.niveles.includes(r.nivel)) &&
          (!f.origenes?.length || f.origenes.includes(r.origen)) &&
          enRango(r.fecha, f.desde, f.hasta)
      ).map(sanearRegistro),
    () => []
  );
}

export function obtenerError(id: string): Promise<RegistroError | null> {
  if (MODO_DATOS === 'api') {
    return api<RegistroError>(`/errores/${encodeURIComponent(id)}`).then(sanearRegistro);
  }
  return mock(
    () => {
      const r = REGISTROS.find((x) => x.id === id);
      return r ? sanearRegistro(r) : null;
    },
    () => null
  );
}

export function obtenerSesionAdmin(): Promise<SesionAdmin> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const movil = /Android|iPhone|iPad|Mobile/i.test(ua);
  const dispositivo = `Navegador · ${movil ? 'Móvil' : 'PC'}`;
  if (MODO_DATOS === 'api') return api('/sesion');
  return mock(() => ({ ...SESION_ADMIN, dispositivo }), () => ({ ...SESION_ADMIN, dispositivo }));
}
