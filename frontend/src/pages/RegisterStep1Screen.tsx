import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ChevronLeft, Volume2, Mic } from 'lucide-react';
import { validatePassword, getPasswordError } from '../core/utils/passwordValidator';
import { sanitizePhone, validatePhone, PHONE_MAX_DIGITS } from '../../utils/phoneValidator';
import { validateName, normalizeName } from '../../utils/nameValidator';
import {
  validateEmail,
  normalizeEmail,
  EMAIL_DOMAIN_TYPO_VISIBLE_TEXT,
} from '../../utils/emailValidator';
import {
  MONTH_NAMES,
  daysInMonth,
  formatBirthDate,
  getBirthYearOptions,
  parseBirthDate,
  validateBirthDate,
} from '../../utils/birthDateValidator';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

type FieldKey =
  | 'nombres'
  | 'apellidos'
  | 'fecha'
  | 'telefono'
  | 'email'
  | 'password'
  | 'confirmPassword';

const CONFIRM_EMPTY_ERROR = 'Confirma tu contraseña';
const CONFIRM_MISMATCH_ERROR = 'Las contraseñas no coinciden';

// Estilos compartidos (mismos colores y forma que antes)
const inputBase =
  'w-full bg-white border-2 rounded-2xl text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs';
const borderOk = 'border-[#D8D2C2] focus:border-[#2B5784]';
const borderError = 'border-[#D94834] focus:border-[#D94834]';
const errorText = 'text-xs text-[#D94834] font-semibold mt-1';
const capsText = 'text-xs text-[#92400E] font-semibold mt-1';

export const RegisterStep1Screen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const savedStep1 = (() => {
    try {
      const raw =
        localStorage.getItem('asistente_step1_data') ||
        localStorage.getItem('asistente_pending_reg');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [nombres, setNombres] = useState(savedStep1?.nombres || '');
  const [apellidos, setApellidos] = useState(savedStep1?.apellidos || '');
  const [telefono, setTelefono] = useState(savedStep1?.telefono || '');
  const [email, setEmail] = useState(savedStep1?.email || '');
  // Por seguridad la contraseña NO se guarda en el borrador: siempre empieza vacía
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Fecha de nacimiento: tres listas (día, mes, año); se guarda como "aaaa-mm-dd"
  const initialDate = parseBirthDate(savedStep1?.fechaNacimiento);
  const [birthDay, setBirthDay] = useState<number | null>(initialDate.day);
  const [birthMonth, setBirthMonth] = useState<number | null>(initialDate.month);
  const [birthYear, setBirthYear] = useState<number | null>(initialDate.year);
  const fechaNacimiento = formatBirthDate({ day: birthDay, month: birthMonth, year: birthYear });
  const yearOptions = getBirthYearOptions();
  const maxDay = daysInMonth(birthMonth, birthYear);

  // Si cambia el mes o el año, el día no puede pasar de los días reales del mes
  useEffect(() => {
    if (birthDay && birthDay > maxDay) setBirthDay(maxDay);
  }, [birthDay, maxDay]);

  // Errores bajo cada campo y campos en los que ya se escribió/eligió algo
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string | null>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [capsLockField, setCapsLockField] = useState<'password' | 'confirmPassword' | null>(null);

  const setFieldError = (field: FieldKey, error: string | null) =>
    setErrors((prev) => ({ ...prev, [field]: error }));
  const markTouched = (field: FieldKey) =>
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));

  const nombresRef = useRef<HTMLInputElement>(null);
  const apellidosRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLSelectElement>(null);
  const monthRef = useRef<HTMLSelectElement>(null);
  const yearRef = useRef<HTMLSelectElement>(null);
  const telefonoRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  // Sincronizar borrador automáticamente para que nunca se pierda al retroceder
  // (sin contraseña: nunca se guarda en localStorage)
  useEffect(() => {
    localStorage.setItem(
      'asistente_step1_data',
      JSON.stringify({
        nombres,
        apellidos,
        fechaNacimiento,
        telefono,
        email,
      })
    );
  }, [nombres, apellidos, fechaNacimiento, telefono, email]);

  const passwordVal = validatePassword(password);

  // ---------------------------------------------------------------
  // Reglas de cada campo (devuelven el mensaje de error o null)
  // ---------------------------------------------------------------
  const getConfirmError = (): string | null => {
    if (!confirmPassword) return CONFIRM_EMPTY_ERROR;
    if (confirmPassword !== password) return CONFIRM_MISMATCH_ERROR;
    return null;
  };

  const getFieldError = (field: FieldKey): string | null => {
    switch (field) {
      case 'nombres':
        return validateName(nombres, 'nombres').error;
      case 'apellidos':
        return validateName(apellidos, 'apellidos').error;
      case 'fecha':
        return validateBirthDate({ day: birthDay, month: birthMonth, year: birthYear }).error;
      case 'telefono':
        return validatePhone(telefono).error;
      case 'email':
        return validateEmail(email).error;
      case 'password':
        return getPasswordError(password);
      case 'confirmPassword':
        return getConfirmError();
    }
  };

  const SUCCESS_MESSAGES: Record<FieldKey, string> = {
    nombres: 'Nombres válidos',
    apellidos: 'Apellidos válidos',
    fecha: 'Fecha de nacimiento válida',
    telefono: 'Teléfono válido',
    email: 'Correo válido',
    password: 'Contraseña válida',
    confirmPassword: 'Contraseña correcta',
  };

  /**
   * Validación al perder el foco: sin error si el campo está vacío y nunca se escribió.
   * Toast 'success' si está bien y 'error' si está mal. Nunca se lee el correo ni la contraseña.
   */
  const validateOnBlur = (field: FieldKey, isEmpty: boolean) => {
    if (isEmpty && !touched[field]) return;
    const error = getFieldError(field);
    setFieldError(field, error);
    if (field === 'email') setEmailSuggestion(validateEmail(email).suggestion);
    showToast(error ?? SUCCESS_MESSAGES[field], error ? 'error' : 'success');
  };

  // Manejador táctil para micrófonos inactivos con vibración háptica
  const handleMicClick = (fieldName: string) => {
    globalVoiceEngine.triggerHapticVibration(70);
    console.log(`[Micrófono] Campo ${fieldName} pulsado (en espera de activación).`);
  };

  // Bloq Mayús en los campos de contraseña
  const handleCapsLock =
    (field: 'password' | 'confirmPassword') => (e: React.KeyboardEvent<HTMLInputElement>) => {
      setCapsLockField(e.getModifierState('CapsLock') ? field : null);
    };

  // Valida la fecha solo cuando el foco sale del grupo (no al pasar de día a mes)
  const handleDateGroupBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    validateOnBlur('fecha', !birthDay && !birthMonth && !birthYear);
  };

  const FIELD_ORDER: FieldKey[] = [
    'nombres',
    'apellidos',
    'fecha',
    'telefono',
    'email',
    'password',
    'confirmPassword',
  ];

  const focusField = (field: FieldKey) => {
    const refs: Record<FieldKey, React.RefObject<HTMLInputElement | HTMLSelectElement | null>> = {
      nombres: nombresRef,
      apellidos: apellidosRef,
      fecha: !birthDay ? dayRef : !birthMonth ? monthRef : !birthYear ? yearRef : dayRef,
      telefono: telefonoRef,
      email: emailRef,
      password: passwordRef,
      confirmPassword: confirmRef,
    };
    refs[field].current?.focus();
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();

    // Campo por campo, en el orden de la pantalla; se detiene en el primero que falle
    for (const field of FIELD_ORDER) {
      const error = getFieldError(field);
      if (error) {
        setFieldError(field, error);
        if (field === 'email') setEmailSuggestion(validateEmail(email).suggestion);
        showToast(error, 'error');
        focusField(field);
        return;
      }
      setFieldError(field, null);
    }

    const cleanNombres = normalizeName(nombres);
    const cleanApellidos = normalizeName(apellidos);
    const cleanEmail = normalizeEmail(email);
    setNombres(cleanNombres);
    setApellidos(cleanApellidos);
    setEmail(cleanEmail);

    // Guardar datos temporales para el paso 2 y persistencia al volver
    localStorage.setItem(
      'asistente_step1_data',
      JSON.stringify({
        nombres: cleanNombres,
        apellidos: cleanApellidos,
        fechaNacimiento,
        telefono,
        email: cleanEmail,
      })
    );
    localStorage.setItem(
      'asistente_pending_reg',
      JSON.stringify({
        nombres: cleanNombres,
        apellidos: cleanApellidos,
        fechaNacimiento,
        telefono,
        email: cleanEmail,
      })
    );
    navigate('/registro-contacto');
  };

  // Atributos de accesibilidad comunes para un campo con posible error
  const a11y = (field: FieldKey, extraDescribedBy?: string | false) => {
    const ids = [errors[field] && `${field}-error`, extraDescribedBy].filter(Boolean).join(' ');
    return {
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': ids || undefined,
    };
  };

  const fieldError = (field: FieldKey) =>
    errors[field] ? (
      <p id={`${field}-error`} role="alert" className={errorText}>
        {errors[field]}
      </p>
    ) : null;

  const border = (field: FieldKey) => (errors[field] ? borderError : borderOk);

  const selectClass = (field: FieldKey) =>
    `${inputBase} ${border(field)} min-w-0 min-h-[52px] px-2 py-3 text-base cursor-pointer`;

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 max-w-md mx-auto flex flex-col justify-between">
      <div>
        {/* Top Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => navigate('/login')}
            aria-label="Regresar a pantalla de inicio de sesión"
            className="w-12 h-12 rounded-full bg-[#EAE7DC] flex items-center justify-center text-[#1C2B38] hover:bg-[#DDD8CB] active:scale-95 transition-all cursor-pointer touch-target"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-xl font-black text-[#1C2B38]">
            Registro de usuario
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
            <div className="h-1.5 flex-1 bg-[#D8D2C2] rounded-full" />
          </div>
          <p className="text-sm text-[#1C2B38]">
            <span className="font-black">Paso 1 de 2:</span>{' '}
            <span className="text-[#586B7B] font-medium">tus datos</span>
          </p>
        </div>

        {/* Form Grid */}
        <form onSubmit={handleNext} className="space-y-4" noValidate>
          {/* Row 1: Nombres y Apellidos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="nombres" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Nombres
              </label>
              <div className="relative flex items-center">
                <input
                  ref={nombresRef}
                  id="nombres"
                  type="text"
                  value={nombres}
                  onChange={(e) => {
                    setNombres(e.target.value);
                    if (e.target.value) markTouched('nombres');
                  }}
                  onFocus={() => triggerFieldFeedback('Nombres')}
                  onBlur={() => {
                    setNombres(normalizeName(nombres));
                    validateOnBlur('nombres', !nombres);
                  }}
                  placeholder="Melanie"
                  {...a11y('nombres')}
                  className={`${inputBase} ${border('nombres')} pl-3.5 pr-12 py-3 text-sm touch-target`}
                  autoComplete="given-name"
                />
                <button
                  type="button"
                  onClick={() => handleMicClick('Nombres')}
                  aria-label="Micrófono para dictar nombres"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-90 transition-all cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
              {fieldError('nombres')}
            </div>

            <div className="min-w-0">
              <label htmlFor="apellidos" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Apellidos
              </label>
              <div className="relative flex items-center">
                <input
                  ref={apellidosRef}
                  id="apellidos"
                  type="text"
                  value={apellidos}
                  onChange={(e) => {
                    setApellidos(e.target.value);
                    if (e.target.value) markTouched('apellidos');
                  }}
                  onFocus={() => triggerFieldFeedback('Apellidos')}
                  onBlur={() => {
                    setApellidos(normalizeName(apellidos));
                    validateOnBlur('apellidos', !apellidos);
                  }}
                  placeholder="Bermeo"
                  {...a11y('apellidos')}
                  className={`${inputBase} ${border('apellidos')} pl-3.5 pr-12 py-3 text-sm touch-target`}
                  autoComplete="family-name"
                />
                <button
                  type="button"
                  onClick={() => handleMicClick('Apellidos')}
                  aria-label="Micrófono para dictar apellidos"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-90 transition-all cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
              {fieldError('apellidos')}
            </div>
          </div>

          {/* Row 2: Fecha de nacimiento (día, mes y año) */}
          <div>
            <span id="fecha-label" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Fecha de nacimiento
            </span>
            <div
              role="group"
              aria-labelledby="fecha-label"
              onBlur={handleDateGroupBlur}
              className="flex items-center gap-1.5"
            >
              <select
                ref={dayRef}
                aria-label="Día de nacimiento"
                value={birthDay ?? ''}
                onChange={(e) => {
                  setBirthDay(e.target.value ? Number(e.target.value) : null);
                  markTouched('fecha');
                }}
                onFocus={() => triggerFieldFeedback('Fecha de nacimiento')}
                {...a11y('fecha')}
                className={`${selectClass('fecha')} flex-[0.8]`}
              >
                <option value="">Día</option>
                {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                ref={monthRef}
                aria-label="Mes de nacimiento"
                value={birthMonth ?? ''}
                onChange={(e) => {
                  setBirthMonth(e.target.value ? Number(e.target.value) : null);
                  markTouched('fecha');
                }}
                onFocus={() => triggerFieldFeedback('Fecha de nacimiento')}
                {...a11y('fecha')}
                className={`${selectClass('fecha')} flex-[1.4]`}
              >
                <option value="">Mes</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                ref={yearRef}
                aria-label="Año de nacimiento"
                value={birthYear ?? ''}
                onChange={(e) => {
                  setBirthYear(e.target.value ? Number(e.target.value) : null);
                  markTouched('fecha');
                }}
                onFocus={() => triggerFieldFeedback('Fecha de nacimiento')}
                {...a11y('fecha')}
                className={`${selectClass('fecha')} flex-1`}
              >
                <option value="">Año</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleMicClick('Fecha de nacimiento')}
                aria-label="Micrófono para dictar fecha de nacimiento"
                className="shrink-0 w-11 h-11 rounded-xl bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-90 transition-all cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {fieldError('fecha')}
          </div>

          {/* Row 3: Teléfono */}
          <div>
            <label htmlFor="telefono" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Teléfono
            </label>
            <div className="relative flex items-center">
              <input
                ref={telefonoRef}
                id="telefono"
                type="tel"
                value={telefono}
                onChange={(e) => {
                  setTelefono(sanitizePhone(e.target.value));
                  if (e.target.value) markTouched('telefono');
                }}
                onFocus={() => triggerFieldFeedback('Teléfono')}
                onBlur={() => validateOnBlur('telefono', !telefono)}
                placeholder="0991234567"
                {...a11y('telefono')}
                className={`${inputBase} ${border('telefono')} pl-4 pr-13 py-3.5 text-base touch-target`}
                autoComplete="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={PHONE_MAX_DIGITS}
              />
              <button
                type="button"
                onClick={() => handleMicClick('Teléfono')}
                aria-label="Micrófono para dictar teléfono"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-90 transition-all cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            {fieldError('telefono')}
          </div>

          {/* Row 4: Correo electrónico (Sin micrófono) */}
          <div>
            <label htmlFor="email" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Correo electrónico
            </label>
            <input
              ref={emailRef}
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (e.target.value) markTouched('email');
              }}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              onBlur={() => validateOnBlur('email', !email)}
              placeholder="ejemplo@gmail.com"
              {...a11y('email')}
              className={`${inputBase} ${border('email')} px-4 py-3.5 text-base touch-target`}
              autoComplete="email"
            />
            {errors.email && (
              <p id="email-error" role="alert" className={errorText}>
                {emailSuggestion ? (
                  <>
                    {/* Visible: mensaje corto + sugerencia. El lector oye solo el error, nunca el correo */}
                    <span aria-hidden="true">
                      {EMAIL_DOMAIN_TYPO_VISIBLE_TEXT} ¿Quisiste decir {emailSuggestion}?
                    </span>
                    <span className="sr-only">{errors.email}</span>
                  </>
                ) : (
                  errors.email
                )}
              </p>
            )}
          </div>

          {/* Row 5: Contraseña y Confirmar (Sin micrófono) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="password" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Contraseña
              </label>
              <input
                ref={passwordRef}
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (e.target.value) markTouched('password');
                }}
                onFocus={() => triggerFieldFeedback('Contraseña')}
                onBlur={() => {
                  setCapsLockField(null);
                  validateOnBlur('password', !password);
                }}
                onKeyDown={handleCapsLock('password')}
                onKeyUp={handleCapsLock('password')}
                placeholder="••••••••"
                {...a11y('password', capsLockField === 'password' && 'password-capslock')}
                className={`${inputBase} ${border('password')} px-3.5 py-3.5 text-base touch-target`}
                autoComplete="new-password"
              />
              {fieldError('password')}
              {capsLockField === 'password' && (
                <p id="password-capslock" role="status" className={capsText}>
                  Las mayúsculas están activadas
                </p>
              )}
            </div>

            <div className="min-w-0">
              <label htmlFor="confirmPassword" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Confirmar
              </label>
              <input
                ref={confirmRef}
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (e.target.value) markTouched('confirmPassword');
                }}
                onFocus={() => triggerFieldFeedback('Confirmar contraseña')}
                onBlur={() => {
                  setCapsLockField(null);
                  validateOnBlur('confirmPassword', !confirmPassword);
                }}
                onKeyDown={handleCapsLock('confirmPassword')}
                onKeyUp={handleCapsLock('confirmPassword')}
                placeholder="••••••••"
                {...a11y(
                  'confirmPassword',
                  capsLockField === 'confirmPassword' && 'confirmPassword-capslock'
                )}
                className={`${inputBase} ${border('confirmPassword')} px-3.5 py-3.5 text-base touch-target`}
                autoComplete="new-password"
              />
              {fieldError('confirmPassword')}
              {capsLockField === 'confirmPassword' && (
                <p id="confirmPassword-capslock" role="status" className={capsText}>
                  Las mayúsculas están activadas
                </p>
              )}
            </div>
          </div>

          {/* Requisitos visuales de contraseña */}
          {password.length > 0 && (
            <div className="p-3 bg-white border border-[#D8D2C2] rounded-2xl text-xs space-y-1.5 shadow-2xs">
              <p className="font-bold text-[#2B5784]">Requisitos de contraseña:</p>
              <p
                className={`font-semibold flex items-center gap-1.5 ${
                  passwordVal.checks.minLength ? 'text-green-600' : 'text-red-500'
                }`}
              >
                <span>{passwordVal.checks.minLength ? '✓' : '•'}</span> Mínimo 8 caracteres
              </p>
              <p
                className={`font-semibold flex items-center gap-1.5 ${
                  passwordVal.checks.hasUpper && passwordVal.checks.hasLower
                    ? 'text-green-600'
                    : 'text-red-500'
                }`}
              >
                <span>
                  {passwordVal.checks.hasUpper && passwordVal.checks.hasLower ? '✓' : '•'}
                </span>{' '}
                Letras mayúsculas y minúsculas
              </p>
              <p
                className={`font-semibold flex items-center gap-1.5 ${
                  passwordVal.checks.hasNumber ? 'text-green-600' : 'text-red-500'
                }`}
              >
                <span>{passwordVal.checks.hasNumber ? '✓' : '•'}</span> Al menos un número
              </p>
            </div>
          )}

          {/* Submit Button: Siguiente */}
          <div className="pt-2">
            <button
              type="submit"
              className="w-full bg-[#2B5784] hover:bg-[#204266] text-white font-bold text-lg rounded-2xl py-4 shadow-md transition-all active:scale-[0.98] cursor-pointer touch-target"
            >
              Siguiente
            </button>
          </div>
        </form>
      </div>

      {/* Footer */}
      <div className="text-center pt-4 pb-2">
        <p className="text-sm font-medium text-[#1C2B38]">
          ¿Ya tienes cuenta?{' '}
          <Link
            to="/login"
            className="text-[#2B5784] font-bold underline touch-target"
          >
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
};
