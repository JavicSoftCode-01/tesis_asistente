/** Largo máximo permitido para una contraseña (login y registro). */
export const PASSWORD_MAX_LENGTH = 64;

export const PASSWORD_EMPTY_ERROR = 'Ingresa tu contraseña';
export const PASSWORD_ONLY_SPACES_ERROR = 'La contraseña no puede estar formada solo por espacios';
export const PASSWORD_TOO_LONG_ERROR = `La contraseña no puede tener más de ${PASSWORD_MAX_LENGTH} caracteres`;

export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    /** No supera PASSWORD_MAX_LENGTH caracteres. */
    maxLength: boolean;
    /** No está formada solo por espacios. */
    notOnlySpaces: boolean;
  };
}

/** True si la contraseña tiene algo escrito pero son solo espacios. */
function isOnlySpaces(password: string): boolean {
  return password.length > 0 && password.trim().length === 0;
}

export function validatePassword(password: string): PasswordValidationResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const maxLength = password.length <= PASSWORD_MAX_LENGTH;
  const notOnlySpaces = !isOnlySpaces(password);

  const errors: string[] = [];
  if (!minLength) errors.push('Mínimo 8 caracteres');
  if (!hasUpper || !hasLower) errors.push('Letras mayúsculas y minúsculas');
  if (!hasNumber) errors.push('Al menos un número');
  if (!maxLength) errors.push(PASSWORD_TOO_LONG_ERROR);
  if (!notOnlySpaces) errors.push(PASSWORD_ONLY_SPACES_ERROR);

  // Los 3 requisitos visuales exigidos en la UI + máximo de caracteres y no solo espacios
  const isValid = minLength && hasUpper && hasLower && hasNumber && maxLength && notOnlySpaces;

  return {
    isValid,
    errors,
    checks: {
      minLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      maxLength,
      notOnlySpaces,
    },
  };
}

/**
 * Retorna los requisitos faltantes en formato hablado en español
 */
export function getMissingRequirementsText(password: string): string[] {
  const missing: string[] = [];
  if (password.length < 8) {
    missing.push('mínimo ocho caracteres');
  }
  if (!(/[A-Z]/.test(password) && /[a-z]/.test(password))) {
    missing.push('letras mayúsculas y minúsculas');
  }
  if (!/[0-9]/.test(password)) {
    missing.push('al menos un número');
  }
  return missing;
}

/**
 * Primer error de la contraseña según el orden del login, o null si es válida.
 * La contraseña se valida tal como se escribió (no se le quitan espacios).
 * El mensaje nunca incluye la contraseña.
 */
export function getPasswordError(password: string): string | null {
  if (!password) return PASSWORD_EMPTY_ERROR;
  if (isOnlySpaces(password)) return PASSWORD_ONLY_SPACES_ERROR;
  if (password.length > PASSWORD_MAX_LENGTH) return PASSWORD_TOO_LONG_ERROR;

  const missing = getMissingRequirementsText(password);
  if (missing.length > 0) {
    return `La contraseña está incorrecta. Le falta: ${missing.join(', ')}.`;
  }
  return null;
}
