/**
 * Única fuente de verdad del rol administrativo (CU02, CU17).
 *
 * FASE 1 (actual): el login del frontend es local, así que se compara
 * el correo con la cuenta administrativa conocida.
 *
 * FASE 2 (preparada): cuando el login devuelva el JWT del backend, el rol
 * vendrá en `usuario.rol` (payload { id_usuario, correo, rol }) y el
 * servidor lo validará en cada endpoint /api/admin/*. Para cambiar de fase
 * basta con editar el cuerpo de esta función; nada más en el panel
 * consulta el rol por su cuenta.
 */

export const CORREO_ADMIN = 'admin123@gmail.com';
export const NOMBRE_ROL_ADMIN = 'ADMIN';

export interface UsuarioSesion {
  correo?: string | null;
  rol?: string | null;
}

export function esAdmin(usuario: UsuarioSesion | null | undefined): boolean {
  if (!usuario) return false;

  // --- FASE 2: descomentar cuando el rol venga en el token ---
  // return usuario.rol === NOMBRE_ROL_ADMIN;

  // --- FASE 1 ---
  return (usuario.correo ?? '').trim().toLowerCase() === CORREO_ADMIN;
}

/** Ruta de inicio que corresponde a cada rol. */
export function rutaInicioPorRol(usuario: UsuarioSesion | null | undefined): string {
  return esAdmin(usuario) ? '/admin' : '/inicio';
}
