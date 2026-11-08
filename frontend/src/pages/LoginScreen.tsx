import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Loader2 } from 'lucide-react';
import { validatePassword } from '../core/utils/passwordValidator';
import { useApp } from '../context/AppContext';
import { NativeGoogleAuth, GOOGLE_CLIENT_ID } from '../core/auth/GoogleAuth';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { login, triggerFieldFeedback } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const passwordValidation = validatePassword(password);
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    if (isEmailValid && password.length >= 8) {
      login(email);
      navigate('/inicio');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-8 flex flex-col justify-between max-w-md mx-auto">
      <div>
        {/* App Title Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black tracking-wider text-[#2B5784] uppercase">
            ASISTENTE
          </h1>
          <p className="text-sm font-medium text-[#586B7B] mt-1">
            de navegación para personas con discapacidad visual
          </p>
          <p className="text-base font-semibold text-[#1C2B38] mt-3">
            Muévete con más autonomía y seguridad.
          </p>
        </div>

        {/* Security Warning Box */}
        <div className="bg-[#E7EFF6] border border-[#2B5784] rounded-2xl p-4 mb-6 flex items-start gap-3 shadow-xs">
          <Lock className="w-6 h-6 text-[#2B5784] shrink-0 mt-0.5" />
          <p className="text-xs text-[#1C2B38] font-medium leading-relaxed">
            Por tu seguridad, el correo y la contraseña no se leen en voz alta.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-5" noValidate>
          {/* Correo electrónico */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              placeholder="ejemplo@gmail.com"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
              autoComplete="email"
            />
            {submitted && !isEmailValid && (
              <p className="text-xs text-[#D94834] font-semibold mt-1">
                Por favor ingresa un correo válido.
              </p>
            )}
          </div>

          {/* Contraseña */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-bold text-[#1C2B38] mb-1.5"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => triggerFieldFeedback('Contraseña')}
                placeholder="Introduce tu contraseña"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 pr-12 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-[#586B7B] hover:text-[#2B5784]"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Diagnostic Validation Checklist */}
            {password.length > 0 && (
              <div className="mt-3 p-3 bg-white border border-[#D8D2C2] rounded-xl space-y-1.5 text-xs">
                <p className="font-bold text-[#2B5784] mb-1">Validación diagnóstica:</p>
                <div className="flex items-center gap-2">
                  <span className={passwordValidation.checks.minLength ? 'text-green-600 font-bold' : 'text-gray-400'}>
                    {passwordValidation.checks.minLength ? '✓' : '○'} Mínimo 8 caracteres
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={passwordValidation.checks.hasUpper && passwordValidation.checks.hasLower ? 'text-green-600 font-bold' : 'text-gray-400'}>
                    {passwordValidation.checks.hasUpper && passwordValidation.checks.hasLower ? '✓' : '○'} Mayúsculas y minúsculas
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={passwordValidation.checks.hasNumber ? 'text-green-600 font-bold' : 'text-gray-400'}>
                    {passwordValidation.checks.hasNumber ? '✓' : '○'} Al menos un número
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={passwordValidation.checks.hasSpecial ? 'text-green-600 font-bold' : 'text-gray-400'}>
                    {passwordValidation.checks.hasSpecial ? '✓' : '○'} Símbolo especial (!@#$...)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Iniciar sesión Button */}
          <button
            type="submit"
            className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-lg rounded-2xl py-4 shadow-md touch-target active:scale-[0.98] transition-all cursor-pointer"
          >
            Iniciar sesión
          </button>
        </form>

        {/* Separator / Google Button */}
        <div className="mt-6 text-center">
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#D8D2C2]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#F6F4EC] px-3 text-[#7E8E9E] font-bold">O continúa con</span>
            </div>
          </div>

          <button
            type="button"
            disabled={googleLoading}
            onClick={async () => {
              setGoogleLoading(true);
              setGoogleError(null);
              try {
                await globalVoiceEngine.speak('Abriendo selector de cuentas de Google');
                const res = await NativeGoogleAuth.signIn({ serverClientId: GOOGLE_CLIENT_ID });
                if (res && res.email) {
                  const displayName = res.name || res.email.split('@')[0];
                  login(res.email, displayName);
                  await globalVoiceEngine.speak(`Bienvenido, ${displayName}`);
                  navigate('/inicio');
                } else {
                  throw new Error('No se recibió correo de la cuenta Google');
                }
              } catch (err: any) {
                console.warn('Google Sign-In fallback:', err);
                const msg = err.message || String(err);
                setGoogleError(msg);
                
                // Fallback interactivo accesible para no bloquear al usuario
                const ingresarManual = window.confirm(
                  `Google Sign-In en Android requiere credenciales registradas.\n\n¿Deseas vincular tu correo de Google directamente ahora?`
                );
                if (ingresarManual) {
                  const correo = window.prompt('Introduce tu correo de Google (@gmail.com):');
                  if (correo && correo.includes('@')) {
                    const nombre = window.prompt('Introduce tu nombre:') || correo.split('@')[0];
                    login(correo, nombre);
                    await globalVoiceEngine.speak(`Bienvenido, ${nombre}`);
                    navigate('/inicio');
                  }
                }
              } finally {
                setGoogleLoading(false);
              }
            }}
            className="w-full bg-white hover:bg-gray-50 border-2 border-[#D8D2C2] text-[#1C2B38] font-bold text-base rounded-2xl py-3.5 shadow-xs flex items-center justify-center gap-3 touch-target cursor-pointer disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#2B5784]" />
            ) : (
              <span className="text-xl font-black text-red-500">G</span>
            )}
            {googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}
          </button>

          {googleError && (
            <p className="text-xs text-[#D94834] font-medium mt-2 px-1 text-center">
              {googleError}
            </p>
          )}
        </div>
      </div>

      {/* Link to Register */}
      <div className="text-center py-4">
        <Link
          to="/registro"
          className="text-[#2B5784] font-bold text-base hover:underline touch-target"
        >
          ¿No tienes cuenta? Regístrate
        </Link>
      </div>
    </div>
  );
};
