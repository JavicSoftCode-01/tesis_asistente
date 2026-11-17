import { useRef, useState } from 'react';
import { normalizeName, toTitleCaseName } from '../../../utils/nameValidator';
import { sanitizePhone } from '../../../utils/phoneValidator';
import { normalizeEmail } from '../../../utils/emailValidator';
import { validateRelationship } from '../../../utils/relationshipValidator';
import {
  CONTACT_FIELD_ORDER,
  getContactFieldError,
  type ContactFieldKey,
  type ContactValidationContext,
} from '../../../utils/contactValidator';
import type { ToastType } from '../../context/ToastContext';

export type ContactFormValues = Record<ContactFieldKey, string>;

export const EMPTY_CONTACT_FORM: ContactFormValues = {
  contactName: '',
  relationship: '',
  phone: '',
  email: '',
};

const SUCCESS_MESSAGES: Record<ContactFieldKey, string> = {
  contactName: 'Nombre válido',
  relationship: 'Parentesco válido',
  phone: 'Teléfono válido',
  email: 'Correo válido',
};

interface UseContactFormOptions {
  initialValues?: ContactFormValues;
  /** Datos para comparar (usuario y otros contactos); se lee en cada validación. */
  getContext: () => ContactValidationContext;
  showToast: (message: string, type?: ToastType) => void;
}

/**
 * Formulario de un contacto de emergencia (registro paso 2 y pantalla Contactos):
 * - valida al salir del campo (sin error si está vacío y nunca se escribió);
 * - si el campo YA tiene error, lo revalida mientras se escribe (sin toast);
 * - validateAll() revisa en orden y pone el foco en el primer error.
 * Nunca se lee el correo ni el teléfono en voz alta: los toasts solo llevan el mensaje.
 */
export function useContactForm({ initialValues, getContext, showToast }: UseContactFormOptions) {
  const [values, setValues] = useState<ContactFormValues>(initialValues ?? EMPTY_CONTACT_FORM);
  const [errors, setErrors] = useState<Partial<Record<ContactFieldKey, string | null>>>({});
  const [touched, setTouched] = useState<Partial<Record<ContactFieldKey, boolean>>>({});

  const refs: Record<ContactFieldKey, React.RefObject<HTMLInputElement | null>> = {
    contactName: useRef<HTMLInputElement>(null),
    relationship: useRef<HTMLInputElement>(null),
    phone: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  const setValue = (field: ContactFieldKey, value: string) =>
    setValues((prev) => ({ ...prev, [field]: value }));
  const setFieldError = (field: ContactFieldKey, error: string | null) =>
    setErrors((prev) => ({ ...prev, [field]: error }));

  const getError = (field: ContactFieldKey, value: string = values[field]) =>
    getContactFieldError(field, value, getContext());

  /** onChange: guarda el valor y, SOLO si ya hay error, revalida con el valor nuevo. */
  const handleChange = (field: ContactFieldKey, raw: string) => {
    const value = field === 'phone' ? sanitizePhone(raw) : raw;
    setValue(field, value);
    if (value) setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
    if (!errors[field]) return;
    setFieldError(field, getError(field, value));
  };

  /** onBlur: limpia el valor y valida; toast 'success' o 'error'. */
  const handleBlur = (field: ContactFieldKey) => {
    let value = values[field];
    if (field === 'contactName') value = normalizeName(value);
    if (field === 'relationship') value = validateRelationship(value).value ?? value;
    if (value !== values[field]) setValue(field, value);

    if (!value && !touched[field]) return;
    const error = getError(field, value);
    setFieldError(field, error);
    showToast(error ?? SUCCESS_MESSAGES[field], error ? 'error' : 'success');
  };

  /** Revisa en el orden de la pantalla; muestra el primer error, le pone el foco y devuelve false. */
  const validateAll = (): boolean => {
    for (const field of CONTACT_FIELD_ORDER) {
      const error = getError(field);
      if (error) {
        setFieldError(field, error);
        showToast(error, 'error');
        refs[field].current?.focus();
        return false;
      }
      setFieldError(field, null);
    }
    return true;
  };

  /** Datos limpios para guardar: nombre con mayúscula inicial, parentesco oficial, correo en minúsculas. */
  const getCleanData = () => ({
    name: toTitleCaseName(values.contactName),
    relationship: validateRelationship(values.relationship).value ?? normalizeName(values.relationship),
    phone: values.phone,
    email: normalizeEmail(values.email),
  });

  /** Vuelve a un formulario limpio, sin errores. */
  const reset = (next: ContactFormValues = EMPTY_CONTACT_FORM) => {
    setValues(next);
    setErrors({});
    setTouched({});
  };

  /** Props comunes del input de un campo (valor, eventos, foco y accesibilidad). */
  const inputProps = (field: ContactFieldKey) => ({
    ref: refs[field],
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => handleChange(field, e.target.value),
    onBlur: () => handleBlur(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
  });

  return {
    values,
    errors,
    inputProps,
    validateAll,
    getCleanData,
    reset,
  };
}

export type ContactForm = ReturnType<typeof useContactForm>;
