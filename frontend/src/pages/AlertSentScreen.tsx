import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Phone, ExternalLink, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AlertSentScreen: React.FC = () => {
  const navigate = useNavigate();
  const { contacts, userName, speakAnnouncement } = useApp();

  const [currentTime, setCurrentTime] = useState('');
  const activeContacts = contacts.filter((c) => !c.isDeleted);
  const primaryContact = activeContacts.find((c) => c.isPrimary) || activeContacts[0];

  const mapsUrl = 'https://maps.google.com/?q=-2.1497,-79.6036';

  useEffect(() => {
    const now = new Date();
    setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    speakAnnouncement(
      activeContacts.length > 0
        ? 'Alerta enviada. Tus contactos recibieron tu ubicación. Quédate donde estás si puedes.'
        : 'Alerta procesada. No tienes contactos de emergencia registrados.'
    );
  }, [activeContacts.length]);

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div className="space-y-5">
        {/* Top Header */}
        <div className="border-b border-[#D8D2C2] pb-4">
          <span className="text-xs font-black tracking-widest text-[#2B5784] uppercase">
            ASISTENTE
          </span>
          <div className="flex items-center gap-2 mt-1">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
            <h1 className="text-2xl font-black text-[#1C2B38]">Alerta enviada</h1>
          </div>
        </div>

        {/* Guidance message */}
        <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" />
          <p className="text-sm font-bold text-[#14532D] leading-relaxed">
            {activeContacts.length > 0
              ? 'Tus contactos recibieron tu ubicación. Quédate donde estás si puedes.'
              : 'Se procesó la alerta de emergencia. Recuerda registrar tus contactos familiares.'}
          </p>
        </div>

        {/* Status of notifications */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            ESTADO DE LOS AVISOS
          </h2>

          {activeContacts.length > 0 ? (
            <div className="space-y-3">
              {activeContacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-black text-[#1C2B38]">
                      {c.name} {c.relationship ? `(${c.relationship})` : ''}
                      {c.isPrimary ? ' ★' : ''}
                    </p>
                    <p className="text-xs font-semibold text-[#586B7B]">
                      {c.notifyBy === 'email' ? 'Correo' : c.notifyBy === 'whatsapp' ? 'WhatsApp' : 'SMS'} · {currentTime}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                    ✓ Entregado
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-xs font-bold text-amber-800">
                No tienes contactos de emergencia registrados en la aplicación.
              </p>
            </div>
          )}
        </div>

        {/* Data sent details */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            DATOS ENVIADOS
          </h2>

          <div className="space-y-2 text-xs font-semibold text-[#1C2B38]">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-[#586B7B]">Usuario:</span>
              <span className="font-bold">{userName || 'Usuario Asistente'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 items-center">
              <span className="text-[#586B7B]">Ubicación GPS:</span>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#2B5784] font-bold flex items-center gap-1 hover:underline"
              >
                Ver en Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-[#586B7B]">Precisión:</span>
              <span className="font-bold">± 8 m</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#586B7B]">Fecha y hora:</span>
              <span className="font-bold">Hoy {currentTime ? `· ${currentTime}` : ''}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="space-y-3 pt-6">
        {primaryContact?.phone ? (
          <a
            href={`tel:${primaryContact.phone}`}
            className="w-full bg-white hover:bg-slate-50 border-2 border-[#2B5784] text-[#2B5784] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer"
          >
            <Phone className="w-5 h-5 text-[#2B5784]" />
            Llamar a {primaryContact.name}
          </a>
        ) : (
          <button
            onClick={() => navigate('/contactos')}
            className="w-full bg-white hover:bg-slate-50 border-2 border-[#D9822B] text-[#D9822B] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer"
          >
            Agregar contactos de emergencia
          </button>
        )}

        <button
          onClick={() => navigate('/inicio')}
          className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-base rounded-2xl py-4 shadow-md flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-95 transition-transform"
        >
          Volver al inicio
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
