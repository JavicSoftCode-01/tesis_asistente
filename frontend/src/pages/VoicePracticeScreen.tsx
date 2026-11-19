import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, CheckCircle2, ArrowLeft, Mic, AlertTriangle, Square } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useRegistroSeccion } from '../core/backend/useRegistroSeccion';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { useSessionTracker } from '../core/history/useSessionTracker';
import {
  hablar,
  detenerVoz,
  pedirPermisoMicrofono,
  escuchar,
  detenerEscucha,
  coincide,
} from '../services/voz';

interface VoiceCommandItem {
  id: string;
  /** Frase del comando, tal como se muestra y se pide decir. */
  frase: string;
  description: string;
  /** Formas aceptadas al comparar (se normalizan antes de comparar). */
  variantes: string[];
}

type Fase = 'hablando' | 'escuchando' | 'resultado';

interface Banner {
  tipo: 'exito' | 'aviso';
  titulo: string;
  texto: string;
}

/** Espera tras hablar para que el micrófono no capte la voz de la app. */
const PAUSA_ANTES_DE_ESCUCHAR_MS = 300;
const TIEMPO_MAX_ESCUCHA_MS = 6000;

const MSG_PERMISO = 'Necesito permiso del micrófono para practicar';

const COMANDOS: VoiceCommandItem[] = [
  {
    id: 'rep',
    frase: 'Repetir',
    description: 'Vuelve a decir la última indicación de ruta.',
    variantes: ['repetir', 'repite'],
  },
  {
    id: 'leer',
    frase: 'Leer texto',
    description: 'Activa el escáner OCR para leer carteles o documentos.',
    variantes: ['leer texto', 'lee texto', 'leer el texto'],
  },
  {
    id: 'emerg',
    frase: 'Emergencia',
    description: 'Inicia la cuenta regresiva de alerta SOS a tus contactos.',
    variantes: ['emergencia'],
  },
  {
    id: 'act_det',
    frase: 'Activar detección',
    description: 'Comienza a guiar el camino e identificar obstáculos.',
    variantes: ['activar detección', 'activa detección', 'activar la detección'],
  },
  {
    id: 'frente',
    frase: '¿Qué hay frente a mí?',
    description: 'Describe de inmediato los objetos en tu sector central.',
    variantes: ['qué hay frente a mí', 'qué hay delante de mí', 'qué hay enfrente de mí'],
  },
];

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Práctica de voz: SOLO práctica. Lo que se escucha se compara con el texto del comando
 * y nunca se envía al enrutador de intenciones, así que ningún comando ejecuta su acción
 * real (decir "Emergencia" aquí NO activa el SOS).
 */
export const VoicePracticeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
<<<<<<< HEAD
  const { contar: contarComando } = useRegistroSeccion('PRACTICA_VOZ', 'comandos'); // CU16
=======
  // Historial: una sesión mientras esta pantalla está abierta; cada "Probar" cuenta como comando
  const { countOperation } = useSessionTracker('PRACTICA_VOZ');
>>>>>>> respaldo_mell

  const [banner, setBanner] = useState<Banner | null>(null);
  const [activeTestingId, setActiveTestingId] = useState<string | null>(null);
  const [fase, setFase] = useState<Fase | null>(null);

  // Cada "Probar" recibe un número; si cambia (Detener, otro intento o salir), el flujo se corta.
  const intentoRef = useRef(0);
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    // Pausar cualquier escucha de comandos que estuviera activa: aquí solo se practica.
    globalVoiceEngine.stopListening();
    return () => {
      // Al salir de la pantalla: callar la voz y cerrar el micrófono
      montadoRef.current = false;
      intentoRef.current++;
      detenerVoz();
      detenerEscucha();
    };
  }, []);

  const detener = () => {
    intentoRef.current++;
    detenerVoz();
    detenerEscucha();
    setActiveTestingId(null);
    setFase(null);
  };

  const handleTestCommand = async (item: VoiceCommandItem) => {
<<<<<<< HEAD
    contarComando();
    setActiveTestingId(item.id);
    setFeedbackText(`Escuché ${item.command}. ¡Comando reconocido!`);
=======
    const intento = ++intentoRef.current;
    const vigente = () => montadoRef.current && intentoRef.current === intento;
    const terminar = () => {
      if (!vigente()) return;
      setActiveTestingId(null);
      setFase(null);
    };
>>>>>>> respaldo_mell

    setActiveTestingId(item.id);
    setFase('hablando');
    countOperation();

    // Permiso de micrófono (se pide antes para que el diálogo no corte la práctica)
    const permiso = await pedirPermisoMicrofono();
    if (!vigente()) return;
    if (permiso !== 'concedido') {
      const texto =
        permiso === 'denegado'
          ? MSG_PERMISO
          : 'El reconocimiento de voz no está disponible en este dispositivo';
      setBanner({
        tipo: 'aviso',
        titulo: permiso === 'denegado' ? 'PERMISO NECESARIO' : 'NO DISPONIBLE',
        texto,
      });
      setFase('resultado');
      await hablar(`${texto}.`);
      terminar();
      return;
    }

    // 1. Indicación en voz alta (velocidad de Ajustes)
    await hablar(`Di: «${item.frase}»`);
    if (!vigente()) return;

    // 2. Pausa para no captar la voz de la app, luego abrir micrófono + vibración corta
    await esperar(PAUSA_ANTES_DE_ESCUCHAR_MS);
    if (!vigente()) return;
    setFase('escuchando');
    globalVoiceEngine.triggerHapticVibration(60);

    // 3. Escuchar hasta 6 segundos en español
    const alternativas = await escuchar({ idioma: 'es-ES', maxMs: TIEMPO_MAX_ESCUCHA_MS });
    if (!vigente()) return;
    setFase('resultado');

    // 4. Comparar (se revisan todas las alternativas del reconocedor)
    const acierto = alternativas.find((a) => coincide(a, item.variantes));

    // 5. Resultado en el banner y en voz alta
    if (acierto) {
      setBanner({
        tipo: 'exito',
        titulo: 'RECONOCIMIENTO EXITOSO',
        texto: `Escuché «${acierto}». ¡Comando reconocido!`,
      });
      await hablar(`Te escuché bien. Dijiste ${item.frase}. Comando reconocido.`);
    } else if (alternativas.length > 0) {
      const escuchado = alternativas[0];
      setBanner({ tipo: 'aviso', titulo: 'INTENTA DE NUEVO', texto: `Escuché «${escuchado}»` });
      await hablar(`Escuché ${escuchado}. Intenta de nuevo diciendo ${item.frase}.`);
    } else {
      setBanner({ tipo: 'aviso', titulo: 'INTENTA DE NUEVO', texto: 'No te escuché' });
      await hablar('No te escuché. Toca probar e inténtalo de nuevo.');
    }
    terminar();
  };

  const enProceso = activeTestingId !== null;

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

      {/* Resultado del reconocimiento (región viva siempre presente para TalkBack) */}
      <div aria-live="assertive" aria-atomic="true">
        {banner &&
          (banner.tipo === 'exito' ? (
            <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
              <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0" aria-hidden="true" />
              <div>
                <span className="text-xs font-black text-[#16A34A] uppercase tracking-wide">
                  {banner.titulo}
                </span>
                <p className="text-sm font-bold text-[#14532D] mt-0.5">{banner.texto}</p>
              </div>
            </div>
          ) : (
            <div className="bg-[#FEF3C7] border-2 border-[#D97706] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
              <AlertTriangle className="w-6 h-6 text-[#B45309] shrink-0" aria-hidden="true" />
              <div>
                <span className="text-xs font-black text-[#B45309] uppercase tracking-wide">
                  {banner.titulo}
                </span>
                <p className="text-sm font-bold text-[#78350F] mt-0.5">{banner.texto}</p>
              </div>
            </div>
          ))}
      </div>

      {/* Commands List with Individual "Probar" Buttons */}
      <div className="space-y-3">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          COMANDOS DE VOZ
        </span>

        {COMANDOS.map((item) => {
          const activo = activeTestingId === item.id;
          const bloqueado = enProceso && !activo;
          const escuchando = activo && fase === 'escuchando';
          return (
            <div
              key={item.id}
              className={`bg-white border-2 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 transition-colors ${
                activo ? 'border-[#2B5784]' : 'border-[#D8D2C2]'
              }`}
            >
              <div className="flex-1">
                <h2 className="text-base font-black text-[#1C2B38]">«{item.frase}»</h2>
                <p className="text-xs font-semibold text-[#586B7B] mt-0.5">{item.description}</p>
                {escuchando && (
                  <div className="flex items-center gap-2 mt-2 text-[#2B5784]">
                    <span className="relative flex w-7 h-7 items-center justify-center" aria-hidden="true">
                      <span className="absolute inline-flex w-full h-full rounded-full bg-[#2B5784] opacity-30 animate-ping" />
                      <Mic className="relative w-4 h-4 animate-pulse" />
                    </span>
                    <span className="text-xs font-bold">Escuchando… di «{item.frase}»</span>
                  </div>
                )}
              </div>

              <button
                onClick={() => (activo ? detener() : handleTestCommand(item))}
                onFocus={() => triggerFieldFeedback(`Probar comando ${item.frase}`)}
                disabled={bloqueado}
                aria-label={activo ? `Detener práctica de ${item.frase}` : `Probar comando ${item.frase}`}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold touch-target flex items-center gap-1.5 transition-all ${
                  activo
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer active:scale-95'
                    : bloqueado
                      ? 'bg-[#2B5784] text-white opacity-40 cursor-not-allowed'
                      : 'bg-[#2B5784] hover:bg-[#1E3E5F] text-white shadow-xs cursor-pointer active:scale-95'
                }`}
              >
                {activo ? (
                  <>
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Detener
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Probar
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
