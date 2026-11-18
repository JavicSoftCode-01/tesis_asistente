/**
 * Saneado de texto técnico (mensajes y stacks de error).
 * Se aplica al guardar y otra vez al responder: nunca deben salir contraseñas,
 * tokens, cabeceras Authorization, claves de API ni imágenes en base64.
 */
export function sanearTextoTecnico(texto: string): string {
  return texto
    .replace(/data:(image|audio|video)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '[ARCHIVO OMITIDO]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [OCULTO]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[TOKEN OCULTO]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}/g, '[CLAVE OCULTA]')
    .replace(/\$argon2[a-z]*\$[^\s"',}]+/gi, '[HASH OCULTO]')
    .replace(
      /\b(password|password_hash|contrase(?:ñ|n)a|pass|pwd|token|secret|api[_-]?key|x-goog-api-key|authorization|key)(["']?\s*[:=]\s*["']?)[^\s"',}&]+/gi,
      '$1$2[OCULTO]'
    )
    .replace(/[A-Za-z0-9+/]{200,}={0,2}/g, '[DATOS BINARIOS OMITIDOS]');
}

/** Sanea y recorta al largo de la columna. */
export function sanearYRecortar(texto: string | null | undefined, max: number): string | null {
  if (texto === null || texto === undefined) return null;
  const limpio = sanearTextoTecnico(String(texto)).trim();
  if (!limpio) return null;
  return limpio.length > max ? `${limpio.slice(0, max - 1)}…` : limpio;
}

/** Iniciales: primera letra del nombre y del apellido; si no hay apellido, dos letras del nombre. */
export function inicialesDe(nombres: string, apellidos: string): string {
  const n = (nombres || '').trim();
  const a = (apellidos || '').trim();
  if (n && a) return (n[0] + a[0]).toUpperCase();
  const solo = (n || a).replace(/\s+/g, '');
  return (solo.slice(0, 2) || '?').toUpperCase();
}

export function nombreCompleto(nombres: string, apellidos: string): string {
  return `${nombres ?? ''} ${apellidos ?? ''}`.trim();
}
