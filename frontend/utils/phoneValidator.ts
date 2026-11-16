/** Cantidad máxima de dígitos permitidos para un número de teléfono. */
export const PHONE_MAX_DIGITS = 10;

/** Prefijo obligatorio de un celular de Ecuador. */
export const PHONE_REQUIRED_PREFIX = '09';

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
 * Valida un celular de Ecuador: obligatorio, solo números,
 * exactamente 10 dígitos y que empiece con 09.
 */
export function validatePhone(phone: string): PhoneValidationResult {
  if (!phone) {
    return { isValid: false, error: 'Ingresa tu número de teléfono' };
  }
  if (!/^\d+$/.test(phone)) {
    return { isValid: false, error: 'El teléfono solo debe contener números' };
  }
  if (phone.length !== PHONE_MAX_DIGITS) {
    return { isValid: false, error: `El teléfono debe tener ${PHONE_MAX_DIGITS} números` };
  }
  if (!phone.startsWith(PHONE_REQUIRED_PREFIX)) {
    return { isValid: false, error: `El número debe empezar con ${PHONE_REQUIRED_PREFIX}` };
  }
  return { isValid: true, error: null };
}
