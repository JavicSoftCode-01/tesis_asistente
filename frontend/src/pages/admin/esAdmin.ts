/**
 * Única fuente de verdad del rol administrativo (CU02, CU17).
 *
 * FASE 2 (actual): el login usa el backend, que devuelve el JWT y el rol del
 * usuario. El rol se guarda junto al token y el servidor lo vuelve a validar
 * en cada endpoint /api/admin/* (401/403 si no es ADMIN).
 *
 * Si se entró sin conexión (sin token ni rol), se usa el correo de la cuenta
 * administrativa solo para elegir la pantalla; los datos del panel igual
 * requieren el token, así que el panel mostrará el estado de error.
 */

export const CORREO_ADMIN = 'admin123@gmail.com';
export const NOMBRE_ROL_ADMIN = 'ADMIN';

export interface UsuarioSesion {
  correo?: string | null;
  rol?: string | null;
}

export function esAdmin(usuario: UsuarioSesion | null | undefined): boolean {
  if (!usuario) return false;
  if (usuario.rol) return usuario.rol === NOMBRE_ROL_ADMIN;
  return (usuario.correo ?? '').trim().toLowerCase() === CORREO_ADMIN;
}

/** Ruta de inicio que corresponde a cada rol. */
export function rutaInicioPorRol(usuario: UsuarioSesion | null | undefined): string {
  return esAdmin(usuario) ? '/admin' : '/inicio';
}
