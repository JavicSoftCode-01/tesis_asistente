import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Volume2,
  Mic,
  Plus,
  Mail,
  MessageSquare,
  PhoneCall,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export const RegisterStep2EmergencyScreen: React.FC = () => {
  const navigate = useNavigate();
  const { addContact, login, triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const [contactName, setContactName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifyBy, setNotifyBy] = useState<'whatsapp' | 'sms' | 'email'>('whatsapp');
  const [isPrimary, setIsPrimary] = useState(true);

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
      notifyBy,
      isPrimary,
    });

    // Finalizar registro e iniciar sesión con datos del paso 1
    const pending = localStorage.getItem('asistente_pending_reg');
    if (pending) {
      try {
        const parsed = JSON.parse(pending);
        login(parsed.email, parsed.nombres);
        localStorage.removeItem('asistente_pending_reg');
      } catch (_e) {
        login(email.trim(), contactName.trim());
      }
    } else {
      login(email.trim(), contactName.trim());
    }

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
      notifyBy,
      isPrimary,
    });

    setContactName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setIsPrimary(false);
    showToast('Contacto guardado. Ingresa los datos del nuevo contacto.', 'info');
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 max-w-md mx-auto flex flex-col justify-between">
      <div>
        {/* Top Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => navigate('/registro')}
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

          {/* Avisar por - Segmented Buttons */}
          <div>
            <label className="block text-sm font-bold text-[#1C2B38] mb-1.5">
              Avisar por
            </label>
            <div className="bg-[#EEF2F6] p-1.5 rounded-2xl flex items-center justify-between gap-1 border border-[#D8D2C2]">
              <button
                type="button"
                onClick={() => setNotifyBy('whatsapp')}
                className={`flex-1 py-2 px-3 rounded-xl text-sm font-bold transition-all cursor-pointer touch-target text-center ${
                  notifyBy === 'whatsapp'
                    ? 'bg-white text-[#2B5784] shadow-xs'
                    : 'text-[#586B7B] hover:text-[#1C2B38]'
                }`}
              >
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setNotifyBy('sms')}
                className={`flex-1 py-2 px-3 rounded-xl text-sm font-bold transition-all cursor-pointer touch-target text-center ${
                  notifyBy === 'sms'
                    ? 'bg-white text-[#2B5784] shadow-xs'
                    : 'text-[#586B7B] hover:text-[#1C2B38]'
                }`}
              >
                SMS
              </button>
              <button
                type="button"
                onClick={() => setNotifyBy('email')}
                className={`flex-1 py-2 px-3 rounded-xl text-sm font-bold transition-all cursor-pointer touch-target text-center ${
                  notifyBy === 'email'
                    ? 'bg-white text-[#2B5784] shadow-xs'
                    : 'text-[#586B7B] hover:text-[#1C2B38]'
                }`}
              >
                Correo
              </button>
            </div>
          </div>

          {/* Cuadro informativo de estado en producción de vías de alertas */}
          <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-2xs space-y-2.5">
            <p className="text-xs font-bold text-[#1C2B38]">Estado de las vías de alerta:</p>
            
            {/* Correo (Activo) */}
            <div className="flex items-center justify-between p-3 bg-[#DCFCE7] border border-[#16A34A] rounded-xl">
              <div className="flex items-center gap-2.5">
                <Mail className="w-5 h-5 text-[#16A34A]" />
                <span className="text-xs font-bold text-[#1C2B38]">Correo electrónico</span>
              </div>
              <span className="text-[11px] font-black uppercase text-[#16A34A] bg-white px-2 py-0.5 rounded-full border border-[#16A34A]">
                Activo · En producción
              </span>
            </div>

            {/* WhatsApp (Aún no implementado) */}
            <div className="flex items-center justify-between p-3 bg-gray-50 border border-gray-300 rounded-xl opacity-75">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-gray-500" />
                <span className="text-xs font-semibold text-gray-600">WhatsApp</span>
              </div>
              <span className="text-[10px] font-bold text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                Aún no implementado - No está en producción
              </span>
            </div>

            {/* SMS (Aún no implementado) */}
            <div className="flex items-center justify-between p-3 bg-gray-50 border border-gray-300 rounded-xl opacity-75">
              <div className="flex items-center gap-2.5">
                <PhoneCall className="w-5 h-5 text-gray-500" />
                <span className="text-xs font-semibold text-gray-600">SMS (Mensajes de texto)</span>
              </div>
              <span className="text-[10px] font-bold text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                Aún no implementado - No está en producción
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
