import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Eye, Volume2, Pause, RotateCcw, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const VisualScannerScreen: React.FC = () => {
  const navigate = useNavigate();
  const { speakAnnouncement, triggerFieldFeedback } = useApp();

  const [activeTab, setActiveTab] = useState<'text' | 'object'>('text');
  const [isPlaying, setIsPlaying] = useState(true);

  const recognizedText = 'Salida de emergencia';
  const describedObject = 'Un extintor rojo a la derecha del letrero.';

  const handleRead = () => {
    setIsPlaying(true);
    const content = activeTab === 'text' ? recognizedText : describedObject;
    speakAnnouncement(content);
  };

  const handlePause = () => {
    setIsPlaying(false);
    speakAnnouncement('Lectura pausada');
  };

  const handleRepeat = () => {
    setIsPlaying(true);
    const content = activeTab === 'text' ? recognizedText : describedObject;
    speakAnnouncement(content);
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
            <h1 className="text-xl font-black text-[#1C2B38]">Escáner visual</h1>
          </div>
        </div>
      </div>

      {/* Tabs: Leer texto vs Describir objeto */}
      <div className="grid grid-cols-2 p-1.5 bg-[#ECE8DD] rounded-2xl border border-[#D8D2C2]">
        <button
          onClick={() => {
            setActiveTab('text');
            speakAnnouncement('Modo leer texto activado');
          }}
          className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
            activeTab === 'text'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <FileText className="w-4 h-4" />
          Leer texto
        </button>

        <button
          onClick={() => {
            setActiveTab('object');
            speakAnnouncement('Modo describir objeto activado');
          }}
          className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
            activeTab === 'object'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <Eye className="w-4 h-4" />
          Describir objeto
        </button>
      </div>

      {/* Camera Viewfinder Preview */}
      <div className="bg-[#1C2B38] rounded-3xl p-5 text-white shadow-lg relative min-h-[200px] flex flex-col justify-between overflow-hidden border border-[#2B5784]">
        <div className="flex justify-between items-center text-xs font-bold text-slate-300">
          <span className="bg-slate-700/80 px-2.5 py-0.5 rounded-full">
            {activeTab === 'text' ? 'Encuadre OCR' : 'Encuadre de objetos'}
          </span>
          <span className="text-emerald-400 font-bold">● En vivo</span>
        </div>

        {/* Highlight target box */}
        <div className="my-auto mx-auto border-2 border-dashed border-emerald-400 bg-emerald-500/10 rounded-2xl p-4 text-center max-w-[240px]">
          {activeTab === 'text' ? (
            <p className="text-lg font-black tracking-wider uppercase text-emerald-300">
              SALIDA DE EMERGENCIA
            </p>
          ) : (
            <div>
              <p className="text-sm font-bold text-red-300 uppercase">Extintor</p>
              <p className="text-xs text-slate-300 mt-1">Ubicado en pared derecha</p>
            </div>
          )}
        </div>

        <div className="text-[11px] text-slate-400 text-center">
          Apunta la cámara al texto u objeto que deseas analizar
        </div>
      </div>

      {/* Content Result Card */}
      <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-2">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          {activeTab === 'text' ? 'TEXTO LEÍDO' : 'OBJETO DESCRITO'}
        </span>

        <p className="text-xl font-extrabold text-[#1C2B38]">
          {activeTab === 'text' ? `«${recognizedText}»` : describedObject}
        </p>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#586B7B] pt-2 border-t border-slate-100">
          <Volume2 className={`w-4 h-4 text-[#2B5784] ${isPlaying ? 'animate-pulse' : 'opacity-40'}`} />
          <span>{isPlaying ? 'Lectura en voz alta activa' : 'Lectura en pausa'}</span>
        </div>
      </div>

      {/* Action Controls: Leer | Pausar | Repetir */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          onClick={handleRead}
          onFocus={() => triggerFieldFeedback('Leer')}
          className="bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <Volume2 className="w-4 h-4" />
          Leer
        </button>

        <button
          onClick={handlePause}
          onFocus={() => triggerFieldFeedback('Pausar')}
          className="bg-white hover:bg-gray-100 border-2 border-[#D8D2C2] text-[#1C2B38] font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <Pause className="w-4 h-4" />
          Pausar
        </button>

        <button
          onClick={handleRepeat}
          onFocus={() => triggerFieldFeedback('Repetir')}
          className="bg-white hover:bg-[#E7EFF6] border-2 border-[#2B5784] text-[#2B5784] font-bold py-3.5 rounded-2xl shadow-xs flex items-center justify-center gap-1.5 touch-target cursor-pointer active:scale-95 transition-transform text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          Repetir
        </button>
      </div>
    </div>
  );
};
