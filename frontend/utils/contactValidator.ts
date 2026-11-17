import { validateName } from './nameValidator';
import { validatePhone } from './phoneValidator';
import { validateEmail, normalizeEmail } from './emailValidator';
import { validateRelationship } from './relationshipValidator';

/** Campos del formulario de un contacto de emergencia. */
export type ContactFieldKey = 'contactName' | 'relationship' | 'phone' | 'email';

/** Orden de validación: el orden de los campos en pantalla. */
export const CONTACT_FIELD_ORDER: readonly ContactFieldKey[] = [
  'contactName',
  'relationship',
  'phone',
  'email',
];

export const CONTACT_PHONE_EMPTY_ERROR = 'Ingresa el número de tu contacto';
export const CONTACT_PHONE_SAME_AS_USER_ERROR = 'El número de tu contacto debe ser diferente al tuyo';
export const CONTACT_PHONE_DUPLICATE_ERROR = 'Ya tienes un contacto con ese número';
export const CONTACT_EMAIL_EMPTY_ERROR = 'Ingresa el correo de tu contacto';
export const CONTACT_EMAIL_SAME_AS_USER_ERROR = 'El correo de tu contacto debe ser diferente al tuyo';
export const CONTACT_EMAIL_DUPLICATE_ERROR = 'Ya tienes un contacto con ese correo';

/** Datos con los que se compara el contacto (nunca se muestran ni se leen). */
export interface ContactValidationContext {
  /** Teléfono del usuario (vacío si no se conoce). */
  userPhone: string;
  /** Correo del usuario (vacío si no se conoce). */
  userEmail: string;
  /** Los OTROS contactos ya guardados (al editar, sin el que se edita). */
  otherContacts: readonly { phone: string; email: string }[];
}

/**
 * Error de un campo del contacto, o null si es válido. Reúne las reglas del registro
 * (nombre, parentesco, teléfono, correo, distinto al usuario) y la de no repetir el
 * teléfono o el correo de otro contacto.
 */
export function getContactFieldError(
  field: ContactFieldKey,
  value: string,
  ctx: ContactValidationContext
): string | null {
  switch (field) {
    case 'contactName':
      return validateName(value, 'contacto').error;

    case 'relationship':
      return validateRelationship(value).error;

    case 'phone': {
      if (!value) return CONTACT_PHONE_EMPTY_ERROR;
      const error = validatePhone(value).error;
      if (error) return error;
      if (ctx.userPhone && value === ctx.userPhone) return CONTACT_PHONE_SAME_AS_USER_ERROR;
      if (ctx.otherContacts.some((c) => c.phone === value)) return CONTACT_PHONE_DUPLICATE_ERROR;
      return null;
    }

    case 'email': {
      const email = normalizeEmail(value);
      if (!email) return CONTACT_EMAIL_EMPTY_ERROR;
      const error = validateEmail(value).error;
      if (error) return error;
      if (ctx.userEmail && email === normalizeEmail(ctx.userEmail)) return CONTACT_EMAIL_SAME_AS_USER_ERROR;
      if (ctx.otherContacts.some((c) => normalizeEmail(c.email) === email)) {
        return CONTACT_EMAIL_DUPLICATE_ERROR;
      }
      return null;
    }
  }
}
