import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Eye,
  Volume2,
  Pause,
  RotateCcw,
  ArrowLeft,
  Camera as CameraIcon,
  Loader2,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';

const BACKEND_BASE_URL = 'http://10.39.207.111:3000';

export const VisualScannerScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'text' | 'object'>('text');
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const announcedCameraRef = useRef(false);
  const activeTabRef = useRef<'text' | 'object'>(activeTab);
  const isProcessingRef = useRef(false);
  const isLocalAiModeRef = useRef(false);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);

  useEffect(() => {
    isLocalAiModeRef.current = isLocalAiMode;
  }, [isLocalAiMode]);

  useEffect(() => {
    const handleOnline = () => {
      setIsLocalAiMode(false);
      isLocalAiModeRef.current = false;
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Iniciar cámara en tiempo real al entrar a la vista
  useEffect(() => {
    let isMounted = true;

    const startCamera = async () => {
      try {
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

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setCameraReady(true);

        if (!announcedCameraRef.current) {
          announcedCameraRef.current = true;
          await globalVoiceEngine.speak(
            'Si quieres capturar lo que está enfrente de ti, presiona el botón de subir volumen.'
          );
        }
      } catch (err: any) {
        console.error('Error al iniciar cámara en vivo:', err);
        if (isMounted) {
          setCameraError('No se pudo abrir la cámara en tiempo real. Verifica los permisos.');
        }
      }
    };

    startCamera();

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      HardwareControls.stopSpeaking().catch(() => {});
    };
  }, []);

  // Extraer el frame actual del elemento <video> como JPEG en Base64
  const captureVideoFrameBase64 = (): string | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const maxDim = 960;
    let width = video.videoWidth;
    let height = video.videoHeight;

    if (width > height && width > maxDim) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else if (height >= width && height > maxDim) {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  };

  const activateLocalAiModeWithToast = useCallback(() => {
    setIsLocalAiMode(true);
    isLocalAiModeRef.current = true;
    showToast(
      'Se entrará en ejecución modelo de IA local. Presiona el botón de subir volumen para tomar la foto.',
      'warning'
    );
  }, [showToast]);

  const executeLocalPhoneAiCapture = useCallback(
    async (frameBase64: string, currentMode: 'text' | 'object') => {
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

        if (currentMode === 'text') {
          setRecognizedText(resultText);
        } else {
          setDescribedObject(resultText);
        }

        setIsPlaying(true);
        await globalVoiceEngine.speak(resultText);
        setIsPlaying(false);
      } catch (localErr) {
        console.error('Error en ejecución de modelo IA local:', localErr);
        showToast('No se pudo procesar la foto con el modelo local. Intenta de nuevo.', 'error');
      }
    },
    [showToast]
  );

  // Procesar captura hacia Gemini API (o Modelo de IA Local en el teléfono cuando no hay internet)
  const handleCaptureAndAnalyze = useCallback(async () => {
    if (isProcessingRef.current) return;

    const frameBase64 = captureVideoFrameBase64();
    if (!frameBase64) {
      showToast('La cámara aún se está enfocando, intenta de nuevo.', 'warning');
      return;
    }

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

    // Si no hay conexión de red en el dispositivo, notificar por Toast hablado y activar Modo IA Local
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      globalVoiceEngine.triggerHapticVibration(90);
      activateLocalAiModeWithToast();
      return;
    }

    setIsProcessing(true);
    isProcessingRef.current = true;

    globalVoiceEngine.triggerHapticVibration(90);
    await globalVoiceEngine.playSoftBeep(880, 120);

    const endpoint =
      currentMode === 'text'
        ? `${BACKEND_BASE_URL}/api/vision/ocr-scan`
        : `${BACKEND_BASE_URL}/api/vision/describe`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);

    try {
      await globalVoiceEngine.speak('Analizando imagen...');

      const res = await fetch(endpoint, {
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
        if (currentMode === 'text') {
          setRecognizedText(resultText);
        } else {
          setDescribedObject(resultText);
        }

        if (data?.uso_modelo_respaldo) {
          showToast('Procesado con modelo de respaldo por alta demanda.', 'info', {
            speak: false,
          });
        }

        setIsPlaying(true);
        await globalVoiceEngine.speak(resultText);
        setIsPlaying(false);
      } else {
        // Fallo de todos los modelos en la nube -> activar Modo de IA Local y avisar con Toast hablado
        activateLocalAiModeWithToast();
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error('Error al consultar servicio de visión en la nube:', err);
      // Sin internet o servidor inalcanzable -> activar Modo de IA Local y avisar con Toast hablado
      activateLocalAiModeWithToast();
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  }, [activateLocalAiModeWithToast, executeLocalPhoneAiCapture, showToast]);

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

  const handleRead = async () => {
    setIsPlaying(true);
    await globalVoiceEngine.speak(currentResult);
    setIsPlaying(false);
  };

  const handlePause = async () => {
    setIsPlaying(false);
    await HardwareControls.stopSpeaking();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleRepeat = async () => {
    await handlePause();
    setIsPlaying(true);
    await globalVoiceEngine.speak(currentResult);
    setIsPlaying(false);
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
          onClick={() => {
            setActiveTab('text');
            triggerFieldFeedback('Leer texto');
          }}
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
          onClick={() => {
            setActiveTab('object');
            triggerFieldFeedback('Describir objeto');
          }}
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
      <div className="bg-[#1C2B38] rounded-3xl overflow-hidden text-white shadow-lg relative min-h-[240px] flex flex-col justify-between border-2 border-[#2B5784]">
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
              isLocalAiMode ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {isLocalAiMode
              ? '● IA Local Activa'
              : cameraReady
              ? '● Cámara en vivo'
              : '○ Iniciando...'}
          </span>
        </div>

        {/* Center Reticle / Processing Indicator */}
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
          ) : (
            <div className="w-48 h-32 border-2 border-dashed border-emerald-400/80 rounded-2xl flex items-center justify-center bg-black/20">
              <CameraIcon className="w-7 h-7 text-emerald-300/80" />
            </div>
          )}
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
