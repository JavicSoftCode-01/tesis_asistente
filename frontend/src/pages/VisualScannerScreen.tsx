import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Eye,
  Volume2,
  Pause,
  RotateCcw,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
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
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';

type ScannerTab = 'text' | 'object';
type SpeechPlaybackStatus = 'idle' | 'playing' | 'paused' | 'completed';

interface TabSpeechState {
  text: string;
  chunks: string[];
  index: number;
  status: SpeechPlaybackStatus;
}

const MAX_WORDS_PER_CHUNK = 5;

function splitSpeechChunks(rawText: string): string[] {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const sentences = normalized
    .split(/(?<=[.!?;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(' ').filter(Boolean);
    if (words.length <= MAX_WORDS_PER_CHUNK + 1) {
      chunks.push(sentence);
      continue;
    }
    for (let i = 0; i < words.length; i += MAX_WORDS_PER_CHUNK) {
      chunks.push(words.slice(i, i + MAX_WORDS_PER_CHUNK).join(' '));
    }
  }
  return chunks;
}

const createInitialSpeechState = (text: string): TabSpeechState => ({
  text,
  chunks: splitSpeechChunks(text),
  index: 0,
  status: 'idle',
});

export const VisualScannerScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  const { contar: contarDocumento } = useRegistroSeccion('ESCANER', 'documentos'); // CU16
  const { showToast } = useToast();
  // Historial: una sesión mientras esta pantalla está abierta (solo la cantidad de lecturas,
  // nunca la foto ni el texto leído)
  const { countOperation, markOffline } = useSessionTracker('ESCANER_VISUAL');

  const [activeTab, setActiveTab] = useState<ScannerTab>('text');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLocalAiMode, setIsLocalAiMode] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [recognizedText, setRecognizedText] = useState(
    'Presiona el botón de subir volumen para leer el texto frente a ti.'
  );
  const [describedObject, setDescribedObject] = useState(
    'Presiona el botón de subir volumen para describir el objeto frente a ti.'
  );

  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const announcedCameraRef = useRef(false);
  const activeTabRef = useRef<ScannerTab>(activeTab);
  const isProcessingRef = useRef(false);
  const isLocalAiModeRef = useRef(false);
  const isAnnouncingToastRef = useRef(false);
  const isGreetingRef = useRef(false);
  const isMountedRef = useRef(true);
  const isStartingCameraRef = useRef(false);
  const speechRunIdRef = useRef(0);
  const playingTabRef = useRef<ScannerTab | null>(null);
  const speechStateRef = useRef<Record<ScannerTab, TabSpeechState>>({
    text: createInitialSpeechState('Presiona el botón de subir volumen para leer el texto frente a ti.'),
    object: createInitialSpeechState('Presiona el botón de subir volumen para describir el objeto frente a ti.'),
  });

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);

  useEffect(() => {
    isLocalAiModeRef.current = isLocalAiMode;
    // Historial: usar el modelo local (sin internet) deja la sesión como "Sin conexión"
    if (isLocalAiMode) markOffline();
  }, [isLocalAiMode, markOffline]);

  /**
   * Activa el Modo de IA Local mostrando el Toast y esperando a que termine
   * completamente de hablar más una pausa de 1.2 segundos antes de permitir capturas.
   */
  const activateLocalAiModeWithToast = useCallback(
    async (reason: 'offline' | 'cloud_unavailable' = 'offline') => {
      // Nunca interrumpir la locución inicial, otra notificación activa o si el usuario salió de la app a otra aplicación
      if (
        isLocalAiModeRef.current ||
        isAnnouncingToastRef.current ||
        isGreetingRef.current ||
        (typeof document !== 'undefined' && document.visibilityState !== 'visible')
      ) {
        return;
      }

      setIsLocalAiMode(true);
      isLocalAiModeRef.current = true;
      isAnnouncingToastRef.current = true;

      const toastMessage =
        reason === 'cloud_unavailable'
          ? 'Servicio de IA en la nube temporalmente saturado. Se usará el modelo local. Presiona el botón de subir volumen para tomar la foto.'
          : 'Sin conexión a internet. Se entrará en ejecución modelo de IA local. Presiona el botón de subir volumen para tomar la foto.';

      showToast(toastMessage, 'warning', { speak: false, duration: 6500 });

      try {
        await globalVoiceEngine.speak(toastMessage);
        // Breve espacio de silencio después de terminar de hablar la notificación
        await new Promise((resolve) => setTimeout(resolve, 1200));
      } finally {
        isAnnouncingToastRef.current = false;
      }
    },
    [showToast]
  );

  const pauseActiveSpeech = useCallback(async () => {
    speechRunIdRef.current += 1;
    const playingTab = playingTabRef.current;
    if (playingTab) {
      const prev = speechStateRef.current[playingTab];
      if (prev.status === 'playing') {
        speechStateRef.current[playingTab] = {
          ...prev,
          status: prev.index >= prev.chunks.length ? 'completed' : 'paused',
        };
      }
      playingTabRef.current = null;
    }
    setIsPlaying(false);
    await HardwareControls.stopSpeaking().catch(() => {});
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakFromIndex = useCallback(
    async (tab: ScannerTab, fullText: string, startIndex: number) => {
      const normalized = fullText.trim();
      if (!normalized) return;

      const existing = speechStateRef.current[tab];
      const chunks =
        existing.text === normalized && existing.chunks.length > 0
          ? existing.chunks
          : splitSpeechChunks(normalized);
      if (chunks.length === 0) return;

      const safeStart = Math.max(0, Math.min(startIndex, chunks.length - 1));
      const myRunId = ++speechRunIdRef.current;
      playingTabRef.current = tab;
      speechStateRef.current[tab] = {
        text: normalized,
        chunks,
        index: safeStart,
        status: 'playing',
      };
      setIsPlaying(true);

      for (let i = safeStart; i < chunks.length; i++) {
        if (
          speechRunIdRef.current !== myRunId ||
          !isMountedRef.current ||
          (typeof document !== 'undefined' && document.visibilityState !== 'visible')
        ) {
          if (speechRunIdRef.current === myRunId) {
            speechStateRef.current[tab] = {
              ...speechStateRef.current[tab],
              index: i,
              status: 'paused',
            };
            playingTabRef.current = null;
            setIsPlaying(false);
          }
          return;
        }

        speechStateRef.current[tab].index = i;
        await globalVoiceEngine.speak(chunks[i]);

        // Crucial: abort immediately without advancing cursor if stopSpeaking() fired via Pausar/minimize
        if (speechRunIdRef.current !== myRunId || !isMountedRef.current) {
          return;
        }
        speechStateRef.current[tab].index = i + 1;
      }

      if (speechRunIdRef.current === myRunId && isMountedRef.current) {
        speechStateRef.current[tab] = {
          ...speechStateRef.current[tab],
          index: chunks.length,
          status: 'completed',
        };
        playingTabRef.current = null;
        setIsPlaying(false);
      }
    },
    []
  );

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
    setCameraReady(false);
  }, []);

  const startCameraStream = useCallback(async () => {
    if (!isMountedRef.current || isStartingCameraRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

    // Si el stream actual sigue vivo, solo re-enlazar reproducción al volver al primer plano
    const hasLiveTrack = streamRef.current
      ?.getVideoTracks()
      .some((t) => t.readyState === 'live');
    if (hasLiveTrack && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      await videoRef.current.play().catch(() => {});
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
        throw new Error('Cámara en vivo no soportada en este navegador.');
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

      // Recuperación automática si Android revoca el track de cámara tras suspensión o bloqueo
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

      setCameraReady(true);

      if (!announcedCameraRef.current) {
        announcedCameraRef.current = true;
        if (
          isMountedRef.current &&
          (typeof document === 'undefined' || document.visibilityState === 'visible')
        ) {
          try {
            const net = await HardwareControls.checkInternetStatus();
            if (!net.online || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
              setIsLocalAiMode(true);
              isLocalAiModeRef.current = true;
            }
          } catch {}
        }
      }
    } catch (err: any) {
      isGreetingRef.current = false;
      console.error('Error al iniciar cámara en vivo:', err);
      reportarErrorCamara('Escáner visual', err);
      if (isMountedRef.current) {
        setCameraError('No se pudo abrir la cámara en tiempo real. Verifica los permisos.');
      }
    } finally {
      isStartingCameraRef.current = false;
    }
  }, [stopCameraStream]);

  // Monitoreo de red y recuperación automática de cámara/voz al salir y volver a la app
  useEffect(() => {
    isMountedRef.current = true;

    const handleOnline = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const net = await HardwareControls.checkInternetStatus();
        if (net.online && isLocalAiModeRef.current) {
          setIsLocalAiMode(false);
          isLocalAiModeRef.current = false;
        }
      } catch {}
    };

    const handleOffline = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      setIsLocalAiMode(true);
      isLocalAiModeRef.current = true;
    };

    const handleVisibilityChange = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        await pauseActiveSpeech();
        stopCameraStream();
      } else {
        await handleOnline();
        await startCameraStream();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    void startCameraStream();

    return () => {
      isMountedRef.current = false;
      isGreetingRef.current = false;
      speechRunIdRef.current += 1;
      playingTabRef.current = null;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopCameraStream();
      HardwareControls.stopSpeaking().catch(() => {});
    };
  }, [pauseActiveSpeech, startCameraStream, stopCameraStream]);

  // Extraer EXACTAMENTE el área visible del contenedor grande de la cámara (compensando object-cover)
  const captureVideoFrameBase64 = (): string | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const vw = video.videoWidth;
    const vh = video.videoHeight;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    const container = viewfinderRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const containerAspect = rect.width / rect.height;
        const videoAspect = vw / vh;

        if (videoAspect > containerAspect) {
          // El sensor de cámara es más ancho que el cuadro visible -> recortar bordes izquierdo/derecho ocultos
          sw = Math.round(vh * containerAspect);
          sx = Math.round((vw - sw) / 2);
        } else if (videoAspect < containerAspect) {
          // El sensor es más alto (vertical) que el cuadro visible -> recortar franja superior/inferior oculta
          sh = Math.round(vw / containerAspect);
          sy = Math.round((vh - sh) / 2);
        }
      }
    }

    const maxDim = 960;
    let targetW = sw;
    let targetH = sh;

    if (targetW > targetH && targetW > maxDim) {
      targetH = Math.round((targetH * maxDim) / targetW);
      targetW = maxDim;
    } else if (targetH >= targetW && targetH > maxDim) {
      targetW = Math.round((targetW * maxDim) / targetH);
      targetH = maxDim;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.85);
  };

  const presentCaptureResult = useCallback(
    async (currentMode: ScannerTab, resultText: string) => {
      contarDocumento();
      if (currentMode === 'text') {
        setRecognizedText(resultText);
      } else {
        setDescribedObject(resultText);
      }
      speechStateRef.current[currentMode] = createInitialSpeechState(resultText);

      // Apagar indicador amarillo de "Analizando con IA..." antes de iniciar la lectura en voz alta
      setIsProcessing(false);
      isProcessingRef.current = false;

      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        await speakFromIndex(currentMode, resultText, 0);
      }
    },
    [speakFromIndex, contarDocumento]
  );

  const executeLocalPhoneAiCapture = useCallback(
    async (frameBase64: string, currentMode: ScannerTab) => {
      try {
        await globalVoiceEngine.speak('Analizando con modelo local...');
        const offlineRes = await HardwareControls.analyzeImageOffline({
          imageBase64: frameBase64,
          mode: currentMode,
        });

        const resultText =
          offlineRes?.text?.trim() ||
          (currentMode === 'text'
            ? 'No se detectó ningún texto frente a la cámara.'
            : 'No se pudo identificar el objeto con claridad. Acerca un poco más la cámara.');

        countOperation(true); // lectura con modelo local (sin internet)
        await presentCaptureResult(currentMode, resultText);
      } catch (localErr) {
        setIsProcessing(false);
        isProcessingRef.current = false;
        console.error('Error en ejecución de modelo IA local:', localErr);
        showToast('No se pudo procesar la foto con el modelo local. Intenta de nuevo.', 'error');
      }
    },
    [countOperation, presentCaptureResult, showToast]
  );

  // Procesar captura hacia Gemini API (o Modelo de IA Local en el teléfono cuando no hay internet)
  const handleCaptureAndAnalyze = useCallback(async () => {
    // No permitir capturas mientras se procesa una imagen o mientras el Toast está hablando
    if (isProcessingRef.current || isAnnouncingToastRef.current) return;

    const frameBase64 = captureVideoFrameBase64();
    if (!frameBase64) {
      showToast('La cámara aún se está enfocando, intenta de nuevo.', 'warning');
      return;
    }

    await pauseActiveSpeech();
    const currentMode = activeTabRef.current;

    // Si ya está activo el Modo de IA Local, procesar directamente con el modelo dentro del teléfono
    if (isLocalAiModeRef.current) {
      setIsProcessing(true);
      isProcessingRef.current = true;
      globalVoiceEngine.triggerHapticVibration(90);
      await globalVoiceEngine.playSoftBeep(880, 120);
      try {
        await executeLocalPhoneAiCapture(frameBase64, currentMode);
      } finally {
        setIsProcessing(false);
        isProcessingRef.current = false;
      }
      return;
    }

    // Verificación rápida de red antes de enviar fotograma a la nube
    const netStatus = await HardwareControls.checkInternetStatus();
    if (!netStatus.online || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      globalVoiceEngine.triggerHapticVibration(90);
      await activateLocalAiModeWithToast();
      return;
    }

    setIsProcessing(true);
    isProcessingRef.current = true;

    globalVoiceEngine.triggerHapticVibration(90);
    await globalVoiceEngine.playSoftBeep(880, 120);

    const endpointPath =
      currentMode === 'text' ? '/api/vision/ocr-scan' : '/api/vision/describe';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 28000);

    try {
      await globalVoiceEngine.speak('Analizando imagen...');

      const res = await fetchWithApiFallback(endpointPath, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imagen_base64: frameBase64,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        throw new Error('INVALID_JSON_RESPONSE');
      }

      if (res.ok && data?.texto_o_descripcion && !data?.fallback_local_required) {
        const resultText = String(data.texto_o_descripcion).trim();

        if (data?.uso_modelo_respaldo) {
          showToast('Procesado con modelo de respaldo por alta demanda.', 'info', {
            speak: false,
          });
        }

        countOperation(); // lectura con IA en la nube
        await presentCaptureResult(currentMode, resultText);
      } else {
        setIsProcessing(false);
        isProcessingRef.current = false;
        // El servidor respondió pero todos los modelos en la nube fallaron -> aclarar que es saturación cloud
        await activateLocalAiModeWithToast('cloud_unavailable');
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      setIsProcessing(false);
      isProcessingRef.current = false;
      console.error('Error al consultar servicio de visión en la nube:', err);
      const stillOnline = await HardwareControls.checkInternetStatus()
        .then((s) => s.online)
        .catch(() => typeof navigator === 'undefined' || navigator.onLine !== false);
      await activateLocalAiModeWithToast(stillOnline ? 'cloud_unavailable' : 'offline');
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  }, [activateLocalAiModeWithToast, countOperation, executeLocalPhoneAiCapture, pauseActiveSpeech, presentCaptureResult, showToast]);

  // Suscripción al botón físico de Subir Volumen (KEYCODE_VOLUME_UP)
  useEffect(() => {
    const unsubscribe = subscribeToVolumeKeys((key) => {
      if (key === 'UP') {
        handleCaptureAndAnalyze();
      }
    });
    return () => unsubscribe();
  }, [handleCaptureAndAnalyze]);

  const currentResult = activeTab === 'text' ? recognizedText : describedObject;
  // Al entrar se lee el texto en negrita de la tarjeta de la pestaña activa; al cambiar de
  // pestaña se corta la voz en curso y se lee el de la pestaña nueva (clave = pestaña).
  useLecturaAutomatica(currentResult, true, activeTab);

  const handleTabSwitch = (nextTab: ScannerTab) => {
    if (nextTab !== activeTabRef.current) {
      void pauseActiveSpeech();
      activeTabRef.current = nextTab;
      setActiveTab(nextTab);
    }
    triggerFieldFeedback(nextTab === 'text' ? 'Leer texto' : 'Describir objeto');
  };

  const handleRead = async () => {
    const tab = activeTabRef.current;
    let state = speechStateRef.current[tab];
    if (state.text !== currentResult.trim()) {
      state = createInitialSpeechState(currentResult);
      speechStateRef.current[tab] = state;
    }

    if (state.status === 'playing') return;

    if (state.status === 'completed') {
      speechRunIdRef.current += 1;
      playingTabRef.current = null;
      setIsPlaying(false);
      showToast(
        'Esta lectura ya fue terminada. Si quieres volver a escucharla, presiona el botón Repetir.',
        'info'
      );
      return;
    }

    const startIdx = state.status === 'paused' ? state.index : 0;
    await speakFromIndex(tab, currentResult, startIdx);
  };

  const handlePause = async () => {
    await pauseActiveSpeech();
  };

  const handleRepeat = async () => {
    const tab = activeTabRef.current;
    await pauseActiveSpeech();
    speechStateRef.current[tab] = createInitialSpeechState(currentResult);
    await speakFromIndex(tab, currentResult, 0);
  };

  return (
    <div className="px-5 py-6 space-y-5">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/inicio')}
            className="p-2 -ml-2 rounded-xl text-[#2B5784] hover:bg-[#E7EFF6] touch-target"
            aria-label="Volver al inicio"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <span className="text-[11px] font-black tracking-widest text-[#2B5784] uppercase">
              ASISTENTE
            </span>
            <h1 className="text-xl font-black text-[#1C2B38]">Escáner visual</h1>
          </div>
        </div>
      </div>

      {/* Tabs: Leer texto vs Describir objeto (Silenciadas para TalkBack, iconos w-5 h-5) */}
      <div className="grid grid-cols-2 p-1.5 bg-[#ECE8DD] rounded-2xl border border-[#D8D2C2]">
        <button
          type="button"
          onClick={() => handleTabSwitch('text')}
          className={`py-3 px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 touch-target transition-all cursor-pointer ${
            activeTab === 'text'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <FileText className="w-5 h-5 shrink-0" />
          Leer texto
        </button>

        <button
          type="button"
          onClick={() => handleTabSwitch('object')}
          className={`py-3 px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 touch-target transition-all cursor-pointer ${
            activeTab === 'object'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <Eye className="w-5 h-5 shrink-0" />
          Describir objeto
        </button>
      </div>

      {/* Live Camera Viewfinder */}
      <div
        ref={viewfinderRef}
        className="bg-[#1C2B38] rounded-3xl overflow-hidden text-white shadow-lg relative min-h-[240px] flex flex-col justify-between border-2 border-[#2B5784]"
      >
        {/* Real-time Video Element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Overlay UI */}
        <div className="relative z-10 p-4 flex justify-between items-center text-xs font-bold">
          <span className="bg-black/65 backdrop-blur-xs px-3 py-1 rounded-full text-white">
            {activeTab === 'text' ? 'Encuadre OCR' : 'Encuadre de objetos'}
          </span>
          <span
            className={`bg-black/65 backdrop-blur-xs px-3 py-1 rounded-full font-bold ${
              !cameraReady
                ? 'text-slate-300'
                : isLocalAiMode
                ? 'text-amber-300'
                : 'text-emerald-400'
            }`}
          >
            {!cameraReady
              ? '○ Iniciando...'
              : isLocalAiMode
              ? '● IA Local Activa'
              : '● IA Activa'}
          </span>
        </div>

        {/* Center Processing / Error Overlay (Sin recuadro verde restrictivo: todo el visor es el área de captura) */}
        <div className="relative z-10 my-auto mx-auto p-4 text-center">
          {isProcessing ? (
            <div className="bg-black/75 backdrop-blur-xs border-2 border-amber-400 rounded-2xl px-5 py-4 flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
              <p className="text-sm font-bold text-amber-300">Analizando con IA...</p>
            </div>
          ) : cameraError ? (
            <div className="bg-red-950/85 border border-red-400 rounded-2xl px-4 py-3 max-w-[260px]">
              <p className="text-xs font-bold text-red-200">{cameraError}</p>
            </div>
          ) : null}
        </div>

        {/* Bottom Instruction Bar inside Camera */}
        <div className="relative z-10 bg-black/70 px-4 py-2.5 text-[11px] text-slate-200 text-center font-semibold flex items-center justify-between gap-2">
          <span>Presiona Subir Volumen para capturar</span>
          <button
            type="button"
            onClick={handleCaptureAndAnalyze}
            disabled={isProcessing || !cameraReady}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold px-3 py-1 rounded-lg text-xs cursor-pointer"
          >
            Capturar
          </button>
        </div>
      </div>

      {/* Content Result Card */}
      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-2">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          {activeTab === 'text' ? 'TEXTO LEÍDO' : 'OBJETO DESCRITO'}
        </span>

        <p className="text-base font-extrabold text-[#1C2B38] leading-snug">
          {currentResult}
        </p>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#586B7B] pt-2 border-t border-slate-100">
          <Volume2
            className={`w-4 h-4 text-[#2B5784] ${isPlaying ? 'animate-pulse' : 'opacity-40'}`}
          />
          <span>
            {isProcessing
              ? 'Procesando captura...'
              : isPlaying
              ? 'Lectura en voz alta activa'
              : 'Listo (Usa Subir Volumen para nueva captura)'}
          </span>
        </div>
      </div>

      {/* Action Controls: Leer | Pausar | Repetir */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={handleRead}
          disabled={isProcessing}
          onFocus={() => triggerFieldFeedback('Leer')}
          className="bg-[#2B5784] hover:bg-[#1E3E5F] disabled:opacity-50 text-white font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <Volume2 className="w-4 h-4" />
          Leer
        </button>

        <button
          type="button"
          onClick={handlePause}
          onFocus={() => triggerFieldFeedback('Pausar')}
          className="bg-white hover:bg-gray-100 border-2 border-[#D8D2C2] text-[#1C2B38] font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <Pause className="w-4 h-4" />
          Pausar
        </button>

        <button
          type="button"
          onClick={handleRepeat}
          disabled={isProcessing}
          onFocus={() => triggerFieldFeedback('Repetir')}
          className="bg-white hover:bg-[#E7EFF6] disabled:opacity-50 border-2 border-[#2B5784] text-[#2B5784] font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          Repetir
        </button>
      </div>
    </div>
  );
};
