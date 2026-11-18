import React, { useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, MapPin, Volume2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { NativeGoogleAuth } from '../core/auth/GoogleAuth';
import { validateEmail, normalizeEmail } from '../../utils/emailValidator';
import { getPasswordError } from '../core/utils/passwordValidator';
import { loginBackend, loginGoogleBackend, type ResultadoAuth } from '../core/backend/sesionBackend';

/** Nombre a mostrar a partir del usuario del backend */
function nombreDe(r: ResultadoAuth, respaldo?: string): string | undefined {
  if (r.tipo !== 'ok') return respaldo;
  return [r.usuario.nombres, r.usuario.apellidos].filter(Boolean).join(' ').trim() || respaldo;
}

export const LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { login, speakAnnouncement, triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const enviandoRef = useRef(false); // evita doble envío mientras responde el servidor

  // Validación del correo
  const emailInputRef = useRef<HTMLInputElement>(null);
  const [emailTouched, setEmailTouched] = useState(false); // el usuario ya escribió algo
  const [emailError, setEmailError] = useState<string | null>(null);

  // Valida, actualiza el mensaje bajo el campo y muestra UN solo toast.
  // Nunca se lee en voz alta el correo: el toast solo lleva el texto del error.
  const runEmailValidation = (): boolean => {
    const result = validateEmail(email);
    setEmailError(result.error);

    if (result.error) {
      showToast(result.error, 'warning');
    }
    return result.isValid;
  };

  const handleEmailBlur = () => {
    // Campo vacío y nunca escrito: no mostrar error al salir
    if (!emailTouched && !email) return;
    runEmailValidation();
  };

  // Validación de la contraseña (nunca se muestra, lee ni imprime la contraseña)
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handlePasswordBlur = () => {
    setCapsLockOn(false);
    // Campo vacío y nunca escrito: no mostrar error al salir
    if (!passwordTouched && !password) return;
    const error = getPasswordError(password);
    setPasswordError(error);
    if (error) showToast(error, 'warning');
  };

  // Detecta Bloq Mayús mientras escribe en el campo de contraseña
  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviandoRef.current) return;

    const result = validateEmail(email);
    if (!result.isValid) {
      setEmailError(result.error);
      showToast(result.error ?? 'Revisa tu correo electrónico', 'warning');
      emailInputRef.current?.focus();
      return;
    }
    setEmailError(null);

    const pwdError = getPasswordError(password);
    if (pwdError) {
      setPasswordError(pwdError);
      showToast(pwdError, 'warning');
      passwordInputRef.current?.focus();
      return;
    }
    setPasswordError(null);

    const correo = normalizeEmail(email);
    enviandoRef.current = true;
    try {
      const r = await loginBackend(correo, password);
      if (r.tipo === 'credenciales') {
        showToast('Correo o contraseña incorrectos', 'error');
        passwordInputRef.current?.focus();
        return;
      }
      // Sin conexión con el servidor: se entra en modo local, como antes (sin métricas)
      login(correo, nombreDe(r), r.tipo === 'ok' ? { token: r.token, rol: r.rol } : undefined);
      navigate('/inicio');
    } finally {
      enviandoRef.current = false;
    }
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
              ref={emailInputRef}
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (e.target.value) setEmailTouched(true);
              }}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              onBlur={handleEmailBlur}
              placeholder="ejemplo@gmail.com"
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'email-message' : undefined}
              className={`w-full bg-white border-2 ${
                emailError
                  ? 'border-[#D94834] focus:border-[#D94834]'
                  : 'border-[#D8D2C2] focus:border-[#2B5784]'
              } rounded-2xl px-4 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none`}
              autoComplete="email"
            />
            {emailError && (
              <p id="email-message" role="alert" className="text-xs text-[#D94834] font-semibold mt-1">
                {emailError}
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
                ref={passwordInputRef}
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (e.target.value) setPasswordTouched(true);
                }}
                onFocus={() => triggerFieldFeedback('Contraseña')}
                onBlur={handlePasswordBlur}
                onKeyDown={handlePasswordKeyEvent}
                onKeyUp={handlePasswordKeyEvent}
                placeholder="Introduce tu contraseña"
                aria-invalid={passwordError ? true : undefined}
                aria-describedby={
                  [passwordError && 'password-message', capsLockOn && 'password-capslock']
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                className={`w-full bg-white border-2 ${
                  passwordError
                    ? 'border-[#D94834] focus:border-[#D94834]'
                    : 'border-[#D8D2C2] focus:border-[#2B5784]'
                } rounded-2xl px-4 py-3.5 pr-12 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none`}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-[#586B7B] hover:text-[#2B5784]"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {passwordError && (
              <p id="password-message" role="alert" className="text-xs text-[#D94834] font-semibold mt-1">
                {passwordError}
              </p>
            )}
            {capsLockOn && (
              // Aviso (no error) en ámbar; role="status" lo anuncia una vez al aparecer
              <p id="password-capslock" role="status" className="text-xs text-[#92400E] font-semibold mt-1">
                Las mayúsculas están activadas
              </p>
            )}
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
                  // Login real con el backend; si no responde, se entra en modo local
                  const r = res.id
                    ? await loginGoogleBackend(res.id, res.email, res.name)
                    : ({ tipo: 'sin_conexion' } as ResultadoAuth);
                  login(
                    res.email,
                    nombreDe(r, displayName),
                    r.tipo === 'ok' ? { token: r.token, rol: r.rol } : undefined
                  );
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
