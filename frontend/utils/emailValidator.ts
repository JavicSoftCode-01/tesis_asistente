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

export const EMAIL_EMPTY_ERROR = 'Ingresa tu correo electrónico';
export const EMAIL_FORMAT_ERROR = 'El correo no tiene un formato válido. Ejemplo: nombre@gmail.com';
/** Dominio no permitido o mal escrito (gmial.com, hom.com, empresa.com…). */
export const EMAIL_DOMAIN_NOT_ALLOWED_ERROR = 'Revisa tu correo de nuevo, por favor';

export interface EmailValidationResult {
  isValid: boolean;
  error: string | null;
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

/** True si el dominio es institucional permitido: nombre de institución + terminación permitida. */
export function isAllowedInstitutionalDomain(domain: string): boolean {
  const suffix = ALLOWED_INSTITUTIONAL_EMAIL_SUFFIXES.find((s) => domain.endsWith(s));
  if (!suffix) return false;

  const institution = domain.slice(0, -suffix.length);
  if (!institution) return false; // "ana@edu.ec" no tiene institución

  return domain.split('.').every((label) => DOMAIN_LABEL.test(label));
}

/**
 * Valida el correo: formato y luego dominio permitido (personal o institucional).
 * Sin sugerencias: un dominio no permitido o mal escrito es simplemente un error.
 */
export function validateEmail(value: string): EmailValidationResult {
  const email = normalizeEmail(value);

  if (!email) {
    return { isValid: false, error: EMAIL_EMPTY_ERROR };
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
    return { isValid: false, error: EMAIL_FORMAT_ERROR };
  }

  if (ALLOWED_PERSONAL_EMAIL_DOMAINS.includes(domain) || isAllowedInstitutionalDomain(domain)) {
    return { isValid: true, error: null };
  }

  return { isValid: false, error: EMAIL_DOMAIN_NOT_ALLOWED_ERROR };
}
