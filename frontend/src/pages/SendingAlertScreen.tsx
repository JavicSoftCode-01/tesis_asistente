import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { XCircle, MapPin, Clock, ShieldAlert, AlertTriangle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../context/AppContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';
import {
  dispatchRealSos,
  getCurrentGpsCoordinates,
  type SosDispatchResponse,
} from '../core/api/sosApi';

export const SendingAlertScreen: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { contacts, addAlertRecord, speakAnnouncement } = useApp();

  const rawMotivo = searchParams.get('motivo');
  const motivo: 'CAIDA_GIROSCOPIO' | 'SOS_VOZ' | 'SOS_UI' =
    rawMotivo === 'CAIDA_GIROSCOPIO'
      ? 'CAIDA_GIROSCOPIO'
      : rawMotivo === 'SOS_VOZ'
      ? 'SOS_VOZ'
      : 'SOS_UI';
  const isNativeFallAlarm = searchParams.get('nativeAlarm') === '1';
  const accelG = Number(searchParams.get('accelG') || '0') || undefined;
  const gyroRad = Number(searchParams.get('gyroRad') || '0') || undefined;

  const [countdown, setCountdown] = useState(10);
  const [isCancelled, setIsCancelled] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [gps, setGps] = useState<{
    latitud: number;
    longitud: number;
    precision_gps_m: number;
    hasFix: boolean;
  } | null>(null);

  const dispatchedRef = useRef(false);
  const volumeUpTimestampsRef = useRef<number[]>([]);
  const activeContacts = contacts.filter((c) => !c.isDeleted);
  const hasContacts = activeContacts.length > 0;

  useEffect(() => {
    const now = new Date();
    setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    void getCurrentGpsCoordinates().then((coords) => {
      setGps(coords);
    });
  }, []);

  const handleCancel = useCallback(() => {
    if (isCancelled || dispatchedRef.current) return;
    setIsCancelled(true);
    if (Capacitor.isNativePlatform()) {
      void HardwareControls.stopFallAlarm().catch(() => {});
    }
    speakAnnouncement('Alerta cancelada. Volviendo al inicio.');
    setTimeout(() => {
      navigate('/inicio');
    }, 900);
  }, [isCancelled, navigate, speakAnnouncement]);

  // Escuchar voz "Cancelar" y doble pulsación rápida de Subir Volumen
  useEffect(() => {
    if (!isNativeFallAlarm) {
      if (!hasContacts && motivo !== 'CAIDA_GIROSCOPIO') {
        speakAnnouncement(
          'Alerta de emergencia iniciada, pero no tienes contactos de emergencia registrados. Agrega contactos en la sección Contactos.'
        );
      } else if (motivo === 'CAIDA_GIROSCOPIO') {
        speakAnnouncement('¡Ayuda, me caí! Tienes 10 segundos para cancelar. Presiona dos veces subir volumen o di Cancelar.');
      } else {
        speakAnnouncement('Alerta de emergencia. Tienes 10 segundos para cancelar. Di Cancelar.');
      }
    }

    const handleIntent = (recognized: any) => {
      if (recognized.intent === 'CANCELAR') {
        handleCancel();
      }
    };

    globalVoiceEngine.startListening(handleIntent);

    const unsubVol = subscribeToVolumeKeys((key) => {
      if (key !== 'UP') return;
      const now = Date.now();
      const recent = volumeUpTimestampsRef.current.filter((t) => now - t <= 1800);
      recent.push(now);
      volumeUpTimestampsRef.current = recent;
      if (recent.length >= 2) {
        volumeUpTimestampsRef.current = [];
        handleCancel();
      }
    });

    return () => {
      globalVoiceEngine.stopListening();
      unsubVol();
    };
  }, [handleCancel, hasContacts, isNativeFallAlarm, motivo, speakAnnouncement]);

  // Sincronización con el servicio nativo si la caída provino de InertialFallForegroundService
  useEffect(() => {
    if (!isNativeFallAlarm) return;

    const onCountdown = (e: Event) => {
      const rem = (e as CustomEvent<{ remaining: number }>).detail?.remaining;
      if (typeof rem === 'number') setCountdown(rem);
    };

    const onDispatched = (e: Event) => {
      if (dispatchedRef.current) return;
      dispatchedRef.current = true;
      const detail = (e as CustomEvent<SosDispatchResponse>).detail;
      addAlertRecord(
        detail?.latitud && detail?.longitud
          ? `Caída GPS (${detail.latitud.toFixed(4)}, ${detail.longitud.toFixed(4)})`
          : 'Caída detectada en segundo plano'
      );
      navigate('/alerta-enviada', {
        state: {
          dispatchResult: detail,
          gps: detail?.latitud
            ? {
                latitud: detail.latitud,
                longitud: detail.longitud,
                precision_gps_m: detail.precision_gps_m ?? 20,
                hasFix: true,
              }
            : gps,
          motivo: 'CAIDA_GIROSCOPIO',
          nativeAlarmActive: true,
        },
      });
    };

    const onStopped = (e: Event) => {
      const alreadyDispatched = (e as CustomEvent<{ alreadyDispatched: boolean }>).detail?.alreadyDispatched;
      if (!alreadyDispatched && !dispatchedRef.current) {
        setIsCancelled(true);
        navigate('/inicio');
      }
    };

    window.addEventListener('nativeFallCountdown', onCountdown);
    window.addEventListener('nativeFallDispatched', onDispatched);
    window.addEventListener('nativeFallAlarmStopped', onStopped);
    return () => {
      window.removeEventListener('nativeFallCountdown', onCountdown);
      window.removeEventListener('nativeFallDispatched', onDispatched);
      window.removeEventListener('nativeFallAlarmStopped', onStopped);
    };
  }, [addAlertRecord, gps, isNativeFallAlarm, navigate]);

  // Temporizador de 10s (cuando corre desde JS: SOS manual, voz, o caída en navegador)
  useEffect(() => {
    if (isCancelled || isNativeFallAlarm || isDispatching) return;

    if (countdown <= 0) {
      if (dispatchedRef.current) return;
      dispatchedRef.current = true;

      const executeDispatch = async () => {
        setIsDispatching(true);
        const finalGps = gps?.hasFix ? gps : await getCurrentGpsCoordinates();

        if (!hasContacts && motivo !== 'CAIDA_GIROSCOPIO') {
          speakAnnouncement('No se enviaron correos porque no hay contactos de emergencia registrados.');
          navigate('/contactos');
          return;
        }

        const result = await dispatchRealSos({
          latitud: finalGps.latitud,
          longitud: finalGps.longitud,
          precision_gps_m: finalGps.precision_gps_m,
          motivo,
          pico_aceleracion_g: accelG,
          pico_giroscopio_rad_s: gyroRad,
          contacts: activeContacts,
        });

        addAlertRecord(
          finalGps.hasFix
            ? `GPS (${finalGps.latitud.toFixed(4)}, ${finalGps.longitud.toFixed(4)})`
            : 'Ubicación sin señal GPS'
        );

        if (hasContacts) {
          speakAnnouncement('Alerta enviada por correo electrónico a tus contactos de emergencia.');
        } else {
          speakAnnouncement('¡Ayuda, me caí! Alarma activa sin contactos registrados.');
        }

        navigate('/alerta-enviada', {
          state: {
            dispatchResult: result,
            gps: finalGps,
            motivo,
            nativeAlarmActive: false,
          },
        });
      };

      void executeDispatch();
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    accelG,
    activeContacts,
    addAlertRecord,
    countdown,
    gps,
    gyroRad,
    hasContacts,
    isCancelled,
    isDispatching,
    isNativeFallAlarm,
    motivo,
    navigate,
    speakAnnouncement,
  ]);

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-3 mb-4">
          <div>
            <span className="text-xs font-black tracking-widest text-[#D94834] uppercase">
              ASISTENTE · EMERGENCIA
            </span>
            <h1 className="text-2xl font-black text-[#1C2B38] animate-pulse">
              {isDispatching ? 'Enviando correo SOS...' : 'Enviando alerta...'}
            </h1>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#FDE8E1] border-2 border-[#D94834] flex items-center justify-center text-[#D94834]">
            <ShieldAlert className="w-6 h-6 animate-spin-slow" />
          </div>
        </div>

        <p className="text-xs font-bold text-[#586B7B] leading-relaxed">
          {motivo === 'CAIDA_GIROSCOPIO'
            ? 'Se detectó una caída o impacto fuerte. Se enviará tu ubicación real por correo electrónico a tus contactos.'
            : 'Dijiste «Emergencia» o presionaste el botón SOS. Se enviará un aviso por correo electrónico con tu ubicación en tiempo real.'}
        </p>

        <div className="mt-4 p-3 bg-[#FDE8E1] border-2 border-[#F1A68E] rounded-2xl text-center">
          <p className="text-sm font-black text-[#D94834]">
            Tienes {countdown} segundos para cancelar.
          </p>
          <p className="text-xs font-bold text-[#1C2B38] mt-0.5">
            Presiona 2 veces Subir Volumen, di «Cancelar» o toca el botón central
          </p>
        </div>
      </div>

      <div className="my-auto flex flex-col items-center justify-center py-4">
        <button
          onClick={handleCancel}
          disabled={isDispatching}
          aria-label="Cancelar envío de alerta de emergencia"
          className="w-56 h-56 rounded-full bg-[#F1A68E] hover:bg-[#E59379] border-6 border-[#D94834] shadow-2xl flex flex-col items-center justify-center text-center p-4 active:scale-95 transition-transform cursor-pointer touch-target relative group disabled:opacity-70"
        >
          <div className="text-5xl font-black text-[#D94834] mb-1 font-mono">
            {countdown}s
          </div>
          <XCircle className="w-10 h-10 text-[#D94834] mb-1" />
          <span className="text-base font-black text-[#1C2B38] uppercase tracking-wide leading-tight">
            Cancelar
          </span>
          <span className="text-[11px] font-bold text-[#586B7B] mt-0.5">
            (o 2x Subir Volumen)
          </span>
        </button>
      </div>

      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 space-y-3 shadow-xs">
        <div>
          <span className="text-[11px] font-black uppercase text-[#2B5784] tracking-wider">
            SE AVISARÁ POR CORREO A:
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
                Sin contactos registrados: solo sonará la alarma local sin envío de correo.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 pt-2 flex items-center justify-between text-xs text-[#586B7B]">
          <span className="flex items-center gap-1 font-bold text-[#1C2B38]">
            <MapPin className="w-3.5 h-3.5 text-[#2B5784]" />
            {gps?.hasFix
              ? `${gps.latitud.toFixed(4)}, ${gps.longitud.toFixed(4)} (±${gps.precision_gps_m}m)`
              : 'Obteniendo GPS real...'}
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
