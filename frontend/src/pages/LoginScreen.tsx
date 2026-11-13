import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, MapPin, Volume2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { NativeGoogleAuth } from '../core/auth/GoogleAuth';

export const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { login, speakAnnouncement, triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    if (!isEmailValid) {
      showToast('Por favor ingresa un correo electrónico válido.', 'warning');
      return;
    }
    if (password.length < 8) {
      showToast('La contraseña debe tener al menos 8 caracteres.', 'warning');
      return;
    }

    login(email);
    navigate('/inicio');
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-8 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div className="flex items-center gap-3 mb-7">
          <div
            aria-hidden="true"
            className="w-16 h-16 shrink-0 rounded-3xl bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center"
          >
            <MapPin className="w-8 h-8" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-2xl leading-none font-black tracking-wide text-[#1C2B38]">
              ASISTENTE
            </h1>
            <p className="text-sm leading-5 font-medium text-[#586B7B] mt-1.5">
              de navegación para personas con discapacidad visual
            </p>
          </div>
        </div>

        <p className="text-3xl leading-tight font-extrabold tracking-tight text-[#1C2B38] mb-7">
          Muévete con más autonomía y seguridad.
        </p>

        <div className="mb-5">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl leading-tight font-extrabold text-[#1C2B38]">
              Iniciar sesión
            </h2>
            <button
              type="button"
              onClick={() =>
                speakAnnouncement(
                  'Iniciar sesión. Ingresa tu correo electrónico y contraseña para continuar.'
                )
              }
              aria-label="Escuchar instrucciones de inicio de sesión"
              className="w-12 h-12 shrink-0 rounded-full bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center hover:bg-[#D4E6F8] active:scale-95 transition-all cursor-pointer"
            >
              <Volume2 className="w-6 h-6" />
            </button>
          </div>
          <label
            htmlFor="email"
            className="block text-base leading-tight font-bold text-[#1C2B38] mt-0.5"
          >
            Correo electrónico
          </label>
        </div>

        <form onSubmit={handleLogin} className="space-y-4" noValidate>
          <div>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              placeholder="ejemplo@gmail.com"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl px-4 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none"
              autoComplete="email"
            />
            {submitted && !isEmailValid && (
              <p className="text-xs text-[#D94834] font-semibold mt-1">
                Por favor ingresa un correo válido.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-base font-bold text-[#1C2B38] mb-1.5"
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
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-2xl px-4 py-3.5 pr-12 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none"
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

          </div>

          <button
            type="submit"
            className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-lg rounded-2xl py-4 shadow-sm touch-target active:scale-[0.98] transition-all cursor-pointer"
          >
            Iniciar sesión
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            disabled={googleLoading}
            onClick={async () => {
              setGoogleLoading(true);
              try {
                const res = await NativeGoogleAuth.signIn();
                
                // Si el usuario canceló voluntariamente, retorno limpio sin errores
                if (res?.cancelled) {
                  return;
                }

                if (res?.email) {
                  const displayName = res.name || res.email.split('@')[0];
                  login(res.email, displayName);
                  navigate('/inicio');
                }
              } catch (err: any) {
                console.warn('Google Sign-In:', err);
                const msg = String(err?.message || err);
                // No mostrar ningún mensaje si fue cancelación voluntaria por el usuario
                if (!msg.includes('12501') && !msg.includes('cancel') && !msg.includes('16')) {
                  showToast('No se pudo conectar con el servicio de Google.', 'error');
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
              <span className="w-8 h-8 rounded-full bg-[#E3EFFB] flex items-center justify-center text-xl font-black text-[#2B5784]">
                G
              </span>
            )}
            {googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}
          </button>
        </div>
      </div>

      <div className="text-center py-4">
        <p className="text-[#586B7B] text-base">
          ¿No tienes cuenta?{' '}
          <Link
            to="/registro"
            className="text-[#2B5784] font-bold underline underline-offset-2 touch-target"
          >
            Regístrate
          </Link>
        </p>
      </div>

      <div className="rounded-2xl bg-[#DCFCE7] px-4 py-3 text-center">
        <p className="text-sm leading-5 text-[#166534]">
          Por tu seguridad, el correo y la contraseña no se leen en voz alta.
        </p>
      </div>
    </div>
  );
};
