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
import { sanitizePhone, PHONE_MAX_DIGITS } from '../../utils/phoneValidator';
import { normalizeEmail } from '../../utils/emailValidator';
import type { ContactFieldKey } from '../../utils/contactValidator';
import { useContactForm } from '../components/contactForm/useContactForm';
import { ContactFieldFeedback } from '../components/contactForm/ContactFieldFeedback';
import { olvidarClaveRegistro, registrarBackend } from '../core/backend/sesionBackend';

// Estilos compartidos (mismos colores y forma que antes)
const inputBase =
  'w-full bg-white border-2 rounded-xl px-4 py-3.5 pr-14 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target';
const borderOk = 'border-[#D8D2C2] focus:border-[#2B5784]';
const borderError = 'border-[#D94834] focus:border-[#D94834]';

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

  // Contactos agregados en ESTE registro (para no repetir teléfono ni correo).
  // El primero que se agregue es el principal; los demás, alternativos.
  const [addedThisSession, setAddedThisSession] = useState<{ phone: string; email: string }[]>([]);
  const creandoRef = useRef(false); // evita doble envío mientras se crea la cuenta

  // Formulario compartido con la pantalla Contactos (mismas validaciones y avisos)
  const form = useContactForm({
    initialValues: {
      contactName: savedStep2?.contactName || '',
      relationship: savedStep2?.relationship || '',
      phone: sanitizePhone(savedStep2?.phone || ''),
      email: savedStep2?.email || '',
    },
    getContext: () => {
      const user = readUserFromStep1();
      return { userPhone: user.telefono, userEmail: user.email, otherContacts: addedThisSession };
    },
    showToast,
  });
  const { contactName, relationship, phone, email } = form.values;

  // Sincronizar borrador automáticamente
  useEffect(() => {
    localStorage.setItem(
      'asistente_step2_data',
      JSON.stringify({
        contactName,
        relationship,
        phone,
        email,
      })
    );
  }, [contactName, relationship, phone, email]);

  /** Guarda el contacto del formulario: el primero del registro queda como principal. */
  const saveCurrentContact = () => {
    const data = form.getCleanData();
    addContact({ ...data, notifyBy: 'email', isPrimary: addedThisSession.length === 0 });
    setAddedThisSession((prev) => [...prev, { phone: data.phone, email: data.email }]);
  };

  // Manejador táctil para micrófonos inactivos con vibración háptica
  const handleMicClick = (fieldName: string) => {
    globalVoiceEngine.triggerHapticVibration(70);
    console.log(`[Micrófono] Campo ${fieldName} pulsado (en espera de activación).`);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creandoRef.current) return;
    if (!form.validateAll()) return;

    saveCurrentContact();
    creandoRef.current = true;

    // Finalizar registro e iniciar sesión con datos del paso 1.
    // La cuenta se crea en el backend; si no hay conexión, se entra en modo local como antes.
    const pending = localStorage.getItem('asistente_pending_reg');
    try {
      if (pending) {
        try {
          const parsed = JSON.parse(pending);
          const r = await registrarBackend({
            nombres: parsed.nombres,
            apellidos: parsed.apellidos,
            correo: parsed.email,
            telefono: parsed.telefono ? String(parsed.telefono) : undefined,
            fechaNacimiento: parsed.fechaNacimiento,
          });
          login(parsed.email, parsed.nombres, r.tipo === 'ok' ? { token: r.token, rol: r.rol } : undefined);
          // Se guarda el teléfono del usuario para que Contactos no permita usarlo en un contacto
          if (parsed.telefono) localStorage.setItem('asistente_user_phone', String(parsed.telefono));
        } catch (_e) {
          login(normalizeEmail(email), form.getCleanData().name);
        }
      } else {
        login(normalizeEmail(email), form.getCleanData().name);
      }
    } finally {
      olvidarClaveRegistro();
      creandoRef.current = false;
    }

    // Limpiar borradores al completar el registro con éxito
    localStorage.removeItem('asistente_step1_data');
    localStorage.removeItem('asistente_step2_data');
    localStorage.removeItem('asistente_pending_reg');

    showToast('Cuenta creada exitosamente', 'success');
    navigate('/inicio');
  };

  const handleAddAnother = () => {
    if (!form.validateAll()) return;

    saveCurrentContact();
    form.reset();
    localStorage.removeItem('asistente_step2_data');
    showToast('Contacto guardado. Ingresa los datos del nuevo contacto.', 'info');
  };

  const border = (field: ContactFieldKey) => (form.errors[field] ? borderError : borderOk);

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
                {...form.inputProps('contactName')}
                id="contactName"
                type="text"
                onFocus={() => triggerFieldFeedback('Nombre del contacto')}
                placeholder="Ej. Rosa Bermeo"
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
            <ContactFieldFeedback form={form} field="contactName" />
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
                {...form.inputProps('relationship')}
                id="relationship"
                type="text"
                onFocus={() => triggerFieldFeedback('Parentesco')}
                placeholder="Ej. Madre, hijo, tía, amigo"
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
            <ContactFieldFeedback form={form} field="relationship" />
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
                {...form.inputProps('phone')}
                id="phone"
                type="tel"
                onFocus={() => triggerFieldFeedback('Teléfono')}
                placeholder="0991234567"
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
            <ContactFieldFeedback form={form} field="phone" />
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
                {...form.inputProps('email')}
                id="email"
                type="email"
                onFocus={() => triggerFieldFeedback('Correo')}
                placeholder="contacto@gmail.com"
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
            <ContactFieldFeedback form={form} field="email" />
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
                Futura actualización
              </span>
            </div>

            {/* SMS (No disponible) */}
            <div className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-300 rounded-xl opacity-75">
              <div className="flex items-center gap-3">
                <MessageSquare className="w-6 h-6 text-gray-500 shrink-0" />
                <span className="text-sm font-semibold text-gray-700">SMS</span>
              </div>
              <span className="text-xs font-semibold text-gray-600 bg-gray-200 px-3 py-1 rounded-full">
                Futura actualización
              </span>
            </div>
          </div>

          {/* Contacto principal: el primero del registro es el principal; los demás, alternativos */}
          <p className="text-sm font-semibold text-[#586B7B] py-1">
            {addedThisSession.length === 0
              ? 'Este será tu contacto principal. Los que agregues después serán alternativos.'
              : 'Este contacto será alternativo. Tu contacto principal es el primero que agregaste.'}
          </p>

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
