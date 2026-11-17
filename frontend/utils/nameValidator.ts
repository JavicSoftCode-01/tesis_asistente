/** Largo mínimo y máximo para nombres y apellidos. */
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 50;

export type NameField = 'nombres' | 'apellidos' | 'contacto';

export interface NameValidationResult {
  isValid: boolean;
  error: string | null;
}

interface NameRules {
  emptyError: string;
  maxLength: number;
  /** Si acepta apóstrofo y guion además de letras y espacios. */
  allowPunctuation: boolean;
}

/** Reglas de cada campo; todos usan la misma lógica de validación. */
const RULES: Record<NameField, NameRules> = {
  nombres: { emptyError: 'Ingresa tus nombres', maxLength: NAME_MAX_LENGTH, allowPunctuation: true },
  apellidos: { emptyError: 'Ingresa tus apellidos', maxLength: NAME_MAX_LENGTH, allowPunctuation: true },
  contacto: {
    emptyError: 'Ingresa el nombre de tu contacto',
    maxLength: NAME_MAX_LENGTH,
    allowPunctuation: true,
  },
};

// Letras de cualquier idioma (incluye tildes, ñ y ü) y espacios; con o sin apóstrofo y guion
const NAME_CHARS = /^[\p{L}' ’-]+$/u;
const LETTERS_AND_SPACES = /^[\p{L} ]+$/u;
const LETTER = /\p{L}/gu;

/**
 * Limpia el nombre: quita espacios al inicio y al final y reduce los espacios dobles a uno.
 * Usar este valor al guardar.
 */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Mayúscula inicial en cada palabra (también después de guion o apóstrofo) y el resto en
 * minúsculas: "rosa bermeo" → "Rosa Bermeo", "sánchez-castillo" → "Sánchez-Castillo".
 * Limpia también los espacios sobrantes.
 */
export function toTitleCaseName(value: string): string {
  return normalizeName(value)
    .toLocaleLowerCase('es')
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toLocaleUpperCase('es'));
}

/**
 * Valida nombres, apellidos o nombre del contacto: obligatorio, solo letras (con tildes,
 * ñ, ü), espacios, apóstrofo y guion; mínimo 2 letras y máximo 50 caracteres.
 */
export function validateName(value: string, field: NameField): NameValidationResult {
  const rules = RULES[field];
  const name = normalizeName(value);

  if (!name) {
    return { isValid: false, error: rules.emptyError };
  }
  const allowedChars = rules.allowPunctuation ? NAME_CHARS : LETTERS_AND_SPACES;
  if (!allowedChars.test(name)) {
    return { isValid: false, error: 'Solo puedes usar letras' };
  }
  if ((name.match(LETTER) ?? []).length < NAME_MIN_LENGTH) {
    return { isValid: false, error: `Escribe al menos ${NAME_MIN_LENGTH} letras` };
  }
  if (name.length > rules.maxLength) {
    return { isValid: false, error: `Máximo ${rules.maxLength} caracteres` };
  }
  return { isValid: true, error: null };
}
