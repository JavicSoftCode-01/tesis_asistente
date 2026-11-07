import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mic, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { validatePassword } from '../core/utils/passwordValidator';
import {
  parseSpokenDay,
  parseSpokenMonth,
  parseSpokenYear,
  calculateAge,
} from '../core/voice/voiceBirthDateParser';
import { useApp } from '../context/AppContext';

export const RegisterStep1Screen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback, speakAnnouncement } = useApp();

  const [nombres, setNombres] = useState('Melanie');
  const [apellidos, setApellidos] = useState('Bermeo');
  const [telefono, setTelefono] = useState('0991234567');
  const [email, setEmail] = useState('melanie.bermeo@gmail.com');

  // Spoken 3-step date state
  const [birthDay, setBirthDay] = useState<number | null>(19);
  const [birthMonth, setBirthMonth] = useState<number | null>(10);
  const [birthYear, setBirthYear] = useState<number | null>(2002);
  const [voiceStep, setVoiceStep] = useState<'idle' | 'day' | 'month' | 'year' | 'done'>('idle');
  const [spokenPromptText, setSpokenPromptText] = useState('');

  const [password, setPassword] = useState('Pass1234!');
  const [confirmPassword, setConfirmPassword] = useState('Pass1234!');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const passwordVal = validatePassword(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const calculatedAge =
    birthDay && birthMonth && birthYear ? calculateAge(birthDay, birthMonth, birthYear) : null;

  // Voice capture simulation & real web speech trigger for 3-step date
  const startVoiceDateFlow = async () => {
    setVoiceStep('day');
    setSpokenPromptText('Di el día de tu nacimiento (por ejemplo: "quince" o "15")');
    await speakAnnouncement('Di el día de tu nacimiento');
  };

  const handleSimulateVoiceInput = (value: string) => {
    if (voiceStep === 'day') {
      const d = parseSpokenDay(value);
      if (d) {
        setBirthDay(d);
        setVoiceStep('month');
        setSpokenPromptText(`Día ${d} registrado. Ahora di el mes (por ejemplo: "octubre" o "10")`);
        speakAnnouncement(`Día ${d} registrado. Ahora di el mes.`);
      } else {
        setSpokenPromptText('No entendí el día. Intenta de nuevo.');
        speakAnnouncement('No entendí el día. Intenta de nuevo.');
      }
    } else if (voiceStep === 'month') {
      const m = parseSpokenMonth(value);
      if (m) {
        setBirthMonth(m);
        setVoiceStep('year');
        setSpokenPromptText(`Mes ${m} registrado. Ahora di el año (por ejemplo: "2002" o "dos mil dos")`);
        speakAnnouncement(`Mes ${m} registrado. Ahora di el año de nacimiento.`);
      } else {
        setSpokenPromptText('No entendí el mes. Intenta de nuevo.');
        speakAnnouncement('No entendí el mes. Intenta de nuevo.');
      }
    } else if (voiceStep === 'year') {
      const y = parseSpokenYear(value);
      if (y) {
        setBirthYear(y);
        setVoiceStep('done');
        const age = birthDay && birthMonth ? calculateAge(birthDay, birthMonth, y) : null;
        setSpokenPromptText(`Fecha completa registrada. Edad calculada: ${age ?? 0} años.`);
        speakAnnouncement(`Fecha registrada correctamente. Tienes ${age ?? 0} años.`);
      } else {
        setSpokenPromptText('No entendí el año. Intenta de nuevo.');
        speakAnnouncement('No entendí el año. Intenta de nuevo.');
      }
    }
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombres || !apellidos || !telefono || !email) {
      setErrorMessage('Por favor completa todos tus datos personales.');
      return;
    }
    if (!passwordVal.isValid) {
      setErrorMessage('La contraseña debe cumplir con todos los requisitos de seguridad.');
      return;
    }
    if (!passwordsMatch) {
      setErrorMessage('Las contraseñas no coinciden.');
      return;
    }

    setErrorMessage('');
    navigate('/registro-contacto');
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-8 max-w-md mx-auto flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-black text-[#2B5784]">Registro de usuario</h1>
          <p className="text-sm font-bold text-[#586B7B] mt-1">Paso 1 de 2: tus datos</p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-xl text-red-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleNext} className="space-y-4" noValidate>
          {/* Nombres y Apellidos */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nombres" className="block text-xs font-bold text-[#1C2B38] mb-1">
                Nombres
              </label>
              <input
                id="nombres"
                type="text"
                value={nombres}
                onChange={(e) => setNombres(e.target.value)}
                onFocus={() => triggerFieldFeedback('Nombres')}
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-3 py-3 text-sm text-[#1C2B38] outline-none touch-target"
              />
            </div>
            <div>
              <label htmlFor="apellidos" className="block text-xs font-bold text-[#1C2B38] mb-1">
                Apellidos
              </label>
              <input
                id="apellidos"
                type="text"
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                onFocus={() => triggerFieldFeedback('Apellidos')}
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-3 py-3 text-sm text-[#1C2B38] outline-none touch-target"
              />
            </div>
          </div>

          {/* Teléfono */}
          <div>
            <label htmlFor="telefono" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Teléfono
            </label>
            <input
              id="telefono"
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              onFocus={() => triggerFieldFeedback('Teléfono')}
              placeholder="0991234567"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* Correo electrónico */}
          <div>
            <label htmlFor="email" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => triggerFieldFeedback('Correo electrónico')}
              placeholder="ejemplo@gmail.com"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* Spoken 3-Step Birthdate Component */}
          <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-[#1C2B38]">
                Fecha de nacimiento por voz (Día → Mes → Año)
              </label>
              {calculatedAge !== null && (
                <span className="text-xs font-extrabold bg-[#DCFCE7] text-[#16A34A] px-2.5 py-1 rounded-full">
                  {calculatedAge} años
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <button
                type="button"
                onClick={startVoiceDateFlow}
                className="flex-1 bg-[#2B5784] hover:bg-[#1E3E5F] text-white py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 touch-target cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                {voiceStep === 'idle' ? 'Dictar fecha por voz' : 'Reiniciar dictado por voz'}
              </button>
            </div>

            {/* Voice Prompt Status */}
            {voiceStep !== 'idle' && (
              <div className="p-3 bg-[#E7EFF6] border border-[#2B5784] rounded-xl text-xs space-y-2 mb-3">
                <p className="font-bold text-[#2B5784]">Paso actual: {voiceStep.toUpperCase()}</p>
                <p className="text-[#1C2B38]">{spokenPromptText}</p>
                <div className="flex gap-1.5 pt-1">
                  {voiceStep === 'day' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('19')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "19"
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('quince')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "quince"
                      </button>
                    </>
                  )}
                  {voiceStep === 'month' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('octubre')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "octubre"
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('mayo')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "mayo"
                      </button>
                    </>
                  )}
                  {voiceStep === 'year' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('2002')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "2002"
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateVoiceInput('dos mil')}
                        className="px-2 py-1 bg-white border rounded text-xs font-bold text-[#2B5784]"
                      >
                        Voz: "dos mil"
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Display / Manual edit fallback */}
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                placeholder="Día"
                value={birthDay || ''}
                onChange={(e) => setBirthDay(parseInt(e.target.value) || null)}
                className="bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl text-center py-2 text-sm font-bold text-[#1C2B38]"
              />
              <input
                type="number"
                placeholder="Mes"
                value={birthMonth || ''}
                onChange={(e) => setBirthMonth(parseInt(e.target.value) || null)}
                className="bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl text-center py-2 text-sm font-bold text-[#1C2B38]"
              />
              <input
                type="number"
                placeholder="Año"
                value={birthYear || ''}
                onChange={(e) => setBirthYear(parseInt(e.target.value) || null)}
                className="bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl text-center py-2 text-sm font-bold text-[#1C2B38]"
              />
            </div>
          </div>

          {/* Contraseña */}
          <div>
            <label htmlFor="reg-pwd" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Contraseña
            </label>
            <div className="relative">
              <input
                id="reg-pwd"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => triggerFieldFeedback('Contraseña')}
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] pr-10 outline-none touch-target"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Live diagnostic summary */}
            <div className="mt-2 text-xs flex flex-wrap gap-2 text-[#586B7B]">
              <span className={passwordVal.checks.minLength ? 'text-green-600 font-bold' : ''}>
                ✓ 8+ caracteres
              </span>
              <span className={passwordVal.checks.hasUpper && passwordVal.checks.hasLower ? 'text-green-600 font-bold' : ''}>
                ✓ Mayús/Minús
              </span>
              <span className={passwordVal.checks.hasNumber ? 'text-green-600 font-bold' : ''}>
                ✓ Número
              </span>
              <span className={passwordVal.checks.hasSpecial ? 'text-green-600 font-bold' : ''}>
                ✓ Símbolo
              </span>
            </div>
          </div>

          {/* Confirmar Contraseña */}
          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Confirmar contraseña
            </label>
            <input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onFocus={() => triggerFieldFeedback('Confirmar contraseña')}
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
            {confirmPassword.length > 0 && (
              <p
                className={`text-xs mt-1 font-bold ${
                  passwordsMatch ? 'text-green-600' : 'text-red-500'
                }`}
              >
                {passwordsMatch ? '✓ Las contraseñas coinciden' : '✗ Las contraseñas no coinciden'}
              </p>
            )}
          </div>

          {/* Siguiente Button */}
          <button
            type="submit"
            className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-lg rounded-2xl py-4 shadow-md touch-target active:scale-[0.98] transition-all cursor-pointer mt-2"
          >
            Siguiente
          </button>
        </form>
      </div>

      <div className="text-center py-4">
        <Link to="/login" className="text-[#2B5784] font-bold text-sm hover:underline touch-target">
          ¿Ya tienes cuenta? Inicia sesión
        </Link>
      </div>
    </div>
  );
};
