import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Volume2,
  Mic,
  Plus,
  Mail,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { validateName, normalizeName } from '../../utils/nameValidator';
import { sanitizePhone, validatePhone, PHONE_MAX_DIGITS } from '../../utils/phoneValidator';
import {
  validateEmail,
  normalizeEmail,
  EMAIL_DOMAIN_TYPO_VISIBLE_TEXT,
} from '../../utils/emailValidator';
import { validateRelationship } from '../../utils/relationshipValidator';
import { SuggestionChips } from '../components/SuggestionChips';

type FieldKey = 'contactName' | 'relationship' | 'phone' | 'email';

const FIELD_ORDER: FieldKey[] = ['contactName', 'relationship', 'phone', 'email'];

const PHONE_EMPTY_ERROR = 'Ingresa el número de tu contacto';
const PHONE_SAME_AS_USER_ERROR = 'El número de tu contacto debe ser diferente al tuyo';
const EMAIL_EMPTY_ERROR = 'Ingresa el correo de tu contacto';
const EMAIL_SAME_AS_USER_ERROR = 'El correo de tu contacto debe ser diferente al tuyo';

const SUCCESS_MESSAGES: Record<FieldKey, string> = {
  contactName: 'Nombre válido',
  relationship: 'Parentesco válido',
  phone: 'Teléfono válido',
  email: 'Correo válido',
};

// Estilos compartidos (mismos colores y forma que antes)
const inputBase =
  'w-full bg-white border-2 rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target';
const borderOk = 'border-[#D8D2C2] focus:border-[#2B5784]';
const borderError = 'border-[#D94834] focus:border-[#D94834]';
const errorText = 'text-xs text-[#D94834] font-semibold mt-1';

/** Teléfono y correo del usuario, tomados del borrador del Paso 1. */
function readUserFromStep1(): { telefono: string; email: string } {
  for (const key of ['asistente_pending_reg', 'asistente_step1_data']) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      return {
        telefono: String(data?.telefono ?? ''),
        email: normalizeEmail(String(data?.email ?? '')),
      };
    } catch {
      // borrador dañado: probar el siguiente
    }
  }
  return { telefono: '', email: '' };
}

export const RegisterStep2EmergencyScreen: React.FC = () => {
  const navigate = useNavigate();
  const { addContact, login, triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const savedStep2 = (() => {
    try {
      const raw = localStorage.getItem('asistente_step2_data');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [contactName, setContactName] = useState(savedStep2?.contactName || '');
  const [relationship, setRelationship] = useState(savedStep2?.relationship || '');
  const [phone, setPhone] = useState(sanitizePhone(savedStep2?.phone || ''));
  const [email, setEmail] = useState(savedStep2?.email || '');
  const [isPrimary, setIsPrimary] = useState(savedStep2?.isPrimary ?? true);

  // Errores bajo cada campo y campos en los que ya se escribió algo
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string | null>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [relationshipSuggestions, setRelationshipSuggestions] = useState<string[]>([]);

  const refs: Record<FieldKey, React.RefObject<HTMLInputElement | null>> = {
    contactName: useRef<HTMLInputElement>(null),
    relationship: useRef<HTMLInputElement>(null),
    phone: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
  };

  const setFieldError = (field: FieldKey, error: string | null) =>
    setErrors((prev) => ({ ...prev, [field]: error }));
  const markTouched = (field: FieldKey) =>
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));

  // Sincronizar borrador automáticamente
  useEffect(() => {
    localStorage.setItem(
      'asistente_step2_data',
      JSON.stringify({
        contactName,
        relationship,
        phone,
        email,
        isPrimary,
      })
    );
  }, [contactName, relationship, phone, email, isPrimary]);

  // ---------------------------------------------------------------
  // Reglas de cada campo (devuelven el mensaje de error o null)
  // ---------------------------------------------------------------
  /** Valor actual de cada campo. */
  const currentValue = (field: FieldKey): string =>
    ({ contactName, relationship, phone, email })[field];

  /**
   * Error de un campo para un valor dado. Por defecto usa el valor actual; mientras se
   * escribe se pasa el valor NUEVO (el estado todavía no se actualizó en ese momento).
   */
  const getFieldError = (field: FieldKey, value: string = currentValue(field)): string | null => {
    const user = readUserFromStep1();
    switch (field) {
      case 'contactName':
        return validateName(value, 'contacto').error;
      case 'relationship':
        return validateRelationship(value).error;
      case 'phone': {
        if (!value) return PHONE_EMPTY_ERROR;
        const error = validatePhone(value).error;
        if (error) return error;
        if (user.telefono && value === user.telefono) return PHONE_SAME_AS_USER_ERROR;
        return null;
      }
      case 'email':
        return getEmailError(value, user.email);
    }
  };

  /** Regla del correo del contacto, para cualquier valor (lo escrito o el sugerido). */
  function getEmailError(value: string, userEmail: string): string | null {
    if (!normalizeEmail(value)) return EMAIL_EMPTY_ERROR;
    const error = validateEmail(value).error;
    if (error) return error;
    if (userEmail && normalizeEmail(value) === userEmail) return EMAIL_SAME_AS_USER_ERROR;
    return null;
  }

  /** Sugerencias "¿Quisiste decir…?" del correo y del parentesco según lo escrito. */
  const updateSuggestion = (field: FieldKey, value: string = currentValue(field)) => {
    if (field === 'email') setEmailSuggestion(validateEmail(value).suggestion);
    if (field === 'relationship') setRelationshipSuggestions(validateRelationship(value).suggestions);
  };

  /** Chip de parentesco: corrige el campo con un toque. */
  const applyRelationshipSuggestion = (value: string) => {
    setRelationship(value);
    setRelationshipSuggestions([]);
    setFieldError('relationship', null);
    showToast(SUCCESS_MESSAGES.relationship, 'success');
    refs.relationship.current?.focus();
  };

  /**
   * Al escribir: marca el campo y, SOLO si ya muestra un error, lo vuelve a validar con el
   * valor nuevo para que el error desaparezca apenas sea válido. Sin toast mientras escribe.
   */
  const handleFieldChange = (field: FieldKey, value: string) => {
    if (value) markTouched(field);
    if (!errors[field]) return;
    setFieldError(field, getFieldError(field, value));
    updateSuggestion(field, value);
  };

  /** Chip del correo sugerido: corrige el campo y lo vuelve a validar (p. ej. que no sea el tuyo). */
  const applyEmailSuggestion = (value: string) => {
    setEmail(value);
    setEmailSuggestion(null);
    const error = getEmailError(value, readUserFromStep1().email);
    setFieldError('email', error);
    showToast(error ?? SUCCESS_MESSAGES.email, error ? 'error' : 'success');
    refs.email.current?.focus();
  };

  /**
   * Validación al perder el foco: sin error si el campo está vacío y nunca se escribió.
   * Toast 'success' si está bien y 'error' si está mal. Nunca se lee el correo escrito.
   */
  const validateOnBlur = (field: FieldKey, isEmpty: boolean) => {
    if (isEmpty && !touched[field]) return;
    const error = getFieldError(field);
    setFieldError(field, error);
    updateSuggestion(field);
    showToast(error ?? SUCCESS_MESSAGES[field], error ? 'error' : 'success');
  };

  /**
   * Valida campo por campo en el orden de la pantalla. Si alguno falla, muestra su error,
   * pone el foco en él y devuelve false.
   */
  const validateAllFields = (): boolean => {
    for (const field of FIELD_ORDER) {
      const error = getFieldError(field);
      if (error) {
        setFieldError(field, error);
        updateSuggestion(field);
        showToast(error, 'error');
        refs[field].current?.focus();
        return false;
      }
      setFieldError(field, null);
    }
    return true;
  };

  /** Datos del contacto ya limpios para guardar. */
  const buildContact = () => ({
    name: normalizeName(contactName),
    // Siempre la forma oficial de la lista ("mi mamá" → "Madre")
    relationship: validateRelationship(relationship).value ?? normalizeName(relationship),
    phone,
    email: normalizeEmail(email),
    notifyBy: 'email' as const,
    isPrimary,
  });

  // Manejador táctil para micrófonos inactivos con vibración háptica
  const handleMicClick = (fieldName: string) => {
    globalVoiceEngine.triggerHapticVibration(70);
    console.log(`[Micrófono] Campo ${fieldName} pulsado (en espera de activación).`);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAllFields()) return;

    addContact(buildContact());

    // Finalizar registro e iniciar sesión con datos del paso 1
    const pending = localStorage.getItem('asistente_pending_reg');
    if (pending) {
      try {
        const parsed = JSON.parse(pending);
        login(parsed.email, parsed.nombres);
      } catch (_e) {
        login(normalizeEmail(email), normalizeName(contactName));
      }
    } else {
      login(normalizeEmail(email), normalizeName(contactName));
    }

    // Limpiar borradores al completar el registro con éxito
    localStorage.removeItem('asistente_step1_data');
    localStorage.removeItem('asistente_step2_data');
    localStorage.removeItem('asistente_pending_reg');

    showToast('Cuenta creada exitosamente', 'success');
    navigate('/inicio');
  };

  const handleAddAnother = () => {
    if (!validateAllFields()) return;

    addContact(buildContact());

    setContactName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setIsPrimary(false);
    setErrors({});
    setTouched({});
    setEmailSuggestion(null);
    setRelationshipSuggestions([]);
    localStorage.removeItem('asistente_step2_data');
    showToast('Contacto guardado. Ingresa los datos del nuevo contacto.', 'info');
  };

  // Atributos de accesibilidad comunes para un campo con posible error
  const a11y = (field: FieldKey) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
  });

  const fieldError = (field: FieldKey) =>
    errors[field] ? (
      <p id={`${field}-error`} role="alert" className={errorText}>
        {errors[field]}
      </p>
    ) : null;

  const border = (field: FieldKey) => (errors[field] ? borderError : borderOk);

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 max-w-md mx-auto flex flex-col justify-between">
      <div>
        {/* Top Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(
                'asistente_step2_data',
                JSON.stringify({
                  contactName,
                  relationship,
                  phone,
                  email,
                  isPrimary,
                })
              );
              navigate('/registro');
            }}
            aria-label="Regresar a datos personales"
            className="w-12 h-12 rounded-full bg-[#EAE7DC] flex items-center justify-center text-[#1C2B38] hover:bg-[#DDD8CB] active:scale-95 transition-all cursor-pointer touch-target"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-xl font-black text-[#1C2B38]">
            Contacto de emergencia
          </h1>

          <button
            type="button"
            onClick={() => globalVoiceEngine.triggerHapticVibration(50)}
            aria-label="Información de accesibilidad"
            className="w-12 h-12 rounded-full bg-[#E3EFFB] flex items-center justify-center text-[#2B5784] hover:bg-[#D4E6F8] active:scale-95 transition-all cursor-pointer touch-target"
          >
            <Volume2 className="w-6 h-6" />
          </button>
        </div>

        {/* Progress Bar & Step Label */}
        <div className="mb-5">
          <div className="flex gap-2 w-full mb-3">
            <div className="h-1.5 flex-1 bg-[#2B5784] rounded-full" />
            <div className="h-1.5 flex-1 bg-[#2B5784] rounded-full" />
          </div>
          <p className="text-sm text-[#1C2B38]">
            <span className="font-black">Paso 2 de 2:</span>{' '}
            <span className="text-[#586B7B] font-medium">a quién avisamos si necesitas ayuda</span>
          </p>
        </div>

        {/* Form Grid */}
        <form onSubmit={handleCreateAccount} className="space-y-4" noValidate>
          {/* Nombre del contacto */}
          <div>
            <label
              htmlFor="contactName"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              Nombre del contacto
            </label>
            <div className="relative">
              <input
                ref={refs.contactName}
                id="contactName"
                type="text"
                value={contactName}
                onChange={(e) => {
                  setContactName(e.target.value);
                  handleFieldChange('contactName', e.target.value);
                }}
                onFocus={() => triggerFieldFeedback('Nombre del contacto')}
                onBlur={() => {
                  setContactName(normalizeName(contactName));
                  validateOnBlur('contactName', !contactName);
                }}
                placeholder="Ej. Rosa Bermeo"
                {...a11y('contactName')}
                className={`${inputBase} ${border('contactName')}`}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => handleMicClick('Nombre del contacto')}
                aria-label="Micrófono de nombre de contacto"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-[#E8F0F8] flex items-center justify-center text-[#2B5784] active:scale-95 transition-all cursor-pointer touch-target"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {fieldError('contactName')}
          </div>

          {/* Parentesco */}
          <div>
            <label
              htmlFor="relationship"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              Parentesco
            </label>
            <div className="relative">
              <input
                ref={refs.relationship}
                id="relationship"
                type="text"
                value={relationship}
                onChange={(e) => {
                  setRelationship(e.target.value);
                  handleFieldChange('relationship', e.target.value);
                }}
                onFocus={() => triggerFieldFeedback('Parentesco')}
                onBlur={() => {
                  // Si es válido, se muestra la forma oficial ("mi mamá" → "Madre")
                  const official = validateRelationship(relationship).value;
                  if (official) setRelationship(official);
                  validateOnBlur('relationship', !relationship);
                }}
                placeholder="Ej. Madre, hijo, tía, amigo"
                {...a11y('relationship')}
                className={`${inputBase} ${border('relationship')}`}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => handleMicClick('Parentesco')}
                aria-label="Micrófono de parentesco"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-[#E8F0F8] flex items-center justify-center text-[#2B5784] active:scale-95 transition-all cursor-pointer touch-target"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {errors.relationship && relationshipSuggestions.length > 0 ? (
              <>
                <p id="relationship-error" role="alert" className={errorText}>
                  {/* En pantalla: "Revisa el parentesco". El lector oye "¿Quisiste decir …?" */}
                  <span aria-hidden="true">Revisa el parentesco</span>
                  <span className="sr-only">{errors.relationship}</span>
                </p>
                <SuggestionChips
                  id="relationship-suggestions"
                  options={relationshipSuggestions}
                  onSelect={applyRelationshipSuggestion}
                  getAriaLabel={(option) => `Usar ${option} como parentesco`}
                />
              </>
            ) : (
              fieldError('relationship')
            )}
          </div>

          {/* WhatsApp / Teléfono */}
          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              WhatsApp / teléfono
            </label>
            <div className="relative">
              <input
                ref={refs.phone}
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  const clean = sanitizePhone(e.target.value);
                  setPhone(clean);
                  handleFieldChange('phone', clean);
                }}
                onFocus={() => triggerFieldFeedback('Teléfono')}
                onBlur={() => validateOnBlur('phone', !phone)}
                placeholder="0991234567"
                {...a11y('phone')}
                className={`${inputBase} ${border('phone')}`}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={PHONE_MAX_DIGITS}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => handleMicClick('Teléfono')}
                aria-label="Micrófono de teléfono"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-[#E8F0F8] flex items-center justify-center text-[#2B5784] active:scale-95 transition-all cursor-pointer touch-target"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {fieldError('phone')}
          </div>

          {/* Correo del contacto */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              Correo del contacto
            </label>
            <div className="relative">
              <input
                ref={refs.email}
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  handleFieldChange('email', e.target.value);
                }}
                onFocus={() => triggerFieldFeedback('Correo')}
                onBlur={() => validateOnBlur('email', !email)}
                placeholder="contacto@gmail.com"
                {...a11y('email')}
                className={`${inputBase} ${border('email')}`}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => handleMicClick('Correo')}
                aria-label="Micrófono de correo"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-[#E8F0F8] flex items-center justify-center text-[#2B5784] active:scale-95 transition-all cursor-pointer touch-target"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {errors.email && (
              <p id="email-error" role="alert" className={errorText}>
                {emailSuggestion ? (
                  <>
                    {/* Visible: solo el mensaje corto (el correo sugerido ya está en la tarjeta).
                        El lector oye el error completo, nunca el correo */}
                    <span aria-hidden="true">{EMAIL_DOMAIN_TYPO_VISIBLE_TEXT}</span>
                    <span className="sr-only">{errors.email}</span>
                  </>
                ) : (
                  errors.email
                )}
              </p>
            )}
            {errors.email && emailSuggestion && (
              <SuggestionChips
                id="email-suggestions"
                options={[emailSuggestion]}
                onSelect={applyEmailSuggestion}
                // El correo se ve en el chip, pero nunca se lee en voz alta
                getAriaLabel={() => 'Usar el correo sugerido'}
              />
            )}
          </div>

          {/* Cuadro informativo de estado en producción de vías de alertas */}
          <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-2xs space-y-3">
            <p className="text-xs font-bold text-[#1C2B38]">Estado de las vías de alerta:</p>

            {/* Correo (Disponible) */}
            <div className="flex items-center justify-between p-3.5 bg-[#DCFCE7] border border-[#16A34A] rounded-xl">
              <div className="flex items-center gap-3">
                <Mail className="w-6 h-6 text-[#16A34A] shrink-0" />
                <span className="text-sm font-bold text-[#1C2B38]">Correo electrónico</span>
              </div>
              <span className="text-xs font-bold text-[#16A34A] bg-white px-3 py-1 rounded-full border border-[#16A34A] shadow-2xs">
                Disponible
              </span>
            </div>

            {/* WhatsApp (No disponible) */}
            <div className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-300 rounded-xl opacity-75">
              <div className="flex items-center gap-3">
                <svg
                  className="w-6 h-6 text-[#25D366] shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19.01L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67ZM8.83 7.35C8.65 7.35 8.35 7.42 8.1 7.69C7.86 7.96 7.17 8.6 7.17 9.91C7.17 11.23 8.13 12.5 8.27 12.69C8.41 12.87 10.15 15.56 12.82 16.71C13.45 16.99 13.95 17.15 14.34 17.27C14.97 17.47 15.54 17.45 15.99 17.38C16.5 17.3 17.56 16.74 17.78 16.12C18.01 15.5 18.01 14.97 17.94 14.86C17.87 14.75 17.68 14.68 17.4 14.54C17.12 14.4 15.75 13.73 15.49 13.64C15.24 13.55 15.05 13.5 14.87 13.78C14.68 14.06 14.15 14.68 13.99 14.86C13.82 15.05 13.66 15.07 13.38 14.93C13.1 14.79 12.2 14.5 11.14 13.55C10.31 12.81 9.75 11.89 9.61 11.66C9.47 11.43 9.6 11.3 9.74 11.16C9.87 11.03 10.03 10.82 10.17 10.66C10.31 10.49 10.35 10.37 10.44 10.19C10.53 10.01 10.49 9.85 10.42 9.71C10.35 9.57 9.8 8.21 9.57 7.66C9.34 7.13 9.11 7.2 8.94 7.2L8.83 7.35Z"/>
                </svg>
                <span className="text-sm font-semibold text-gray-700">WhatsApp</span>
              </div>
              <span className="text-xs font-semibold text-gray-600 bg-gray-200 px-3 py-1 rounded-full">
                No disponible
              </span>
            </div>

            {/* SMS (No disponible) */}
            <div className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-300 rounded-xl opacity-75">
              <div className="flex items-center gap-3">
                <MessageSquare className="w-6 h-6 text-gray-500 shrink-0" />
                <span className="text-sm font-semibold text-gray-700">SMS</span>
              </div>
              <span className="text-xs font-semibold text-gray-600 bg-gray-200 px-3 py-1 rounded-full">
                No disponible
              </span>
            </div>
          </div>

          {/* Contacto principal Switch */}
          <div className="flex items-center justify-between py-1">
            <span className="text-base font-bold text-[#1C2B38]">
              Contacto principal
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isPrimary}
              onClick={() => {
                globalVoiceEngine.triggerHapticVibration(50);
                setIsPrimary(!isPrimary);
              }}
              className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out cursor-pointer ${
                isPrimary ? 'bg-[#2B5784]' : 'bg-[#D8D2C2]'
              }`}
            >
              <div
                className={`bg-white w-6 h-6 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                  isPrimary ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Agregar otro contacto */}
          <button
            type="button"
            onClick={handleAddAnother}
            className="w-full bg-white hover:bg-slate-50 border-2 border-[#A8BCCF] rounded-2xl py-3.5 text-base font-bold text-[#1C2B38] flex items-center justify-center gap-2 cursor-pointer touch-target transition-all active:scale-[0.98]"
          >
            <Plus className="w-5 h-5 text-[#1C2B38]" />
            Agregar otro contacto
          </button>

          {/* Crear cuenta Button */}
          <button
            type="submit"
            className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-lg rounded-2xl py-4 shadow-md touch-target active:scale-[0.98] transition-all cursor-pointer mt-4"
          >
            Crear cuenta
          </button>
        </form>
      </div>
    </div>
  );
};
