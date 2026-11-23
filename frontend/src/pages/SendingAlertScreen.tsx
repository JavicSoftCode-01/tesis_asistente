import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { XCircle, MapPin, Clock, ShieldAlert, AlertTriangle, Mic } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../context/AppContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';
import {
  dispatchRealSos,
  getCurrentGpsCoordinates,
  type SosDispatchResponse,
} from '../core/api/sosApi';
import { escucharContinuo, esComandoCancelar, pedirPermisoMicrofono } from '../services/voz';

/** Idioma del reconocimiento de "Cancelar" (el mismo que usa Práctica de voz). */
const IDIOMA_CANCELAR = 'es-ES';
/** Tope de espera a que termine de decir "Alerta cancelada" antes de volver a Inicio. */
const TOPE_AVISO_CANCELADA_MS = 4000;
const AVISO_MIC_NO_DISPONIBLE =
  'Micrófono no disponible. Para cancelar, presiona dos veces subir volumen.';

type EstadoMicrofono = 'preparando' | 'activo' | 'no-disponible';

export const SendingAlertScreen: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { contacts, userEmail, userName, addAlertRecord, speakAnnouncement } = useApp();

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
  const [countdownReady, setCountdownReady] = useState(isNativeFallAlarm);
  const [micEstado, setMicEstado] = useState<EstadoMicrofono>('preparando');
  const micActive = micEstado === 'activo';
  const [isCancelled, setIsCancelled] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [gps, setGps] = useState<{
    latitud: number;
    longitud: number;
    precision_gps_m: number;
    hasFix: boolean;
  } | null>(null);

  const isMountedRef = useRef(true);
  const isCancelledRef = useRef(false);
  const dispatchedRef = useRef(false);
  const volumeUpTimestampsRef = useRef<number[]>([]);
  const cancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Detiene la escucha de "Cancelar" y libera el micrófono (null si no está escuchando). */
  const detenerMicRef = useRef<(() => Promise<void>) | null>(null);

  const liberarMicrofono = useCallback(() => {
    const detener = detenerMicRef.current;
    detenerMicRef.current = null;
    if (detener) void detener();
  }, []);

  const activeContacts = contacts.filter((c) => !c.isDeleted);
  const hasContacts = activeContacts.length > 0;

  useEffect(() => {
    isMountedRef.current = true;
    const now = new Date();
    setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    void getCurrentGpsCoordinates().then((coords) => {
      if (isMountedRef.current) setGps(coords);
    });
    return () => {
      isMountedRef.current = false;
      if (cancelTimerRef.current) clearTimeout(cancelTimerRef.current);
      liberarMicrofono();
      globalVoiceEngine.stopSpeaking();
    };
  }, [liberarMicrofono]);

  const handleCancel = useCallback(() => {
    if (isCancelledRef.current || dispatchedRef.current) return;
    isCancelledRef.current = true;
    setIsCancelled(true);
    setMicEstado('preparando');

    // Primero se cierra el micrófono (no envía nada) y luego se avisa por voz
    liberarMicrofono();
    globalVoiceEngine.stopSpeaking();

    if (Capacitor.isNativePlatform()) {
      void HardwareControls.stopFallAlarm().catch(() => {});
    }

    // Se vuelve a Inicio cuando termina de decir "Alerta cancelada" (al salir se corta la voz);
    // el tope evita quedarse aquí si el TTS no avisa que terminó.
    let yaVolvio = false;
    const volverAlInicio = () => {
      if (yaVolvio) return;
      yaVolvio = true;
      if (cancelTimerRef.current) clearTimeout(cancelTimerRef.current);
      if (isMountedRef.current) navigate('/inicio');
    };
    cancelTimerRef.current = setTimeout(volverAlInicio, TOPE_AVISO_CANCELADA_MS);
    void globalVoiceEngine.speak('Alerta cancelada.').then(volverAlInicio);
  }, [liberarMicrofono, navigate]);

  // Secuencia limpia sin eco acústico:
  // 1) Habla primero (micrófono apagado) -> 2) Pitido 880Hz + Vibración -> 3) Enciende micrófono y arranca 10s reales
  useEffect(() => {
    let active = true;
    const sigueLaCuenta = () =>
      active && isMountedRef.current && !isCancelledRef.current && !dispatchedRef.current;

    const avisarMicNoDisponible = () => {
      setMicEstado('no-disponible');
      void globalVoiceEngine.speak(AVISO_MIC_NO_DISPONIBLE);
    };

    // Escucha "Cancelar" durante toda la cuenta regresiva con el mismo reconocedor nativo que
    // Práctica de voz (@capacitor-community/speech-recognition). Reabre el micrófono si se corta.
    const iniciarEscuchaCancelar = async () => {
      const permiso = await pedirPermisoMicrofono();
      if (!sigueLaCuenta()) return;
      if (permiso !== 'concedido') {
        avisarMicNoDisponible();
        return;
      }
      setMicEstado('activo');
      detenerMicRef.current = escucharContinuo({
        idioma: IDIOMA_CANCELAR,
        alEscuchar: (texto) => {
          if (sigueLaCuenta() && esComandoCancelar(texto)) handleCancel();
        },
        alFallar: () => {
          detenerMicRef.current = null;
          if (sigueLaCuenta()) avisarMicNoDisponible();
        },
      });
    };

    const initVoicePromptThenMic = async () => {
      if (!isNativeFallAlarm) {
        const promptText =
          !hasContacts && motivo !== 'CAIDA_GIROSCOPIO'
            ? 'Alerta de emergencia iniciada, pero no tienes contactos registrados. Después del pitido di Cancelar.'
            : motivo === 'CAIDA_GIROSCOPIO'
            ? 'Ayuda, me caí. Tienes diez segundos para cancelar. Después del pitido di Cancelar o presiona dos veces subir volumen.'
            : 'Alerta de emergencia. Tienes diez segundos para cancelar. Después del pitido di Cancelar.';

        await globalVoiceEngine.speak(promptText);
        if (!active || isCancelledRef.current || !isMountedRef.current) return;

        await globalVoiceEngine.playSoftBeep(880, 180);
        globalVoiceEngine.triggerHapticVibration(140);
        await new Promise((r) => setTimeout(r, 180));
        if (!active || isCancelledRef.current || !isMountedRef.current) return;
      }

      // El micrófono se abre recién después del pitido, para no captar la voz de la app
      setCountdownReady(true);
      void iniciarEscuchaCancelar();
    };

    void initVoicePromptThenMic();

    const unsubVol = subscribeToVolumeKeys((key) => {
      if (key !== 'UP' || isCancelledRef.current) return;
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
      active = false;
      liberarMicrofono();
      unsubVol();
    };
    // Solo corre al entrar/cambiar modo; nunca se re-dispara al cancelar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNativeFallAlarm, motivo]);

  // Sincronización con servicio nativo si la caída provino de InertialFallForegroundService
  useEffect(() => {
    if (!isNativeFallAlarm) return;

    const onCountdown = (e: Event) => {
      const rem = (e as CustomEvent<{ remaining: number }>).detail?.remaining;
      if (typeof rem === 'number') setCountdown(rem);
    };

    const onDispatched = (e: Event) => {
      if (dispatchedRef.current || isCancelledRef.current) return;
      dispatchedRef.current = true;
      liberarMicrofono();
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
      if (!alreadyDispatched && !dispatchedRef.current && !isCancelledRef.current) {
        isCancelledRef.current = true;
        setIsCancelled(true);
        liberarMicrofono();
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
  }, [addAlertRecord, gps, isNativeFallAlarm, liberarMicrofono, navigate]);

  // Temporizador de 10s reales (inicia después del pitido y vibración)
  useEffect(() => {
    if (!countdownReady || isCancelled || isNativeFallAlarm || isDispatching) return;

    if (countdown <= 0) {
      if (dispatchedRef.current || isCancelledRef.current) return;
      // Llegó a 0 sin cancelación: cerrar el micrófono y enviar la alerta
      dispatchedRef.current = true;
      liberarMicrofono();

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
          correo_usuario: userEmail,
          nombre_usuario: userName,
          contacts: activeContacts,
        });

        addAlertRecord(
          finalGps.hasFix
            ? `GPS (${finalGps.latitud.toFixed(4)}, ${finalGps.longitud.toFixed(4)})`
            : 'Ubicación sin señal GPS'
        );

        if (hasContacts) {
          speakAnnouncement(
            result.success
              ? 'Alerta enviada por correo electrónico a tus contactos de emergencia.'
              : 'No se pudo enviar el correo. Verifica tu sesión e internet.'
          );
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
    countdownReady,
    gps,
    gyroRad,
    hasContacts,
    isCancelled,
    isDispatching,
    isNativeFallAlarm,
    liberarMicrofono,
    motivo,
    navigate,
    speakAnnouncement,
  ]);

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-3 mb-3">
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
            : 'Se enviará un aviso por correo electrónico con tu ubicación en tiempo real a tus contactos registrados.'}
        </p>

        <div className="mt-3 p-3 bg-[#FDE8E1] border-2 border-[#F1A68E] rounded-2xl text-center">
          <p className="text-sm font-black text-[#D94834]">
            {countdownReady
              ? `Tienes ${countdown} segundos para cancelar.`
              : 'Escucha el aviso y espera el pitido...'}
          </p>
          <p className="text-xs font-bold text-[#1C2B38] mt-0.5 flex items-center justify-center gap-1.5">
            {micActive && <Mic className="w-3.5 h-3.5 text-[#D94834] animate-pulse" />}
            {micActive
              ? 'Micrófono activo: di «Cancelar», pulsa 2x Subir Volumen o toca el botón'
              : micEstado === 'no-disponible'
              ? 'Micrófono no disponible: pulsa 2x Subir Volumen o toca el botón'
              : 'Preparando micrófono tras el pitido...'}
          </p>
        </div>
      </div>

      <div className="my-auto flex flex-col items-center justify-center py-3">
        <button
          onClick={handleCancel}
          disabled={isDispatching}
          aria-label="Cancelar envío de alerta de emergencia"
          className="w-72 h-72 max-w-[78vw] max-h-[78vw] rounded-full bg-[#F1A68E] hover:bg-[#E59379] border-8 border-[#D94834] shadow-2xl flex flex-col items-center justify-center text-center p-5 active:scale-95 transition-transform cursor-pointer touch-target relative group disabled:opacity-70"
        >
          <div className="text-6xl font-black text-[#D94834] mb-1.5 font-mono">
            {countdown}s
          </div>
          <XCircle className="w-12 h-12 text-[#D94834] mb-1.5" />
          <span className="text-lg font-black text-[#1C2B38] uppercase tracking-wide leading-tight">
            Cancelar
          </span>
          <span className="text-xs font-bold text-[#586B7B] mt-1">
            (di «Cancelar» o 2x Subir Volumen)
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
