/** Largo mínimo y máximo para nombres y apellidos. */
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 50;

export type NameField = 'nombres' | 'apellidos';

export interface NameValidationResult {
  isValid: boolean;
  error: string | null;
}

// Letras de cualquier idioma (incluye tildes, ñ y ü), espacios, apóstrofo y guion
const NAME_CHARS = /^[\p{L}' ’-]+$/u;
const LETTER = /\p{L}/gu;

const EMPTY_ERRORS: Record<NameField, string> = {
  nombres: 'Ingresa tus nombres',
  apellidos: 'Ingresa tus apellidos',
};

/**
 * Limpia el nombre: quita espacios al inicio y al final y reduce los espacios dobles a uno.
 * Usar este valor al guardar.
 */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Valida nombres o apellidos: obligatorio, solo letras (con tildes, ñ, ü),
 * espacios, apóstrofo y guion; entre 2 y 50 caracteres.
 */
export function validateName(value: string, field: NameField): NameValidationResult {
  const name = normalizeName(value);

  if (!name) {
    return { isValid: false, error: EMPTY_ERRORS[field] };
  }
  if (!NAME_CHARS.test(name)) {
    return { isValid: false, error: 'Solo puedes usar letras' };
  }
  if ((name.match(LETTER) ?? []).length < NAME_MIN_LENGTH) {
    return { isValid: false, error: `Escribe al menos ${NAME_MIN_LENGTH} letras` };
  }
  if (name.length > NAME_MAX_LENGTH) {
    return { isValid: false, error: `Máximo ${NAME_MAX_LENGTH} caracteres` };
  }
  return { isValid: true, error: null };
}
