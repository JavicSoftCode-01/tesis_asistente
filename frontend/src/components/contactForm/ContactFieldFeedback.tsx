import React from 'react';
import type { ContactFieldKey } from '../../../utils/contactValidator';
import type { ContactForm } from './useContactForm';

interface Props {
  form: ContactForm;
  field: ContactFieldKey;
}

/** Mensaje rojo bajo el campo (role="alert"); el mismo texto del toast y de la voz. */
export const ContactFieldFeedback: React.FC<Props> = ({ form, field }) => {
  const error = form.errors[field];
  if (!error) return null;

  return (
    <p id={`${field}-error`} role="alert" className="text-xs text-[#D94834] font-semibold mt-1">
      {error}
    </p>
  );
};
