import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, MessageSquare, PhoneCall, AlertCircle, PlusCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const RegisterStep2EmergencyScreen: React.FC = () => {
  const navigate = useNavigate();
  const { addContact, triggerFieldFeedback, speakAnnouncement } = useApp();

  const [contactName, setContactName] = useState('Rosa Bermeo');
  const [relationship, setRelationship] = useState('Madre');
  const [phone, setPhone] = useState('0991234567');
  const [email, setEmail] = useState('rosa.bermeo@gmail.com');
  const [errorMessage, setErrorMessage] = useState('');

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !relationship || !email) {
      setErrorMessage('Por favor ingresa nombre, parentesco y correo del contacto.');
      return;
    }

    addContact({
      name: contactName,
      relationship,
      phone,
      email,
      notifyBy: 'email',
      isPrimary: false,
    });

    speakAnnouncement('Cuenta creada exitosamente. Bienvenido a Asistente.');
    navigate('/inicio');
  };

  const handleAddAnother = () => {
    if (!contactName || !relationship || !email) {
      setErrorMessage('Por favor completa el contacto actual antes de agregar otro.');
      return;
    }

    addContact({
      name: contactName,
      relationship,
      phone,
      email,
      notifyBy: 'email',
      isPrimary: false,
    });

    setContactName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setErrorMessage('');
    speakAnnouncement('Contacto guardado. Ingresa los datos del nuevo contacto.');
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-8 max-w-md mx-auto flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-black text-[#2B5784]">Contacto de emergencia</h1>
          <p className="text-sm font-bold text-[#586B7B] mt-1">
            Paso 2 de 2: a quién avisamos si necesitas ayuda
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-xl text-red-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleCreateAccount} className="space-y-4" noValidate>
          {/* Nombre del contacto */}
          <div>
            <label htmlFor="contact-name" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Nombre del contacto
            </label>
            <input
              id="contact-name"
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              onFocus={() => triggerFieldFeedback('Nombre del contacto')}
              placeholder="Ej. Rosa Bermeo"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* Parentesco */}
          <div>
            <label htmlFor="relationship" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Parentesco
            </label>
            <input
              id="relationship"
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              onFocus={() => triggerFieldFeedback('Parentesco')}
              placeholder="Ej. Madre, hermano, amigo"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* WhatsApp / Teléfono */}
          <div>
            <label htmlFor="contact-phone" className="block text-xs font-bold text-[#1C2B38] mb-1">
              WhatsApp / teléfono
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onFocus={() => triggerFieldFeedback('Teléfono del contacto')}
              placeholder="0991234567"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* Correo del contacto */}
          <div>
            <label htmlFor="contact-email" className="block text-xs font-bold text-[#1C2B38] mb-1">
              Correo del contacto
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => triggerFieldFeedback('Correo del contacto')}
              placeholder="contacto@gmail.com"
              className="w-full bg-white border-2 border-[#D8D2C2] focus:border-[#2B5784] rounded-xl px-4 py-3 text-sm text-[#1C2B38] outline-none touch-target"
            />
          </div>

          {/* Recuadro informativo de 3 canales */}
          <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-2xs">
            <p className="text-xs font-bold text-[#1C2B38] mb-3">Avisar por:</p>
            <div className="space-y-2.5">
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
          </div>

          {/* Agregar otro contacto */}
          <button
            type="button"
            onClick={handleAddAnother}
            className="w-full bg-[#ECE8DD] hover:bg-[#E2DDD0] text-[#2B5784] font-bold text-sm rounded-xl py-3 border border-[#D8D2C2] flex items-center justify-center gap-2 touch-target cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Agregar otro contacto
          </button>

          {/* Crear cuenta Button */}
          <button
            type="submit"
            className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-lg rounded-2xl py-4 shadow-md touch-target active:scale-[0.98] transition-all cursor-pointer mt-3"
          >
            Crear cuenta
          </button>
        </form>
      </div>
    </div>
  );
};
