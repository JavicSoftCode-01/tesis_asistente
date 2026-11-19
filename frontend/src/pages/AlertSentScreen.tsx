import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Phone,
  ExternalLink,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  VolumeX,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../context/AppContext';
import { HardwareControls } from '../core/hardware/HardwareControls';
import type { SosDispatchResponse } from '../core/api/sosApi';

interface AlertSentLocationState {
  dispatchResult?: SosDispatchResponse;
  gps?: {
    latitud: number;
    longitud: number;
    precision_gps_m: number;
    hasFix: boolean;
  } | null;
  motivo?: string;
  nativeAlarmActive?: boolean;
}

export const AlertSentScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { contacts, userName, speakAnnouncement } = useApp();

  const state = (location.state as AlertSentLocationState) || {};
  const dispatchResult = state.dispatchResult;
  const gps = state.gps;

  const [currentTime, setCurrentTime] = useState('');
  const [alarmSounding, setAlarmSounding] = useState(Boolean(state.nativeAlarmActive));

  const activeContacts = contacts.filter((c) => !c.isDeleted);
  const primaryContact = activeContacts.find((c) => c.isPrimary) || activeContacts[0];

  const lat = dispatchResult?.latitud ?? gps?.latitud ?? 0;
  const lng = dispatchResult?.longitud ?? gps?.longitud ?? 0;
  const hasRealCoords = Boolean(lat !== 0 || lng !== 0);
  const precisionM = dispatchResult?.precision_gps_m ?? gps?.precision_gps_m ?? 25;
  const mapsUrl = hasRealCoords ? `https://maps.google.com/?q=${lat},${lng}` : '';

  const emailNotifications = (dispatchResult?.notificaciones || []).filter(
    (n) => n.canal === 'CORREO'
  );

  useEffect(() => {
    const now = new Date();
    setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

    if (!state.nativeAlarmActive) {
      speakAnnouncement(
        activeContacts.length > 0
          ? 'Alerta enviada por correo electrónico. Tus contactos recibieron tu ubicación.'
          : 'Alarma procesada. No tienes contactos de emergencia registrados.'
      );
    }

    const onStopped = () => setAlarmSounding(false);
    window.addEventListener('nativeFallAlarmStopped', onStopped);
    return () => window.removeEventListener('nativeFallAlarmStopped', onStopped);
  }, [activeContacts.length, speakAnnouncement, state.nativeAlarmActive]);

  const handleStopAlarm = () => {
    setAlarmSounding(false);
    if (Capacitor.isNativePlatform()) {
      void HardwareControls.stopFallAlarm().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div className="space-y-5">
        <div className="border-b border-[#D8D2C2] pb-4">
          <span className="text-xs font-black tracking-widest text-[#2B5784] uppercase">
            ASISTENTE
          </span>
          <div className="flex items-center gap-2 mt-1">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
            <h1 className="text-2xl font-black text-[#1C2B38]">Alerta enviada</h1>
          </div>
        </div>

        {alarmSounding && (
          <button
            type="button"
            onClick={handleStopAlarm}
            className="w-full bg-[#D94834] hover:bg-[#B93826] text-white font-black text-base rounded-2xl py-4 px-4 shadow-lg flex items-center justify-center gap-2 touch-target cursor-pointer animate-pulse"
          >
            <VolumeX className="w-6 h-6" />
            DETENER ALARMA «AYUDA ME CAÍ» (o 2x Subir Volumen)
          </button>
        )}

        <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" />
          <p className="text-sm font-bold text-[#14532D] leading-relaxed">
            {activeContacts.length > 0
              ? dispatchResult?.success
                ? 'Se despachó tu ubicación por correo electrónico a tus contactos. Quédate donde estás si puedes.'
                : `Se registró la alerta, pero hubo un problema de envío: ${dispatchResult?.error || 'verifica tu conexión'}.`
              : 'Alarma activada. No tienes contactos registrados para enviar correo.'}
          </p>
        </div>

        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            ESTADO DE LOS AVISOS (CORREO)
          </h2>

          {activeContacts.length > 0 ? (
            <div className="space-y-3">
              {activeContacts.map((c) => {
                const realNotif = emailNotifications.find(
                  (n) =>
                    n.destino.toLowerCase() === c.email.toLowerCase() ||
                    n.nombre_contacto.toLowerCase() === c.name.toLowerCase()
                );
                const sentOk = realNotif ? realNotif.estado === 'ENVIADO' : Boolean(dispatchResult?.success);
                const statusLabel = realNotif
                  ? realNotif.estado === 'ENVIADO'
                    ? '✓ Correo enviado'
                    : '⚠ Error envío'
                  : dispatchResult?.success
                  ? '✓ Correo enviado'
                  : '⚠ Pendiente / Sin red';

                return (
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
                        Correo ({c.email}) · {currentTime}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${
                        sentOk
                          ? 'text-[#16A34A] bg-[#DCFCE7]'
                          : 'text-[#92400E] bg-[#FEF3C7]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                );
              })}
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
              {hasRealCoords ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#2B5784] font-bold flex items-center gap-1 hover:underline"
                >
                  Ver en Google Maps
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="text-[#92400E] font-bold">Sin señal GPS exacta</span>
              )}
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-[#586B7B]">Precisión:</span>
              <span className="font-bold">± {Math.round(precisionM)} m</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#586B7B]">Fecha y hora:</span>
              <span className="font-bold">Hoy {currentTime ? `· ${currentTime}` : ''}</span>
            </div>
          </div>
        </div>
      </div>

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
