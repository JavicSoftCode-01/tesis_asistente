/** Dominios personales permitidos. */
export const ALLOWED_PERSONAL_EMAIL_DOMAINS: readonly string[] = [
  'gmail.com',
  'hotmail.com',
  'hotmail.es',
  'outlook.com',
  'outlook.es',
  'live.com',
  'yahoo.com',
  'yahoo.es',
  'icloud.com',
];

/** Terminaciones de correos institucionales permitidas (requieren un nombre de institución antes). */
export const ALLOWED_INSTITUTIONAL_EMAIL_SUFFIXES: readonly string[] = [
  '.edu.ec',
  '.gob.ec',
  '.com.ec',
  '.org.ec',
  '.mil.ec',
];

/**
 * Mensaje cuando el dominio se parece a uno permitido.
 * Es lo único que se lee en voz alta (nunca se lee el correo del usuario);
 * en pantalla se completa con "¿Quisiste decir …?".
 */
export const EMAIL_DOMAIN_TYPO_ERROR =
  'El correo está incorrecto. Revisa lo que escribiste después de la arroba';

/**
 * Inicio del texto VISIBLE bajo el campo cuando hay sugerencia; se completa con
 * "¿Quisiste decir …?". Se oculta al lector de pantalla para no leer el correo.
 */
export const EMAIL_DOMAIN_TYPO_VISIBLE_TEXT = 'El correo está incorrecto.';

/** Mensaje cuando el dominio no está permitido ni se parece a uno permitido. */
export const EMAIL_DOMAIN_NOT_ALLOWED_ERROR =
  'El correo está incorrecto. Usa un correo de Gmail, Hotmail, Outlook, Yahoo, iCloud o uno institucional';

/** Distancia máxima (Levenshtein) para sugerir un dominio personal permitido. */
const MAX_SUGGESTION_DISTANCE = 2;

export interface EmailValidationResult {
  isValid: boolean;
  error: string | null;
  /** Correo sugerido si el dominio se parece a uno permitido (p. ej. "roxa23@yahoo.com"). */
  suggestion: string | null;
}

// Parte local: letras, números, punto, guion o guion bajo; sin punto al inicio/final ni puntos seguidos
const LOCAL_PART = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/;
// Formato general del dominio: partes separadas por un punto, al menos un punto, extensión de 2+ letras
const DOMAIN_FORMAT = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
// Cada parte de un dominio institucional: letras, números y guion; sin guion al inicio ni al final
const DOMAIN_LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/**
 * Limpia el correo: quita espacios al inicio y al final y lo pasa a minúsculas.
 * Usar este valor al iniciar sesión.
 */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Distancia de Levenshtein: cuántas letras hay que agregar, quitar o cambiar para pasar de `a` a `b`. */
export function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    prev = curr;
  }
  return prev[b.length]!;
}

/** True si el dominio es institucional permitido: nombre de institución + terminación permitida. */
export function isAllowedInstitutionalDomain(domain: string): boolean {
  const suffix = ALLOWED_INSTITUTIONAL_EMAIL_SUFFIXES.find((s) => domain.endsWith(s));
  if (!suffix) return false;

  const institution = domain.slice(0, -suffix.length);
  if (!institution) return false; // "ana@edu.ec" no tiene institución

  return domain.split('.').every((label) => DOMAIN_LABEL.test(label));
}

/** Dominio personal permitido más parecido (distancia 1 o 2), o null si ninguno se parece. */
export function findSimilarPersonalDomain(domain: string): string | null {
  let best: { domain: string; distance: number } | null = null;
  for (const allowed of ALLOWED_PERSONAL_EMAIL_DOMAINS) {
    const distance = levenshtein(domain, allowed);
    if (distance >= 1 && distance <= MAX_SUGGESTION_DISTANCE && (!best || distance < best.distance)) {
      best = { domain: allowed, distance };
    }
  }
  return best ? best.domain : null;
}

/**
 * Valida el correo: formato y luego dominio permitido (personal o institucional).
 * Si el dominio se parece a uno personal permitido, sugiere la corrección.
 */
export function validateEmail(value: string): EmailValidationResult {
  const email = normalizeEmail(value);

  if (!email) {
    return { isValid: false, error: 'Ingresa tu correo electrónico', suggestion: null };
  }

  const parts = email.split('@');
  const [local, domain] = parts;
  if (
    parts.length !== 2 ||
    !local ||
    !domain ||
    !LOCAL_PART.test(local) ||
    !DOMAIN_FORMAT.test(domain)
  ) {
    return {
      isValid: false,
      error: 'El correo no tiene un formato válido. Ejemplo: nombre@gmail.com',
      suggestion: null,
    };
  }

  if (ALLOWED_PERSONAL_EMAIL_DOMAINS.includes(domain) || isAllowedInstitutionalDomain(domain)) {
    return { isValid: true, error: null, suggestion: null };
  }

  const similar = findSimilarPersonalDomain(domain);
  if (similar) {
    return { isValid: false, error: EMAIL_DOMAIN_TYPO_ERROR, suggestion: `${local}@${similar}` };
  }

  return { isValid: false, error: EMAIL_DOMAIN_NOT_ALLOWED_ERROR, suggestion: null };
}
