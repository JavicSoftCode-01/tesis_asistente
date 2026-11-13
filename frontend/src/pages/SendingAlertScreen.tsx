import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { XCircle, MapPin, Clock, ShieldAlert, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export const SendingAlertScreen: React.FC = () => {
  const navigate = useNavigate();
  const { contacts, addAlertRecord, speakAnnouncement } = useApp();

  const [countdown, setCountdown] = useState(10);
  const [isCancelled, setIsCancelled] = useState(false);
  const [currentTime, setCurrentTime] = useState('');

  const activeContacts = contacts.filter((c) => !c.isDeleted);
  const hasContacts = activeContacts.length > 0;

  useEffect(() => {
    const now = new Date();
    setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, []);

  // Active voice listener for the word "cancelar"
  useEffect(() => {
    if (!hasContacts) {
      speakAnnouncement(
        'Alerta de emergencia iniciada, pero no tienes contactos de emergencia registrados. Agrega contactos en la sección Contactos.'
      );
    } else {
      speakAnnouncement('Alerta de emergencia. Tienes 10 segundos para cancelar. Di Cancelar.');
    }

    const handleIntent = (recognized: any) => {
      if (recognized.intent === 'CANCELAR') {
        handleCancel();
      }
    };

    globalVoiceEngine.startListening(handleIntent);

    return () => {
      globalVoiceEngine.stopListening();
    };
  }, [hasContacts]);

  // 10s countdown timer
  useEffect(() => {
    if (isCancelled) return;

    if (countdown <= 0) {
      if (!hasContacts) {
        speakAnnouncement('No se enviaron avisos porque no hay contactos de emergencia registrados.');
        navigate('/contactos');
        return;
      }
      addAlertRecord('Ubicación GPS actual');
      speakAnnouncement('Alerta enviada a tus contactos de emergencia.');
      navigate('/alerta-enviada');
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, isCancelled, hasContacts]);

  const handleCancel = () => {
    setIsCancelled(true);
    speakAnnouncement('Alerta cancelada. Volviendo al inicio.');
    setTimeout(() => {
      navigate('/inicio');
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      {/* Top Header */}
      <div>
        <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-3 mb-4">
          <div>
            <span className="text-xs font-black tracking-widest text-[#D94834] uppercase">
              ASISTENTE · EMERGENCIA
            </span>
            <h1 className="text-2xl font-black text-[#1C2B38] animate-pulse">
              Enviando alerta...
            </h1>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#FDE8E1] border-2 border-[#D94834] flex items-center justify-center text-[#D94834]">
            <ShieldAlert className="w-6 h-6 animate-spin-slow" />
          </div>
        </div>

        <p className="text-xs font-bold text-[#586B7B] leading-relaxed">
          Dijiste «Emergencia» o presionaste el botón SOS. Se enviará un aviso con tu ubicación
          en tiempo real a tus contactos registrados.
        </p>

        {/* Central Attention Notice */}
        <div className="mt-4 p-3 bg-[#FDE8E1] border-2 border-[#F1A68E] rounded-2xl text-center">
          <p className="text-sm font-black text-[#D94834]">
            Tienes {countdown} segundos para cancelar.
          </p>
          <p className="text-xs font-bold text-[#1C2B38] mt-0.5">
            Di en voz alta «Cancelar» o toca el botón central
          </p>
        </div>
      </div>

      {/* Central Giant Cancellation Button at Mid-Screen */}
      <div className="my-auto flex flex-col items-center justify-center py-4">
        <button
          onClick={handleCancel}
          aria-label="Cancelar envío de alerta de emergencia"
          className="w-56 h-56 rounded-full bg-[#F1A68E] hover:bg-[#E59379] border-6 border-[#D94834] shadow-2xl flex flex-col items-center justify-center text-center p-4 active:scale-95 transition-transform cursor-pointer touch-target relative group"
        >
          {/* Animated Countdown Circle Indicator */}
          <div className="text-5xl font-black text-[#D94834] mb-1 font-mono">
            {countdown}s
          </div>
          <XCircle className="w-10 h-10 text-[#D94834] mb-1" />
          <span className="text-base font-black text-[#1C2B38] uppercase tracking-wide leading-tight">
            Cancelar
          </span>
          <span className="text-[11px] font-bold text-[#586B7B] mt-0.5">
            (o di «Cancelar»)
          </span>
        </button>
      </div>

      {/* Dynamic Summary based on Real User Contacts */}
      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 space-y-3 shadow-xs">
        <div>
          <span className="text-[11px] font-black uppercase text-[#2B5784] tracking-wider">
            SE AVISARÁ A:
          </span>
          {hasContacts ? (
            <p className="text-xs font-bold text-[#1C2B38] mt-1">
              {activeContacts
                .map(
                  (c) =>
                    `${c.name}${c.relationship ? ` (${c.relationship})` : ''}${c.isPrimary ? ' ★' : ''}`
                )
                .join(' · ')}
            </p>
          ) : (
            <div className="flex items-center gap-2 mt-1 p-2 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-xs font-bold text-amber-800">
                Sin contactos registrados. Ve a Ajustes / Contactos para añadir a tus familiares.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 pt-2 flex items-center justify-between text-xs text-[#586B7B]">
          <span className="flex items-center gap-1 font-bold text-[#1C2B38]">
            <MapPin className="w-3.5 h-3.5 text-[#2B5784]" />
            Ubicación GPS en tiempo real
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Hoy {currentTime ? `· ${currentTime}` : ''}
          </span>
        </div>
      </div>
    </div>
  );
};
