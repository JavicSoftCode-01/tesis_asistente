import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { useSessionTracker } from '../core/history/useSessionTracker';

interface VoiceCommandItem {
  id: string;
  command: string;
  description: string;
  sampleResponse: string;
}

export const VoicePracticeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  // Historial: una sesión mientras esta pantalla está abierta; cada "Probar" cuenta como comando
  const { countOperation } = useSessionTracker('PRACTICA_VOZ');

  const [feedbackText, setFeedbackText] = useState<string | null>(
    'Escuché «Leer texto». ¡Comando reconocido!'
  );
  const [activeTestingId, setActiveTestingId] = useState<string | null>(null);

  const commandList: VoiceCommandItem[] = [
    {
      id: 'rep',
      command: '«Repetir»',
      description: 'Vuelve a decir la última indicación de ruta.',
      sampleResponse: 'Repitiendo: Hay una silla a la izquierda a un metro y medio.',
    },
    {
      id: 'leer',
      command: '«Leer texto»',
      description: 'Activa el escáner OCR para leer carteles o documentos.',
      sampleResponse: 'Activando escáner de lectura de texto.',
    },
    {
      id: 'emerg',
      command: '«Emergencia»',
      description: 'Inicia la cuenta regresiva de alerta SOS a tus contactos.',
      sampleResponse: 'Iniciando protocolo de emergencia SOS.',
    },
    {
      id: 'act_det',
      command: '«Activar detección»',
      description: 'Comienza a guiar el camino e identificar obstáculos.',
      sampleResponse: 'Detección de objetos y guía del camino activada.',
    },
    {
      id: 'frente',
      command: '«¿Qué hay frente a mí?»',
      description: 'Describe de inmediato los objetos en tu sector central.',
      sampleResponse: 'Al frente tienes una persona a tres metros de distancia.',
    },
  ];

  const handleTestCommand = async (item: VoiceCommandItem) => {
    setActiveTestingId(item.id);
    countOperation();
    setFeedbackText(`Escuché ${item.command}. ¡Comando reconocido!`);

    // Audio & Haptic feedback: beep 880Hz + vibration + speech
    globalVoiceEngine.triggerHapticVibration(80);
    await globalVoiceEngine.playSoftBeep(880, 150);
    await globalVoiceEngine.speak(item.sampleResponse);
    setActiveTestingId(null);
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
            <h1 className="text-xl font-black text-[#1C2B38]">Práctica de voz</h1>
          </div>
        </div>
      </div>

      <p className="text-xs font-semibold text-[#586B7B]">
        Prueba la voz y aprende los comandos disponibles. La velocidad se configura en Ajustes.
      </p>

      {/* Real-time Recognition Feedback Banner */}
      {feedbackText && (
        <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
          <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0" />
          <div>
            <span className="text-xs font-black text-[#16A34A] uppercase tracking-wide">
              RECONOCIMIENTO EXITOSO
            </span>
            <p className="text-sm font-bold text-[#14532D] mt-0.5">{feedbackText}</p>
          </div>
        </div>
      )}

      {/* Commands List with Individual "Probar" Buttons */}
      <div className="space-y-3">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          COMANDOS DE VOZ
        </span>

        {commandList.map((item) => (
          <div
            key={item.id}
            className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3"
          >
            <div className="flex-1">
              <h2 className="text-base font-black text-[#1C2B38]">{item.command}</h2>
              <p className="text-xs font-semibold text-[#586B7B] mt-0.5">{item.description}</p>
            </div>

            <button
              onClick={() => handleTestCommand(item)}
              onFocus={() => triggerFieldFeedback(`Probar comando ${item.command}`)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold touch-target flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
                activeTestingId === item.id
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#2B5784] hover:bg-[#1E3E5F] text-white shadow-xs'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              Probar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
