import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, ScanText, Mic, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTextoInicio } from '../core/voice/textosPantalla';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';

export const HomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { userName, wakeWord, triggerFieldFeedback } = useApp();
  // Al entrar o volver a Inicio: saludo, opciones y menú (no lee "En línea" ni la palabra de activación)
  useLecturaAutomatica(getTextoInicio({ userName }));

  return (
    <div className="px-5 py-6 space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#D8D2C2] pb-4">
        <div>
          <span className="text-xs font-black tracking-widest text-[#2B5784] uppercase">
            ASISTENTE
          </span>
          <h1 className="text-2xl font-black text-[#1C2B38] mt-0.5">
            Hola, {userName}
          </h1>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse" />
            En línea
          </span>
          <span className="text-[11px] font-semibold text-[#586B7B] bg-[#ECE8DD] px-2.5 py-0.5 rounded-full">
            Di «{wakeWord}»
          </span>
        </div>
      </div>

      {/* Section Subtitle */}
      <div>
        <h2 className="text-lg font-bold text-[#1C2B38]">¿Qué quieres hacer?</h2>
      </div>

      {/* Main Action Cards Grid */}
      <div className="space-y-4">
        {/* Card 1: Detección de objetos / Guía del camino */}
        <button
          onClick={() => navigate('/deteccion')}
          onFocus={() => triggerFieldFeedback('Guía del camino y detección de objetos')}
          className="w-full text-left bg-white hover:bg-slate-50 border-2 border-[#D8D2C2] hover:border-[#2B5784] rounded-2xl p-5 shadow-xs transition-all active:scale-[0.98] cursor-pointer touch-target flex items-start gap-4"
        >
          <div className="w-13 h-13 rounded-2xl bg-[#E7EFF6] flex items-center justify-center shrink-0 border border-[#2B5784]/20 text-[#2B5784]">
            <Compass className="w-7 h-7" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-black text-[#2B5784]">Detección de objetos</h3>
            <p className="text-xs font-semibold text-[#586B7B] mt-1 leading-relaxed">
              Te guía el camino y te dice qué obstáculos u objetos hay a tu alrededor.
            </p>
          </div>
        </button>

        {/* Card 2: Escáner visual */}
        <button
          onClick={() => navigate('/escaner')}
          onFocus={() => triggerFieldFeedback('Escáner visual, lee textos y describe objetos')}
          className="w-full text-left bg-white hover:bg-slate-50 border-2 border-[#D8D2C2] hover:border-[#2B5784] rounded-2xl p-5 shadow-xs transition-all active:scale-[0.98] cursor-pointer touch-target flex items-start gap-4"
        >
          <div className="w-13 h-13 rounded-2xl bg-[#FEF3C7] flex items-center justify-center shrink-0 border border-[#D9822B]/20 text-[#D9822B]">
            <ScanText className="w-7 h-7" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-black text-[#1C2B38]">Escáner visual</h3>
            <p className="text-xs font-semibold text-[#586B7B] mt-1 leading-relaxed">
              Lee textos de carteles y documentos, y describe objetos detallados.
            </p>
          </div>
        </button>

        {/* Card 3: Práctica de voz */}
        <button
          onClick={() => navigate('/practica-voz')}
          onFocus={() => triggerFieldFeedback('Práctica de comandos por voz')}
          className="w-full text-left bg-white hover:bg-slate-50 border-2 border-[#D8D2C2] hover:border-[#2B5784] rounded-2xl p-5 shadow-xs transition-all active:scale-[0.98] cursor-pointer touch-target flex items-start gap-4"
        >
          <div className="w-13 h-13 rounded-2xl bg-[#E7EFF6] flex items-center justify-center shrink-0 border border-[#2B5784]/20 text-[#2B5784]">
            <Mic className="w-7 h-7" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-black text-[#1C2B38]">Práctica de voz</h3>
            <p className="text-xs font-semibold text-[#586B7B] mt-1 leading-relaxed">
              Prueba la voz y aprende los comandos disponibles paso a paso.
            </p>
          </div>
        </button>
      </div>

      {/* Emergency Button at the End of Home */}
      <div className="pt-2">
        <button
          onClick={() => navigate('/sos')}
          onFocus={() => triggerFieldFeedback('Botón de emergencia SOS')}
          className="w-full bg-[#F1A68E] hover:bg-[#E59379] border-2 border-[#D94834] rounded-2xl p-5 text-left shadow-md active:scale-[0.98] transition-all cursor-pointer touch-target flex items-start gap-4"
        >
          <div className="w-13 h-13 rounded-2xl bg-white/80 flex items-center justify-center shrink-0 border border-[#D94834] text-[#D94834]">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#D94834]">Botón de emergencia</h3>
              <span className="text-xs font-black bg-[#D94834] text-white px-2.5 py-0.5 rounded-full">
                SOS
              </span>
            </div>
            <p className="text-xs font-bold text-[#1C2B38] mt-1 leading-relaxed">
              Alerta a tus contactos con tu ubicación GPS exacta en segundos.
            </p>
          </div>
        </button>
      </div>
    </div>
  );
};
