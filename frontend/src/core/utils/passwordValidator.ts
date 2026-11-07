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
  if (!hasUpper) errors.push('Al menos una letra mayúscula');
  if (!hasLower) errors.push('Al menos una letra minúscula');
  if (!hasNumber) errors.push('Al menos un número');
  if (!hasSpecial) errors.push('Al menos un símbolo o carácter especial (!@#$%...)');

  return {
    isValid: minLength && hasUpper && hasLower && hasNumber && hasSpecial,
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
