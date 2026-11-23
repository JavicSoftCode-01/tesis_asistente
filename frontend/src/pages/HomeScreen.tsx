import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, ScanText, Mic, AlertTriangle, BookOpen, Square } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PREGUNTA_INICIO, getTextoTutorialInicio } from '../core/voice/textosPantalla';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export const HomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { userName, triggerFieldFeedback } = useApp();
  // Al entrar o volver a Inicio solo se lee la pregunta; el menú completo está en "Tutorial".
  // Al salir de la pantalla el hook corta cualquier voz en curso (también la del tutorial).
  useLecturaAutomatica(PREGUNTA_INICIO);

  const [tutorialSonando, setTutorialSonando] = useState(false);
  // Cada lectura del tutorial recibe un número; si cambia, la lectura vieja ya no toca el estado
  const tutorialIdRef = useRef(0);

  // Botón "Tutorial": lee la explicación completa; si ya está sonando, la detiene
  const handleTutorial = () => {
    const id = ++tutorialIdRef.current;
    if (tutorialSonando) {
      setTutorialSonando(false);
      globalVoiceEngine.stopSpeaking();
      return;
    }
    setTutorialSonando(true);
    void globalVoiceEngine.speak(getTextoTutorialInicio({ userName })).then(() => {
      if (tutorialIdRef.current === id) setTutorialSonando(false);
    });
  };

  return (
    <div className="px-5 py-6 space-y-6">
      {/* Top Header */}
      {/* El saludo ocupa el espacio libre y baja de línea si el nombre es largo;
          la columna derecha (En línea + Tutorial) no se encoge */}
      <div className="flex items-center justify-between gap-4 border-b border-[#D8D2C2] pb-4">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-black tracking-widest text-[#2B5784] uppercase">
            ASISTENTE
          </span>
          <h1 className="text-2xl font-black text-[#1C2B38] mt-0.5 break-words">
            Hola, {userName}
          </h1>
        </div>
        <div className="flex flex-col items-end gap-2.5 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse" />
            En línea
          </span>
          {/* Nombre accesible = texto visible "Tutorial" (Voice Access: "Toca Tutorial").
              Mismos colores que el botón de bocina de ScreenHeader; área táctil mínima de 48 px */}
          <button
            type="button"
            onClick={handleTutorial}
            onFocus={() => triggerFieldFeedback('Tutorial')}
            className={`min-w-12 min-h-12 px-4 rounded-full text-xs font-semibold text-[#1C2B38] flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:bg-[#D4E6F8] active:bg-[#D4E6F8] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5784] focus-visible:ring-offset-2 ${
              tutorialSonando ? 'bg-[#D4E6F8]' : 'bg-[#E3EFFB]'
            }`}
          >
            {tutorialSonando ? (
              <Square className="w-4 h-4 text-[#2B5784]" aria-hidden="true" />
            ) : (
              <BookOpen className="w-4 h-4 text-[#2B5784]" aria-hidden="true" />
            )}
            Tutorial
          </button>
        </div>
      </div>

      {/* Section Subtitle */}
      <div>
        <h2 className="text-lg font-bold text-[#1C2B38]">{PREGUNTA_INICIO}</h2>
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
