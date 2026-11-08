import React, { useState, useEffect } from 'react';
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
  const [phone, setPhone] = useState(savedStep2?.phone || '');
  const [email, setEmail] = useState(savedStep2?.email || '');
  const [isPrimary, setIsPrimary] = useState(savedStep2?.isPrimary ?? true);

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

  // Manejador táctil para micrófonos inactivos con vibración háptica
  const handleMicClick = (fieldName: string) => {
    globalVoiceEngine.triggerHapticVibration(70);
    console.log(`[Micrófono] Campo ${fieldName} pulsado (en espera de activación).`);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !relationship.trim() || !email.trim()) {
      showToast('Por favor ingresa nombre, parentesco y correo del contacto.', 'warning');
      return;
    }

    addContact({
      name: contactName.trim(),
      relationship: relationship.trim(),
      phone: phone.trim(),
      email: email.trim(),
      notifyBy: 'email',
      isPrimary,
    });

    // Finalizar registro e iniciar sesión con datos del paso 1
    const pending = localStorage.getItem('asistente_pending_reg');
    if (pending) {
      try {
        const parsed = JSON.parse(pending);
        login(parsed.email, parsed.nombres);
      } catch (_e) {
        login(email.trim(), contactName.trim());
      }
    } else {
      login(email.trim(), contactName.trim());
    }

    // Limpiar borradores al completar el registro con éxito
    localStorage.removeItem('asistente_step1_data');
    localStorage.removeItem('asistente_step2_data');
    localStorage.removeItem('asistente_pending_reg');

    showToast('Cuenta creada exitosamente', 'success');
    navigate('/inicio');
  };

  const handleAddAnother = () => {
    if (!contactName.trim() || !relationship.trim() || !email.trim()) {
      showToast('Por favor completa el contacto actual antes de agregar otro.', 'warning');
      return;
    }

    addContact({
      name: contactName.trim(),
      relationship: relationship.trim(),
      phone: phone.trim(),
      email: email.trim(),
      notifyBy: 'email',
      isPrimary,
    });

    setContactName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setIsPrimary(false);
    localStorage.removeItem('asistente_step2_data');
    showToast('Contacto guardado. Ingresa los datos del nuevo contacto.', 'info');
  };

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
                id="contactName"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                onFocus={() => triggerFieldFeedback('Nombre del contacto')}
                placeholder="Ej. Rosa Bermeo"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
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
                id="relationship"
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                onFocus={() => triggerFieldFeedback('Parentesco')}
                placeholder="Ej. Madre, hermano, amigo"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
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
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onFocus={() => triggerFieldFeedback('Teléfono')}
                placeholder="0991234567"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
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
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => triggerFieldFeedback('Correo')}
                placeholder="contacto@gmail.com"
                className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target"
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
