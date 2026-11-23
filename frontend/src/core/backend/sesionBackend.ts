/**
 * Conexión de la app con el backend: login real con JWT, sesiones, actividad (CU16)
 * y reporte de errores de la app (CU20).
 *
 * Reglas:
 * - Todo lo que es métrica o registro es "fail-safe": si el backend falla o no hay
 *   conexión, la app sigue funcionando igual y el error se ignora en silencio.
 * - Nunca se envían imágenes, audio, contraseñas ni coordenadas en los registros.
 * - La contraseña de registro se guarda solo en memoria (nunca en localStorage).
 */
import { fetchWithApiFallback } from '../../config/api';
import { APP_VERSION } from '../../version';

export const CLAVE_TOKEN = 'asistente_token';
export const CLAVE_TOKEN_LEGACY = 'asistente_jwt_token';
export const CLAVE_ROL = 'asistente_user_rol';
const CLAVE_SESION_APP = 'asistente_sesion_app';

// ---------------------------------------------------------------
// Almacenamiento seguro (puede fallar en modo privado)
// ---------------------------------------------------------------

function leer(storage: Storage | undefined, clave: string): string | null {
  try {
    return storage?.getItem(clave) ?? null;
  } catch {
    return null;
  }
}
function escribir(storage: Storage | undefined, clave: string, valor: string | null) {
  try {
    if (valor === null) storage?.removeItem(clave);
    else storage?.setItem(clave, valor);
  } catch {
    // sin almacenamiento disponible
  }
}
const local = typeof localStorage !== 'undefined' ? localStorage : undefined;
const sesion = typeof sessionStorage !== 'undefined' ? sessionStorage : undefined;

export const leerToken = () => leer(local, CLAVE_TOKEN) || leer(local, CLAVE_TOKEN_LEGACY);
export const leerRol = () => leer(local, CLAVE_ROL);

export function guardarCredenciales(token: string | null, rol: string | null) {
  escribir(local, CLAVE_TOKEN, token);
  escribir(local, CLAVE_TOKEN_LEGACY, token);
  escribir(local, CLAVE_ROL, rol);
}

// ---------------------------------------------------------------
// Datos del dispositivo
// ---------------------------------------------------------------

export function dispositivoActual(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  return /Mobile/i.test(ua) ? 'Navegador · Móvil' : 'Navegador · PC';
}

export { APP_VERSION };

// ---------------------------------------------------------------
// Peticiones
// ---------------------------------------------------------------

export async function peticion(ruta: string, init: RequestInit & { conToken?: boolean } = {}): Promise<Response> {
  const { conToken = true, headers, ...resto } = init;
  const token = conToken ? leerToken() : null;
  return fetchWithApiFallback(ruta, {
    ...resto,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...((headers as Record<string, string>) ?? {}),
    },
  });
}

/** Envío en segundo plano: no espera, no lanza, no bloquea. */
function enSegundoPlano(ruta: string, cuerpo: unknown, requiereToken = true) {
  if (requiereToken && !leerToken()) return;
  void peticion(ruta, { method: 'POST', body: JSON.stringify(cuerpo), keepalive: true }).catch(() => {});
}

// ---------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------

export interface UsuarioBackend {
  nombres?: string;
  apellidos?: string;
  correo?: string;
  rol?: { nombre?: string } | null;
}

export type ResultadoAuth =
  | { tipo: 'ok'; token: string; rol: string | null; usuario: UsuarioBackend }
  | { tipo: 'credenciales' } // 401: correo o contraseña incorrectos
  | { tipo: 'existe' } // 409: el correo ya está registrado
  | { tipo: 'rechazado'; mensaje?: string } // 400 u otro error de validación
  | { tipo: 'sin_conexion' }; // red caída / servidor apagado

async function autenticar(ruta: string, cuerpo: unknown): Promise<ResultadoAuth> {
  try {
    const res = await peticion(ruta, { method: 'POST', body: JSON.stringify(cuerpo), conToken: false });
    const datos = await res.json().catch(() => ({}));
    if (res.ok && datos?.token) {
      return { tipo: 'ok', token: datos.token, rol: datos.user?.rol?.nombre ?? null, usuario: datos.user ?? {} };
    }
    if (res.status === 401) return { tipo: 'credenciales' };
    if (res.status === 409) return { tipo: 'existe' };
    if (res.status >= 500) return { tipo: 'sin_conexion' };
    return { tipo: 'rechazado', mensaje: datos?.message };
  } catch {
    return { tipo: 'sin_conexion' };
  }
}

export const loginBackend = (correo: string, password: string) =>
  autenticar('/api/auth/login', { correo, password });

export const loginGoogleBackend = (google_sub: string, correo?: string, nombre?: string) => {
  const [nombres, ...resto] = (nombre ?? '').trim().split(/\s+/);
  return autenticar('/api/auth/login', {
    google_sub,
    correo,
    nombres: nombres || undefined,
    apellidos: resto.join(' ') || undefined,
  });
};

export interface DatosRegistro {
  nombres: string;
  apellidos: string;
  correo: string;
  telefono?: string;
  fechaNacimiento?: string; // aaaa-mm-dd
}

/** La contraseña del Paso 1 vive solo en memoria hasta terminar el registro. */
let claveRegistro: string | null = null;
export const recordarClaveRegistro = (clave: string) => {
  claveRegistro = clave;
};
export const olvidarClaveRegistro = () => {
  claveRegistro = null;
};

export async function registrarBackend(d: DatosRegistro): Promise<ResultadoAuth> {
  const password = claveRegistro;
  if (!password) return { tipo: 'rechazado', mensaje: 'Sin contraseña en memoria' };
  const r = await autenticar('/api/auth/register', {
    nombres: d.nombres,
    apellidos: d.apellidos,
    correo: d.correo,
    telefono: d.telefono || undefined,
    fecha_nacimiento: /^\d{4}-\d{2}-\d{2}$/.test(d.fechaNacimiento ?? '') ? d.fechaNacimiento : undefined,
    password,
  });
  // Si el correo ya existía, se intenta entrar con la misma contraseña
  if (r.tipo === 'existe') return loginBackend(d.correo, password);
  return r;
}

// ---------------------------------------------------------------
// Sesiones de la app (CU16)
// ---------------------------------------------------------------

/** Abre una sesión en el backend si esta pestaña/proceso aún no tiene una. */
export async function iniciarSesionApp(): Promise<void> {
  if (!leerToken() || leer(sesion, CLAVE_SESION_APP)) return;
  escribir(sesion, CLAVE_SESION_APP, 'pendiente');
  try {
    const res = await peticion('/api/actividad/sesion/inicio', {
      method: 'POST',
      body: JSON.stringify({ dispositivo: dispositivoActual() }),
    });
    const datos = await res.json().catch(() => ({}));
    escribir(sesion, CLAVE_SESION_APP, res.ok && datos?.id_sesion_app ? String(datos.id_sesion_app) : null);
  } catch {
    escribir(sesion, CLAVE_SESION_APP, null);
  }
}

/** Cierra la sesión del backend (al cerrar sesión en la app). */
export function cerrarSesionApp(): void {
  const id = leer(sesion, CLAVE_SESION_APP);
  escribir(sesion, CLAVE_SESION_APP, null);
  enSegundoPlano('/api/actividad/sesion/fin', id && /^\d+$/.test(id) ? { id_sesion_app: id } : {});
}

// ---------------------------------------------------------------
// Actividad (CU16) y errores de la app (CU20)
// ---------------------------------------------------------------

export type SeccionApp = 'DETECCION' | 'ESCANER' | 'PRACTICA_VOZ' | 'HISTORIAL';

export interface UsoSeccion {
  tipo: SeccionApp;
  inicio: string;
  duracion_s: number;
  documentos?: number;
  comandos?: number;
  sesiones?: number;
}

export const registrarUsoSeccion = (uso: UsoSeccion) => enSegundoPlano('/api/actividad/evento', uso);

/** Alerta SOS: solo si se compartió GPS y a cuántos contactos se avisó (sin coordenadas). */
export const registrarSos = (gps_compartido: boolean, contactos_notificados: number) =>
  enSegundoPlano('/api/actividad/evento', { tipo: 'SOS', gps_compartido, contactos_notificados });

/**
 * ¿La app tiene ya permiso de ubicación? Se consulta sin pedir permiso
 * para no cambiar el flujo de la alerta.
 */
export async function ubicacionDisponible(): Promise<boolean> {
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return p?.state === 'granted';
  } catch {
    return false;
  }
}

export type NivelLog = 'ERROR' | 'ADVERTENCIA' | 'INFO';

/** Reporta un fallo de la app (permiso de cámara denegado, error no controlado...). */
export function reportarErrorApp(nivel: NivelLog, mensaje: string, extra: { codigo?: string; stack?: string } = {}) {
  const ruta = typeof window !== 'undefined' ? window.location.pathname : undefined;
  enSegundoPlano(
    '/api/logs',
    {
      nivel,
      mensaje: mensaje.slice(0, 2000),
      ruta,
      codigo: extra.codigo?.slice(0, 50),
      stack: extra.stack?.slice(0, 20_000),
      dispositivo: dispositivoActual(),
      version_app: APP_VERSION,
    },
    false
  );
}

/** Error de cámara → mensaje y código legibles (sin datos de la imagen). */
export function reportarErrorCamara(seccion: string, err: unknown) {
  const nombre = (err as { name?: string })?.name ?? '';
  const denegado = /NotAllowed|Permission|Security/i.test(nombre) || /denied|denegad/i.test(String((err as Error)?.message));
  reportarErrorApp(
    'ERROR',
    denegado ? `Permiso de cámara denegado en ${seccion}` : `No se pudo abrir la cámara en ${seccion}`,
    { codigo: nombre || (denegado ? 'CAMERA_DENIED' : 'CAMERA_ERROR'), stack: (err as Error)?.stack }
  );
}

let erroresGlobalesActivos = false;
/** Captura errores no controlados de la app y los reporta (una sola vez por proceso). */
export function activarReporteDeErrores() {
  if (erroresGlobalesActivos || typeof window === 'undefined') return;
  erroresGlobalesActivos = true;
  let enviados = 0;
  const limite = () => ++enviados <= 20; // evita bucles de errores repetidos
  window.addEventListener('error', (e) => {
    if (!limite()) return;
    reportarErrorApp('ERROR', e.message || 'Error no controlado', { codigo: 'WINDOW_ERROR', stack: e.error?.stack });
  });
  window.addEventListener('unhandledrejection', (e) => {
    if (!limite()) return;
    const r = e.reason as Error | undefined;
    reportarErrorApp('ERROR', r?.message || String(e.reason ?? 'Promesa rechazada'), {
      codigo: 'UNHANDLED_REJECTION',
      stack: r?.stack,
    });
  });
}

// ---------------------------------------------------------------
// Comentarios del usuario (Ajustes)
// ---------------------------------------------------------------

/** El backend acepta `seccion` opcional; la app ya no la envía (el comentario queda sin sección). */
export async function enviarComentario(texto: string): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  if (!leerToken()) {
    return { ok: false, mensaje: 'Inicia sesión con conexión a internet para enviar tu comentario.' };
  }
  try {
    const res = await peticion('/api/comentarios', { method: 'POST', body: JSON.stringify({ texto }) });
    if (res.ok) return { ok: true };
    const datos = await res.json().catch(() => ({}));
    if (res.status === 401) return { ok: false, mensaje: 'Tu sesión expiró. Vuelve a iniciar sesión.' };
    return { ok: false, mensaje: datos?.message || 'No se pudo enviar el comentario.' };
  } catch {
    return { ok: false, mensaje: 'Sin conexión. Inténtalo de nuevo más tarde.' };
  }
}
