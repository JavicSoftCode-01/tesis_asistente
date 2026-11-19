import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, Pause, Play, AlertOctagon, ArrowLeft, WifiOff } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { useApp } from '../context/AppContext';
import { useRegistroSeccion } from '../core/backend/useRegistroSeccion';
import { reportarErrorCamara } from '../core/backend/sesionBackend';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';
import { fetchWithApiFallback } from '../config/api';
import { useSessionTracker } from '../core/history/useSessionTracker';

type SectorStatus = 'libre' | 'ocupado' | 'peligro';
type RiskLevel = 'BAJO' | 'MEDIO' | 'ALTO';
type RecommendedAction = 'RECTO' | 'IZQUIERDA' | 'DERECHA' | 'DETENERSE';

interface SectorInfo {
  estado: SectorStatus;
  etiqueta: string;
  distancia_m: number | null;
  detalle: string;
}

interface NavigationResult {
  sector_izquierdo: SectorInfo;
  sector_centro: SectorInfo;
  sector_derecho: SectorInfo;
  riesgo: RiskLevel;
  accion_recomendada: RecommendedAction;
  indicacion_hablada: string;
  indicaciones_secuenciales?: string[];
}

const DEFAULT_NAVIGATION: NavigationResult = {
  sector_izquierdo: {
    estado: 'libre',
    etiqueta: 'Sin analizar',
    distancia_m: null,
    detalle: 'En espera',
  },
  sector_centro: {
    estado: 'libre',
    etiqueta: 'Sin analizar',
    distancia_m: null,
    detalle: 'En espera',
  },
  sector_derecho: {
    estado: 'libre',
    etiqueta: 'Sin analizar',
    distancia_m: null,
    detalle: 'En espera',
  },
  riesgo: 'BAJO',
  accion_recomendada: 'RECTO',
  indicacion_hablada:
    'Presiona el botón de subir volumen para iniciar la guía peatonal en tiempo real.',
};

const CAPTURE_INTERVAL_MS = 6000; // 10 RPM máx: margen seguro bajo 15 RPM (Flash Lite) y 16K TPM (Gemma 4)
const SECOND_FRAME_DELAY_MS = 600; // 2 frames por ciclo para inferir dirección/acercamiento
const QUOTA_BACKOFF_MS = 6500;
const PHRASE_GAP_MS = 250;
const OFFLINE_FALLBACK_PHRASE = 'Mantén precaución, actualizando vista.';

function formatMeters(distancia: number | null): string | null {
  if (distancia === null || Number.isNaN(distancia)) return null;
  return `${distancia.toFixed(1).replace('.', ',')} m`;
}

function getSectorCardStyle(estado: SectorStatus, isRecommended: boolean): string {
  if (estado === 'peligro') {
    return 'bg-red-50 border-2 border-[#DC2626] text-[#991B1B]';
  }
  if (estado === 'ocupado') {
    return 'bg-amber-50 border-2 border-[#D9822B] text-[#92400E]';
  }
  if (isRecommended) {
    return 'bg-emerald-50 border-2 border-[#16A34A] text-[#166534]';
  }
  return 'bg-white border-2 border-[#D8D2C2] text-[#1C2B38]';
}

export const ObjectDetectionScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  useRegistroSeccion('DETECCION'); // CU16: duración de uso de la sección
  const { showToast } = useToast();
  // Historial: una sesión mientras esta pantalla está abierta (solo cantidades, nunca imágenes)
  const { countOperation, markOffline } = useSessionTracker('GUIA_CAMINO');

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isGuiding, setIsGuiding] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);
  const [navigation, setNavigation] = useState<NavigationResult>(DEFAULT_NAVIGATION);
  const [highRiskAlertText, setHighRiskAlertText] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isStartingCameraRef = useRef<boolean>(false);
  const cameraReadyRef = useRef<boolean>(false);
  const isOnlineRef = useRef<boolean>(true);
  const isGuidingRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const inFlightAbortRef = useRef<AbortController | null>(null);
  const loopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopActiveRef = useRef<boolean>(false);
  const lastActionRef = useRef<RecommendedAction | null>(null);
  const speechGenRef = useRef<number>(0);
  const isSpeakingSequenceRef = useRef<boolean>(false);
  const pendingBatchRef = useRef<{ phrases: string[] } | null>(null);
  const lastFallbackSpokenAtRef = useRef<number>(0);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    cameraReadyRef.current = false;
    setCameraReady(false);
  }, []);

  const stopGuidanceLoop = useCallback((announceStop: boolean = false, customMsg?: string) => {
    loopActiveRef.current = false;
    isGuidingRef.current = false;
    setIsGuiding(false);
    setIsAnalyzing(false);

    speechGenRef.current += 1;
    pendingBatchRef.current = null;
    isSpeakingSequenceRef.current = false;

    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (inFlightAbortRef.current) {
      inFlightAbortRef.current.abort();
      inFlightAbortRef.current = null;
    }

    HardwareControls.stopSpeaking().catch(() => {});
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (announceStop && isMountedRef.current) {
      void globalVoiceEngine.speak(customMsg || 'Guía detenida');
    }
  }, []);

  const notifyOfflineAndBlock = useCallback(() => {
    isOnlineRef.current = false;
    setIsOnline(false);
    isPausedRef.current = false;
    setIsPaused(false);
    setHighRiskAlertText(null);
    stopGuidanceLoop(false);

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      showToast('No hay conexión a internet', 'error', { duration: 5000 });
    }
  }, [showToast, stopGuidanceLoop]);

  const checkConnectivity = useCallback(
    async (notifyIfOffline: boolean): Promise<boolean> => {
      try {
        const net = await HardwareControls.checkInternetStatus();
        const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
        const online = Boolean(net.online && browserOnline);
        isOnlineRef.current = online;
        setIsOnline(online);
        if (!online && notifyIfOffline) {
          notifyOfflineAndBlock();
        }
        return online;
      } catch {
        const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
        isOnlineRef.current = browserOnline;
        setIsOnline(browserOnline);
        if (!browserOnline && notifyIfOffline) {
          notifyOfflineAndBlock();
        }
        return browserOnline;
      }
    },
    [notifyOfflineAndBlock]
  );

  const startCameraStream = useCallback(async () => {
    if (!isMountedRef.current || isStartingCameraRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

    const hasLiveTrack = streamRef.current
      ?.getVideoTracks()
      .some((t) => t.readyState === 'live');
    if (hasLiveTrack && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      await videoRef.current.play().catch(() => {});
      cameraReadyRef.current = true;
      setCameraReady(true);
      return;
    }

    isStartingCameraRef.current = true;
    try {
      stopCameraStream();
      setCameraError(null);
      if (Capacitor.isNativePlatform()) {
        try {
          await Camera.requestPermissions({ permissions: ['camera'] });
        } catch (permErr) {
          console.warn('Permiso de cámara Capacitor:', permErr);
        }
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Cámara no soportada en este dispositivo.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (
        !isMountedRef.current ||
        (typeof document !== 'undefined' && document.visibilityState !== 'visible')
      ) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          if (
            isMountedRef.current &&
            streamRef.current === stream &&
            (typeof document === 'undefined' || document.visibilityState === 'visible')
          ) {
            stopCameraStream();
            void startCameraStream();
          }
        };
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      cameraReadyRef.current = true;
      setCameraReady(true);
    } catch (err) {
      console.error('Error al abrir cámara en Detección de objetos:', err);
      reportarErrorCamara('Detección de objetos', err);
      if (isMountedRef.current) {
        setCameraError('No se pudo abrir la cámara en tiempo real. Verifica los permisos.');
      }
    } finally {
      isStartingCameraRef.current = false;
    }
  }, [stopCameraStream]);

  const captureFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const maxDim = 384; // Resolución optimizada para 2 frames ligeros (~15 KB c/u) y <16K TPM en Gemma 4
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.52);
  }, []);

  const runSpeechBatch = useCallback(async (batch: { phrases: string[] }) => {
    const gen = speechGenRef.current;
    isSpeakingSequenceRef.current = true;

    for (let i = 0; i < batch.phrases.length; i++) {
      if (
        !isMountedRef.current ||
        !loopActiveRef.current ||
        !isGuidingRef.current ||
        isPausedRef.current ||
        speechGenRef.current !== gen
      ) {
        break;
      }

      const phrase = batch.phrases[i]?.trim();
      if (!phrase) continue;

      await globalVoiceEngine.speak(phrase);

      if (
        i < batch.phrases.length - 1 &&
        speechGenRef.current === gen &&
        loopActiveRef.current &&
        isGuidingRef.current &&
        !isPausedRef.current
      ) {
        await new Promise((resolve) => setTimeout(resolve, PHRASE_GAP_MS));
      }
    }

    if (speechGenRef.current !== gen) return;

    const next = pendingBatchRef.current;
    pendingBatchRef.current = null;

    if (
      next &&
      isMountedRef.current &&
      loopActiveRef.current &&
      isGuidingRef.current &&
      !isPausedRef.current
    ) {
      void runSpeechBatch(next);
    } else {
      isSpeakingSequenceRef.current = false;
    }
  }, []);

  const enqueueSpeechBatch = useCallback(
    (phrases: string[], interrupt: boolean) => {
      const cleanPhrases = phrases.map((p) => p.trim()).filter(Boolean).slice(0, 2);
      if (cleanPhrases.length === 0) return;

      if (interrupt) {
        speechGenRef.current += 1;
        pendingBatchRef.current = null;
        globalVoiceEngine.stopSpeaking();
        void runSpeechBatch({ phrases: cleanPhrases });
        return;
      }

      if (isSpeakingSequenceRef.current) {
        pendingBatchRef.current = { phrases: cleanPhrases };
      } else {
        void runSpeechBatch({ phrases: cleanPhrases });
      }
    },
    [runSpeechBatch]
  );

  const speakTransientFallback = useCallback(() => {
    const now = Date.now();
    if (
      !isSpeakingSequenceRef.current &&
      now - lastFallbackSpokenAtRef.current >= 8000
    ) {
      lastFallbackSpokenAtRef.current = now;
      enqueueSpeechBatch([OFFLINE_FALLBACK_PHRASE], false);
    }
  }, [enqueueSpeechBatch]);

  const runNavigationCycle = useCallback(async () => {
    if (
      !isMountedRef.current ||
      !loopActiveRef.current ||
      !isGuidingRef.current ||
      isPausedRef.current ||
      !isOnlineRef.current ||
      (typeof document !== 'undefined' && document.visibilityState !== 'visible')
    ) {
      return;
    }

    const cycleStartedAt = Date.now();
    let nextDelayMs = CAPTURE_INTERVAL_MS;

    const frame1 = captureFrameBase64();
    if (!frame1) {
      loopTimerRef.current = setTimeout(() => {
        void runNavigationCycle();
      }, 600);
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, SECOND_FRAME_DELAY_MS));
    if (
      !isMountedRef.current ||
      !loopActiveRef.current ||
      !isGuidingRef.current ||
      isPausedRef.current
    ) {
      return;
    }

    const frame2 = captureFrameBase64() || frame1;

    const controller = new AbortController();
    inFlightAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 14000);
    setIsAnalyzing(true);

    try {
      const res = await fetchWithApiFallback('/api/vision/navigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagen_base64: frame2,
          imagenes_base64: [frame1, frame2],
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      if (!isMountedRef.current || !loopActiveRef.current) return;

      const data = await res.json().catch(() => null);

      if (res.ok && data?.cloud_available && data?.navigate) {
        const nav: NavigationResult = data.navigate;
        setNavigation(nav);

        const isUrgentHazard =
          nav.riesgo === 'ALTO' ||
          (nav.accion_recomendada === 'DETENERSE' &&
            lastActionRef.current !== 'DETENERSE');

        if (nav.riesgo === 'ALTO') {
          setHighRiskAlertText(nav.indicacion_hablada);
          void HardwareControls.triggerEmergencyHaptics().catch(() => {});
        } else {
          setHighRiskAlertText(null);
        }

        lastActionRef.current = nav.accion_recomendada;
        const phrases =
          nav.indicaciones_secuenciales && nav.indicaciones_secuenciales.length > 0
            ? nav.indicaciones_secuenciales
            : [nav.indicacion_hablada];

        // Historial: cuenta como detección si hay algún sector ocupado o en peligro
        const hasObstacle = [nav.sector_izquierdo, nav.sector_centro, nav.sector_derecho].some(
          (sector) => sector?.estado === 'ocupado' || sector?.estado === 'peligro'
        );
        if (hasObstacle) countOperation();

        // Doble búfer: interrumpe al instante si hay riesgo ALTO; de lo contrario encadena sin silencios
        enqueueSpeechBatch(phrases, isUrgentHazard);
      } else if (data?.codigo_error_cloud === 'QUOTA_EXCEEDED' || data?.cloud_available === false) {
        const stillOnline = await checkConnectivity(true);
        if (!stillOnline) return;
        speakTransientFallback();
        nextDelayMs = data?.codigo_error_cloud === 'QUOTA_EXCEEDED' ? QUOTA_BACKOFF_MS : CAPTURE_INTERVAL_MS;
      } else {
        speakTransientFallback();
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err?.name === 'AbortError' || !loopActiveRef.current) {
        return;
      }
      const stillOnline = await checkConnectivity(true);
      if (!stillOnline) return;
      speakTransientFallback();
    } finally {
      if (inFlightAbortRef.current === controller) {
        inFlightAbortRef.current = null;
      }
      if (isMountedRef.current) {
        setIsAnalyzing(false);
      }
    }

    if (
      isMountedRef.current &&
      loopActiveRef.current &&
      isGuidingRef.current &&
      !isPausedRef.current &&
      isOnlineRef.current
    ) {
      const elapsed = Date.now() - cycleStartedAt;
      const waitMs = Math.max(250, nextDelayMs - elapsed);
      loopTimerRef.current = setTimeout(() => {
        void runNavigationCycle();
      }, waitMs);
    }
  }, [captureFrameBase64, checkConnectivity, enqueueSpeechBatch, speakTransientFallback, countOperation]);

  const startGuidanceLoop = useCallback(
    async (announceMsg: string = 'Guía iniciada, analizando camino.') => {
      const online = await checkConnectivity(true);
      if (!online) return;

      if (!cameraReadyRef.current) {
        showToast('La cámara aún se está iniciando, intenta en un momento.', 'warning');
        return;
      }

      if (loopActiveRef.current && isGuidingRef.current && !isPausedRef.current) {
        return;
      }

      isPausedRef.current = false;
      setIsPaused(false);
      isGuidingRef.current = true;
      setIsGuiding(true);
      loopActiveRef.current = true;

      // Hablar anuncio y disparar primer frame en paralelo (cero latencia de arranque)
      void globalVoiceEngine.speak(announceMsg);
      if (isMountedRef.current && loopActiveRef.current) {
        void runNavigationCycle();
      }
    },
    [checkConnectivity, runNavigationCycle, showToast]
  );

  // Historial: si en algún momento no hubo internet, la sesión queda "Sin conexión"
  useEffect(() => {
    if (!isOnline) markOffline();
  }, [isOnline, markOffline]);

  // Cronómetro de sesión solo mientras la guía está enviando frames activamente
  useEffect(() => {
    if (!isGuiding || isPaused || !isOnline) return;
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isGuiding, isPaused, isOnline]);

  // Inicialización: verificar red (notificar Toast hablado si offline), iniciar cámara y listeners de salida
  useEffect(() => {
    isMountedRef.current = true;
    void checkConnectivity(true);
    void startCameraStream();

    const handleOnline = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      await checkConnectivity(false);
    };

    const handleOffline = () => {
      notifyOfflineAndBlock();
    };

    const handleVisibilityChange = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        stopGuidanceLoop(false);
        stopCameraStream();
      } else {
        await checkConnectivity(true);
        await startCameraStream();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMountedRef.current = false;
      stopGuidanceLoop(false);
      stopCameraStream();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    checkConnectivity,
    notifyOfflineAndBlock,
    startCameraStream,
    stopCameraStream,
    stopGuidanceLoop,
  ]);

  // Botones físicos: Subir Volumen inicia/reanuda envío; Bajar Volumen cancela envío
  useEffect(() => {
    const unsubscribe = subscribeToVolumeKeys((key) => {
      if (key === 'UP') {
        void startGuidanceLoop('Guía iniciada');
      } else if (key === 'DOWN') {
        if (isGuidingRef.current) {
          isPausedRef.current = true;
          setIsPaused(true);
          stopGuidanceLoop(true, 'Guía detenida');
        }
      }
    });
    return () => unsubscribe();
  }, [startGuidanceLoop, stopGuidanceLoop]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleRepeat = async () => {
    if (!isOnline) return;
    await globalVoiceEngine.speak(navigation.indicacion_hablada);
  };

  const handleTogglePause = () => {
    if (!isOnline) return;
    if (isGuiding && !isPaused) {
      isPausedRef.current = true;
      setIsPaused(true);
      stopGuidanceLoop(true, 'Guía pausada');
    } else {
      void startGuidanceLoop('Guía reanudada');
    }
  };

  const riskBadgeStyle =
    navigation.riesgo === 'ALTO'
      ? 'bg-red-100 text-[#DC2626] border-[#FCA5A5]'
      : navigation.riesgo === 'MEDIO'
      ? 'bg-[#FEF3C7] text-[#D9822B] border-[#FDE68A]'
      : 'bg-[#DCFCE7] text-[#16A34A] border-[#86EFAC]';

  return (
    <div className="px-5 py-6 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopGuidanceLoop(false);
              navigate('/inicio');
            }}
            className="p-2 -ml-2 rounded-xl text-[#2B5784] hover:bg-[#E7EFF6] touch-target"
            aria-label="Volver al inicio"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <span className="text-[11px] font-black tracking-widest text-[#2B5784] uppercase">
              ASISTENTE
            </span>
            <h1 className="text-xl font-black text-[#1C2B38]">Detección de objetos</h1>
          </div>
        </div>

        <div className="text-right">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
              isOnline
                ? 'bg-[#DCFCE7] text-[#16A34A] border-[#86EFAC]'
                : 'bg-red-100 text-[#DC2626] border-red-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOnline ? 'bg-[#16A34A] animate-pulse' : 'bg-[#DC2626]'
              }`}
            />
            {isOnline ? 'En línea' : 'Sin conexión'}
          </div>
          <p className="text-[11px] font-bold text-[#586B7B] mt-0.5">
            {isGuiding && !isPaused ? 'Guía activa' : 'En espera'} · {formatTime(secondsElapsed)}
          </p>
        </div>
      </div>

      {/* Live Camera Viewfinder */}
      <div className="bg-[#1C2B38] rounded-3xl overflow-hidden text-white shadow-lg relative min-h-[195px] flex flex-col justify-between border-2 border-[#2B5784]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div className="relative z-10 p-3 flex justify-between items-center text-[11px] font-bold">
          <span className="bg-black/65 backdrop-blur-xs px-2.5 py-1 rounded-full">
            {!cameraReady ? 'Iniciando cámara...' : 'Cámara en vivo'}
          </span>
          <span
            className={`bg-black/65 backdrop-blur-xs px-2.5 py-1 rounded-full ${
              !isOnline
                ? 'text-red-300'
                : isAnalyzing
                ? 'text-amber-300'
                : isGuiding && !isPaused
                ? 'text-emerald-400'
                : 'text-slate-300'
            }`}
          >
            {!isOnline
              ? '● Bloqueado (Sin red)'
              : isAnalyzing
              ? '● Analizando ruta...'
              : isGuiding && !isPaused
              ? '● Gemini IA activa'
              : '○ Listo (Vol+ inicia)'}
          </span>
        </div>

        {!isOnline ? (
          <div className="relative z-10 my-auto mx-auto bg-red-950/90 border border-red-400 rounded-2xl px-4 py-3 text-center max-w-[260px]">
            <WifiOff className="w-6 h-6 text-red-300 mx-auto mb-1" />
            <p className="text-xs font-bold text-red-100">
              No hay conexión a internet. Guía deshabilitada.
            </p>
          </div>
        ) : cameraError ? (
          <div className="relative z-10 my-auto mx-auto bg-red-950/90 border border-red-400 rounded-2xl px-4 py-3 text-center max-w-[260px]">
            <p className="text-xs font-bold text-red-100">{cameraError}</p>
          </div>
        ) : null}

        <div className="relative z-10 bg-black/70 px-3 py-2 text-[11px] text-slate-200 font-semibold flex justify-between">
          <span>Subir Vol: Iniciar guía</span>
          <span>Bajar Vol: Detener</span>
        </div>
      </div>

      {/* 3 Sectors Grid (Izquierda | Centro | Derecha) */}
      <div className="grid grid-cols-3 gap-2">
        {[
          {
            title: 'Izquierda',
            sector: navigation.sector_izquierdo,
            recommended: navigation.accion_recomendada === 'IZQUIERDA',
          },
          {
            title: 'Centro',
            sector: navigation.sector_centro,
            recommended: navigation.accion_recomendada === 'RECTO',
          },
          {
            title: 'Derecha',
            sector: navigation.sector_derecho,
            recommended: navigation.accion_recomendada === 'DERECHA',
          },
        ].map(({ title, sector, recommended }) => {
          const distLabel = formatMeters(sector.distancia_m);
          return (
            <div
              key={title}
              className={`rounded-2xl p-2.5 flex flex-col justify-between items-center text-center min-h-[104px] ${getSectorCardStyle(
                sector.estado,
                recommended
              )}`}
            >
              <span className="text-[11px] font-black uppercase tracking-wide">{title}</span>
              <div className="my-auto">
                <p className="text-xs font-extrabold leading-tight">
                  {recommended && sector.estado === 'libre' ? '▲ Ir por aquí' : sector.etiqueta}
                </p>
                {distLabel && <p className="text-[11px] font-bold mt-0.5">{distLabel}</p>}
              </div>
              <span className="text-[10px] font-semibold opacity-85">{sector.detalle}</span>
            </div>
          );
        })}
      </div>

      {/* High Risk Alert Banner (Solo cuando Gemini detecta peligro real) */}
      {highRiskAlertText && isOnline && (
        <div className="bg-red-50 border-2 border-[#DC2626] rounded-2xl p-3 flex items-center gap-3">
          <AlertOctagon className="w-6 h-6 text-[#DC2626] shrink-0 animate-pulse" />
          <p className="text-xs font-black text-[#991B1B]">{highRiskAlertText}</p>
        </div>
      )}

      {/* Spoken Guidance Box */}
      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            INDICACIÓN
          </span>
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${riskBadgeStyle}`}>
            RIESGO {navigation.riesgo}
          </span>
        </div>

        <p className="text-base font-bold text-[#1C2B38] leading-snug">
          {isOnline ? navigation.indicacion_hablada : 'No hay conexión a internet.'}
        </p>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#586B7B] pt-1">
          <Volume2
            className={`w-4 h-4 text-[#2B5784] ${
              isGuiding && !isPaused && isOnline ? 'animate-pulse' : 'opacity-40'
            }`}
          />
          <span>
            {!isOnline
              ? 'Sin conexión · Guía bloqueada'
              : isGuiding && !isPaused
              ? 'Indicando ruta en vivo · Gemini API'
              : 'En pausa · Presiona Subir Volumen para guiar'}
          </span>
        </div>
      </div>

      {/* Action Buttons: Repetir & Pausar guía (Desactivados sin internet) */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleRepeat}
          disabled={!isOnline}
          onFocus={() => triggerFieldFeedback('Repetir indicación hablada')}
          className="bg-white hover:bg-[#E7EFF6] disabled:opacity-45 disabled:cursor-not-allowed border-2 border-[#2B5784] text-[#2B5784] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform"
        >
          <Volume2 className="w-5 h-5" />
          Repetir
        </button>

        <button
          type="button"
          onClick={handleTogglePause}
          disabled={!isOnline}
          onFocus={() =>
            triggerFieldFeedback(isGuiding && !isPaused ? 'Pausar guía' : 'Reanudar guía')
          }
          className={`border-2 font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform disabled:opacity-45 disabled:cursor-not-allowed ${
            !isGuiding || isPaused
              ? 'bg-[#16A34A] border-[#16A34A] text-white hover:bg-emerald-700'
              : 'bg-white border-[#D8D2C2] text-[#1C2B38] hover:bg-gray-100'
          }`}
        >
          {!isGuiding || isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
          {!isGuiding || isPaused ? 'Reanudar' : 'Pausar guía'}
        </button>
      </div>
    </div>
  );
};
