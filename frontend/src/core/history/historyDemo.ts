/**
 * SOLO DESARROLLO: sesiones de ejemplo para probar la pestaña "Sesiones" del Historial.
 * Se instala únicamente con `import.meta.env.DEV` (ver main.tsx); en el APK/producción no existe.
 *
 * En la consola del navegador (o Chrome DevTools → chrome://inspect con el teléfono):
 *   window.__historialDemo.cargar()   → agrega sesiones y actividades de hoy, ayer y hace 3 días
 *   window.__historialDemo.borrar()   → borra SOLO las sesiones y actividades de ejemplo
 */
import {
  loadSessions,
  normalizeUserKey,
  saveSessions,
  type CodigoModulo,
  type EstadoSesion,
  type SesionAsistenciaLocal,
  type TipoConectividad,
} from './sessionHistory';
import {
  loadActivities,
  saveActivities,
  type AccionActividad,
  type CategoriaActividad,
  type DetalleActividad,
  type LogActividadLocal,
} from './activityHistory';

interface DemoActivitySpec {
  daysAgo: number;
  at: [number, number];
  categoria: CategoriaActividad;
  accion: AccionActividad;
  detalle: DetalleActividad;
}

const ACTIVITY_SPECS: DemoActivitySpec[] = [
  { daysAgo: 0, at: [7, 10], categoria: 'CONTACTOS', accion: 'CONTACTO_AGREGADO', detalle: { descripcion: 'Agregó un contacto', parentesco: 'Madre' } },
  { daysAgo: 0, at: [7, 12], categoria: 'CONTACTOS', accion: 'CONTACTO_PRINCIPAL', detalle: { descripcion: 'Cambió su contacto principal', parentesco: 'Madre' } },
  { daysAgo: 0, at: [10, 30], categoria: 'AJUSTES', accion: 'VELOCIDAD_VOZ', detalle: { descripcion: 'Cambió la velocidad de voz de 1.0x a 1.3x', valor_anterior: 1, valor_nuevo: 1.3 } },
  { daysAgo: 1, at: [9, 0], categoria: 'CONTACTOS', accion: 'CONTACTO_EDITADO', detalle: { descripcion: 'Editó un contacto', parentesco: 'Hermano' } },
  { daysAgo: 1, at: [19, 45], categoria: 'AJUSTES', accion: 'VIBRACION', detalle: { descripcion: 'Desactivó la vibración en los avisos', valor_anterior: true, valor_nuevo: false } },
  { daysAgo: 3, at: [8, 5], categoria: 'AJUSTES', accion: 'PALABRA_ACTIVACION', detalle: { descripcion: 'Cambió la palabra de activación' } },
  { daysAgo: 3, at: [8, 20], categoria: 'CONTACTOS', accion: 'CONTACTO_ELIMINADO', detalle: { descripcion: 'Eliminó un contacto', parentesco: 'Amigo' } },
];

function buildDemoActivities(user: string): LogActividadLocal[] {
  const today = new Date();
  return ACTIVITY_SPECS.map((spec, i) => ({
    id_log: `demo_log_${i}`,
    id_usuario: user,
    categoria: spec.categoria,
    accion: spec.accion,
    detalle_contexto: spec.detalle,
    fecha_hora: new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - spec.daysAgo,
      spec.at[0],
      spec.at[1]
    ).toISOString(),
    demo: true,
  }));
}

interface DemoSpec {
  daysAgo: number;
  start: [number, number];
  minutes: number;
  modulo: CodigoModulo;
  ops: number;
  estado: EstadoSesion;
}

const SPECS: DemoSpec[] = [
  { daysAgo: 0, start: [6, 30], minutes: 12, modulo: 'GUIA_CAMINO', ops: 14, estado: 'FINALIZADA' },
  { daysAgo: 0, start: [9, 5], minutes: 4, modulo: 'ESCANER_VISUAL', ops: 3, estado: 'SIN_CONEXION' },
  { daysAgo: 0, start: [11, 40], minutes: 7, modulo: 'GUIA_CAMINO', ops: 6, estado: 'INTERRUMPIDA' },
  { daysAgo: 1, start: [8, 15], minutes: 3, modulo: 'PRACTICA_VOZ', ops: 5, estado: 'FINALIZADA' },
  { daysAgo: 1, start: [18, 20], minutes: 9, modulo: 'ESCANER_VISUAL', ops: 1, estado: 'FINALIZADA' },
  { daysAgo: 3, start: [7, 0], minutes: 20, modulo: 'GUIA_CAMINO', ops: 22, estado: 'SIN_CONEXION' },
];

function currentUser(): string {
  try {
    return normalizeUserKey(localStorage.getItem('asistente_user_email'));
  } catch {
    return normalizeUserKey('');
  }
}

function buildDemo(user: string): SesionAsistenciaLocal[] {
  const today = new Date();
  return SPECS.map((spec, i) => {
    const inicio = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - spec.daysAgo,
      spec.start[0],
      spec.start[1]
    );
    const fin = new Date(inicio.getTime() + spec.minutes * 60_000);
    const tipo: TipoConectividad =
      spec.estado === 'SIN_CONEXION' ? 'OFFLINE_LOCAL' : 'ONLINE_CLOUD';
    return {
      id_sesion: `demo_${i}`,
      id_usuario: user,
      codigo_modulo: spec.modulo,
      tipo_conectividad: tipo,
      fecha_inicio: inicio.toISOString(),
      fecha_fin: fin.toISOString(),
      ultima_actividad: fin.toISOString(),
      total_operaciones: spec.ops,
      estado: spec.estado,
      demo: true,
    };
  });
}

export function installHistoryDemo(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>).__historialDemo = {
    cargar() {
      const user = currentUser();
      const real = loadSessions(user).filter((s) => !s.demo);
      saveSessions(user, [...buildDemo(user), ...real]);
      const realActivities = loadActivities(user).filter((a) => !a.demo);
      saveActivities(user, [...buildDemoActivities(user), ...realActivities]);
      console.info(
        `[historialDemo] ${SPECS.length} sesiones y ${ACTIVITY_SPECS.length} actividades de ejemplo cargadas para ${user}.`
      );
    },
    borrar() {
      const user = currentUser();
      saveSessions(user, loadSessions(user).filter((s) => !s.demo));
      saveActivities(user, loadActivities(user).filter((a) => !a.demo));
      console.info(`[historialDemo] Sesiones y actividades de ejemplo borradas para ${user}.`);
    },
  };
}
