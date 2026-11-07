import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, Pause, Play, AlertOctagon, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ObjectDetectionScreen: React.FC = () => {
  const navigate = useNavigate();
  const { speakAnnouncement, triggerFieldFeedback } = useApp();

  const [isPaused, setIsPaused] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(192); // 03:12
  const [showHighRiskModal, setShowHighRiskModal] = useState(false);

  const indicationText =
    'Hay una silla a la izquierda, a 1,5 m. Camina hacia la derecha.';

  // Session timer ticker
  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused]);

  // Initial speech announcement
  useEffect(() => {
    speakAnnouncement(indicationText);
  }, []);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleRepeat = async () => {
    await speakAnnouncement(indicationText);
  };

  const handleTogglePause = () => {
    const nextState = !isPaused;
    setIsPaused(nextState);
    speakAnnouncement(nextState ? 'Guía pausada' : 'Guía reanudada');
  };

  const handleTriggerHighRiskAlert = () => {
    setShowHighRiskModal(true);
    speakAnnouncement('¡Detente! Escalón hacia abajo justo al frente, a cero coma ocho metros.');
  };

  return (
    <div className="px-5 py-6 space-y-5">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-4">
        <div className="flex items-center gap-3">
          <button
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
            <h1 className="text-xl font-black text-[#1C2B38]">
              Detección de objetos
            </h1>
          </div>
        </div>
        <div className="text-right">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
            En línea
          </div>
          <p className="text-[11px] font-bold text-[#586B7B] mt-0.5">
            Sesión activa · {formatTime(secondsElapsed)}
          </p>
        </div>
      </div>

      {/* 3 Sectors Viewfinder (Izquierda | Centro | Derecha) */}
      <div className="bg-[#1C2B38] rounded-3xl p-4 text-white shadow-lg overflow-hidden border border-[#2B5784]">
        <div className="flex justify-between items-center text-xs font-bold px-2 mb-3 text-[#D8D2C2]">
          <span>SECTOR IZQUIERDO</span>
          <span>SECTOR CENTRO</span>
          <span>SECTOR DERECHO</span>
        </div>

        <div className="grid grid-cols-3 gap-2 min-h-[170px]">
          {/* Sector Izquierda: Silla a 1.5m (Amarillo / Riesgo medio) */}
          <div className="bg-amber-950/40 border-2 border-[#D9822B] rounded-2xl p-3 flex flex-col justify-between items-center text-center">
            <span className="text-xs font-bold text-[#FEF3C7] bg-[#D9822B]/40 px-2 py-0.5 rounded-full">
              Izquierda
            </span>
            <div className="my-auto">
              <p className="text-sm font-extrabold text-[#FCD34D]">Silla</p>
              <p className="text-xs font-semibold text-amber-200">1,5 m</p>
            </div>
            <span className="text-[10px] font-bold text-amber-300">Riesgo medio</span>
          </div>

          {/* Sector Centro: Persona a 3m */}
          <div className="bg-slate-800/60 border-2 border-slate-600 rounded-2xl p-3 flex flex-col justify-between items-center text-center">
            <span className="text-xs font-bold text-slate-300 bg-slate-700/60 px-2 py-0.5 rounded-full">
              Centro
            </span>
            <div className="my-auto">
              <p className="text-sm font-extrabold text-white">Persona</p>
              <p className="text-xs font-semibold text-slate-300">3 m</p>
            </div>
            <span className="text-[10px] font-medium text-slate-400">Distancia segura</span>
          </div>

          {/* Sector Derecha: Camino libre (Verde / Recomendado) */}
          <div className="bg-emerald-950/40 border-2 border-[#16A34A] rounded-2xl p-3 flex flex-col justify-between items-center text-center">
            <span className="text-xs font-bold text-[#DCFCE7] bg-[#16A34A]/40 px-2 py-0.5 rounded-full">
              Derecha
            </span>
            <div className="my-auto">
              <p className="text-xs font-black text-[#86EFAC] uppercase tracking-wide">
                ▲ Ir por aquí
              </p>
              <p className="text-xs font-semibold text-emerald-200 mt-1">Camino libre</p>
            </div>
            <span className="text-[10px] font-bold text-emerald-300">Recomendado</span>
          </div>
        </div>

        {/* Live camera simulated feed badge */}
        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-300 px-2 pt-2 border-t border-slate-700">
          <span>Cámara ultra gran angular activa</span>
          <span className="text-emerald-400 font-bold">30 FPS · IA activa</span>
        </div>
      </div>

      {/* Spoken Guidance Box */}
      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            INDICACIÓN
          </span>
          <span className="text-xs font-bold bg-[#FEF3C7] text-[#D9822B] px-2.5 py-0.5 rounded-full border border-[#FDE68A]">
            RIESGO MEDIO
          </span>
        </div>

        <p className="text-base font-bold text-[#1C2B38] leading-snug">
          {indicationText}
        </p>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#586B7B] pt-1">
          <Volume2 className="w-4 h-4 text-[#2B5784] animate-pulse" />
          <span>Indicando ruta… · Vibración activa</span>
        </div>
      </div>

      {/* Action Buttons: Repetir & Pausar */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={handleRepeat}
          onFocus={() => triggerFieldFeedback('Repetir indicación hablada')}
          className="bg-white hover:bg-[#E7EFF6] border-2 border-[#2B5784] text-[#2B5784] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform"
        >
          <Volume2 className="w-5 h-5" />
          Repetir
        </button>

        <button
          onClick={handleTogglePause}
          onFocus={() => triggerFieldFeedback(isPaused ? 'Reanudar guía' : 'Pausar guía')}
          className={`border-2 font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform ${
            isPaused
              ? 'bg-[#16A34A] border-[#16A34A] text-white hover:bg-emerald-700'
              : 'bg-white border-[#D8D2C2] text-[#1C2B38] hover:bg-gray-100'
          }`}
        >
          {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
          {isPaused ? 'Reanudar' : 'Pausar guía'}
        </button>
      </div>

      {/* Simulation Trigger for Obstacle (Page 7 from PDF) */}
      <div className="pt-2">
        <button
          onClick={handleTriggerHighRiskAlert}
          className="w-full text-xs font-bold text-[#D94834] bg-[#FDE8E1] hover:bg-red-200 border border-[#F1A68E] rounded-xl py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer touch-target"
        >
          <AlertOctagon className="w-4 h-4" />
          Simular detección de obstáculo alto riesgo (Escalón)
        </button>
      </div>

      {/* High Risk Modal (Screen 7 of PDF) */}
      {showHighRiskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full border-4 border-[#DC2626] shadow-2xl space-y-4 text-center animate-bounce-short">
            <span className="inline-block bg-red-100 text-[#DC2626] font-black text-xs px-3 py-1 rounded-full uppercase tracking-wider">
              RIESGO ALTO · OBSTÁCULO
            </span>

            <div className="flex justify-center text-red-600">
              <AlertOctagon className="w-16 h-16 animate-pulse" />
            </div>

            <h2 className="text-2xl font-black text-[#DC2626]">¡Detente!</h2>

            <p className="text-base font-bold text-[#1C2B38]">
              Escalón hacia abajo justo al frente, a 0,8 m.
            </p>

            <p className="text-xs font-semibold text-[#586B7B]">
              📳 Vibración fuerte · 🔊 Aviso por voz activo
            </p>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => setShowHighRiskModal(false)}
                className="w-full bg-[#1C2B38] text-white font-bold py-3.5 rounded-2xl touch-target cursor-pointer"
              >
                Entendido
              </button>
              <button
                onClick={() => {
                  setShowHighRiskModal(false);
                  navigate('/sos');
                }}
                className="w-full bg-[#F1A68E] border-2 border-[#D94834] text-[#D94834] font-black py-3.5 rounded-2xl touch-target cursor-pointer"
              >
                Pedir ayuda (SOS)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
