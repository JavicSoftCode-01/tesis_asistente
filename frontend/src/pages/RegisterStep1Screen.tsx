import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ChevronLeft, Volume2, Mic } from 'lucide-react';
import {
  validatePassword,
  getMissingRequirementsText,
} from '../core/utils/passwordValidator';
import { sanitizePhone, validatePhone, PHONE_MAX_DIGITS } from '../../utils/phoneValidator';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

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
  const [fechaNacimiento, setFechaNacimiento] = useState(savedStep1?.fechaNacimiento || '');
  const [telefono, setTelefono] = useState(savedStep1?.telefono || '');
  const [email, setEmail] = useState(savedStep1?.email || '');
  const [password, setPassword] = useState(savedStep1?.password || '');
  const [confirmPassword, setConfirmPassword] = useState(savedStep1?.confirmPassword || '');

  // Sincronizar borrador automáticamente para que nunca se pierda al retroceder
  useEffect(() => {
    localStorage.setItem(
      'asistente_step1_data',
      JSON.stringify({
        nombres,
        apellidos,
        fechaNacimiento,
        telefono,
        email,
        password,
        confirmPassword,
      })
    );
  }, [nombres, apellidos, fechaNacimiento, telefono, email, password, confirmPassword]);

  const passwordVal = validatePassword(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // Manejador táctil para micrófonos inactivos con vibración háptica
  const handleMicClick = (fieldName: string) => {
    globalVoiceEngine.triggerHapticVibration(70);
    console.log(`[Micrófono] Campo ${fieldName} pulsado (en espera de activación).`);
  };

  // Validación hablada al terminar de escribir la contraseña
  const handlePasswordBlur = () => {
    if (!password) return;
    const missing = getMissingRequirementsText(password);
    if (missing.length === 0) {
      showToast('Contraseña válida', 'success');
    } else {
      const msg = `Contraseña inválida, le falta: ${missing.join(', ')}.`;
      showToast(msg, 'error');
    }
  };

  // Validación hablada al salir del campo teléfono (reutiliza el toast con voz)
  const handlePhoneBlur = () => {
    if (!telefono) return;
    const phoneVal = validatePhone(telefono);
    if (phoneVal.isValid) {
      showToast('Teléfono válido', 'success');
    } else {
      showToast(phoneVal.error ?? 'Teléfono inválido.', 'error');
    }
  };

  // Validación hablada al terminar de escribir la confirmación de contraseña
  const handleConfirmPasswordBlur = () => {
    if (!confirmPassword) return;
    if (confirmPassword === password) {
      showToast('Contraseña correcta', 'success');
    } else {
      showToast('La confirmación de contraseña no es igual a la contraseña', 'error');
    }
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombres || !apellidos || !fechaNacimiento || !telefono || !email) {
      showToast('Por favor completa todos tus datos personales.', 'warning');
      return;
    }
    const phoneVal = validatePhone(telefono);
    if (!phoneVal.isValid) {
      showToast(phoneVal.error ?? 'Teléfono inválido.', 'error');
      return;
    }
    if (!passwordVal.isValid) {
      const missing = getMissingRequirementsText(password);
      const detail = missing.length > 0 ? ` Le falta: ${missing.join(', ')}.` : '';
      showToast(
        `La contraseña debe cumplir con los requisitos mínimos de seguridad.${detail}`,
        'error'
      );
      return;
    }
    if (!passwordsMatch) {
      showToast('La confirmación de contraseña no es igual a la contraseña.', 'error');
      return;
    }

    // Guardar datos temporales para el paso 2 y persistencia al volver
    localStorage.setItem(
      'asistente_step1_data',
      JSON.stringify({
        nombres,
        apellidos,
        fechaNacimiento,
        telefono,
        email,
        password,
        confirmPassword,
      })
    );
    localStorage.setItem(
      'asistente_pending_reg',
      JSON.stringify({ nombres, apellidos, fechaNacimiento, telefono, email })
    );
    navigate('/registro-contacto');
  };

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
            <div>
              <label htmlFor="nombres" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Nombres
              </label>
              <div className="relative flex items-center">
                <input
                  id="nombres"
                  type="text"
                  value={nombres}
                  onChange={(e) => setNombres(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Nombres')}
                  placeholder="Melanie"
                  className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl pl-3.5 pr-12 py-3 text-sm text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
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
            </div>

            <div>
              <label htmlFor="apellidos" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Apellidos
              </label>
              <div className="relative flex items-center">
                <input
                  id="apellidos"
                  type="text"
                  value={apellidos}
                  onChange={(e) => setApellidos(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Apellidos')}
                  placeholder="Bermeo"
                  className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl pl-3.5 pr-12 py-3 text-sm text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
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
            </div>
          </div>

          {/* Row 2: Fecha de nacimiento */}
          <div>
            <label htmlFor="fechaNacimiento" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Fecha de nacimiento
            </label>
            <div className="relative flex items-center">
              <input
                id="fechaNacimiento"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                onFocus={() => triggerFieldFeedback('Fecha de nacimiento')}
                placeholder="dd / mm / aaaa"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl pl-4 pr-13 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
              />
              <button
                type="button"
                onClick={() => handleMicClick('Fecha de nacimiento')}
                aria-label="Micrófono para dictar fecha de nacimiento"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-90 transition-all cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Row 3: Teléfono */}
          <div>
            <label htmlFor="telefono" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Teléfono
            </label>
            <div className="relative flex items-center">
              <input
                id="telefono"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(sanitizePhone(e.target.value))}
                onFocus={() => triggerFieldFeedback('Teléfono')}
                onBlur={handlePhoneBlur}
                placeholder="0991234567"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl pl-4 pr-13 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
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
          </div>

          {/* Row 4: Correo electrónico (Sin micrófono) */}
          <div>
            <label htmlFor="email" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              placeholder="ejemplo@gmail .com"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl px-4 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
              autoComplete="email"
            />
          </div>

          {/* Row 5: Contraseña y Confirmar (Sin micrófono) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="password" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => triggerFieldFeedback('Contraseña')}
                onBlur={handlePasswordBlur}
                placeholder="••••••••"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl px-3.5 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
                autoComplete="new-password"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-bold text-[#1C2B38] mb-1.5">
                Confirmar
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onFocus={() => triggerFieldFeedback('Confirmar contraseña')}
                onBlur={handleConfirmPasswordBlur}
                placeholder="••••••••"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl px-3.5 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none shadow-2xs touch-target"
                autoComplete="new-password"
              />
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
