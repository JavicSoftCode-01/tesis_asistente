export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

export function validatePassword(password: string): PasswordValidationResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const errors: string[] = [];
  if (!minLength) errors.push('Mínimo 8 caracteres');
  if (!hasUpper || !hasLower) errors.push('Letras mayúsculas y minúsculas');
  if (!hasNumber) errors.push('Al menos un número');

  // Los 3 requisitos visuales exigidos en la UI
  const isValid = minLength && hasUpper && hasLower && hasNumber;

  return {
    isValid,
    errors,
    checks: {
      minLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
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
