/** Cantidad máxima de dígitos permitidos para un número de teléfono. */
export const PHONE_MAX_DIGITS = 10;

export interface PhoneValidationResult {
  isValid: boolean;
  error: string | null;
}

/**
 * Limpia el texto ingresado: elimina todo lo que no sea dígito
 * y recorta al máximo permitido. Usar en el onChange del input.
 */
export function sanitizePhone(value: string): string {
  return value.replace(/\D/g, '').slice(0, PHONE_MAX_DIGITS);
}

/**
 * Valida que el teléfono contenga solo números y exactamente 10 dígitos.
 */
export function validatePhone(phone: string): PhoneValidationResult {
  if (!phone) {
    return { isValid: false, error: 'El teléfono es obligatorio.' };
  }
  if (!/^\d+$/.test(phone)) {
    return { isValid: false, error: 'El teléfono solo debe contener números.' };
  }
  if (phone.length < PHONE_MAX_DIGITS) {
    const faltan = PHONE_MAX_DIGITS - phone.length;
    return {
      isValid: false,
      error: `Teléfono incompleto, tiene ${phone.length} dígitos y le ${
        faltan === 1 ? 'falta 1 dígito' : `faltan ${faltan} dígitos`
      }.`,
    };
  }
  if (phone.length > PHONE_MAX_DIGITS) {
    return {
      isValid: false,
      error: `El teléfono debe tener como máximo ${PHONE_MAX_DIGITS} dígitos.`,
    };
  }
  return { isValid: true, error: null };
}
