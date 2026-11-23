import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Vibrate, LogOut, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScreenHeader } from '../components/ScreenHeader';
import {
  ComentarioForm,
  MAX_CARACTERES_COMENTARIO,
  SECCION_COMENTARIO_INICIAL,
  type SeccionComentario,
} from '../components/ComentarioForm';
import { recordActivity } from '../core/history/activityHistory';
import { getTextoAjustes } from '../core/voice/textosPantalla';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';

// Rango del slider de velocidad (el motor de voz acepta 0.5x – 2.0x)
const SPEED_MIN = 0.5;
const SPEED_MAX = 2.0;
const SPEED_STEP = 0.1;
// Espera tras el último movimiento antes de anunciar el valor (evita hablar en cada paso al arrastrar)
const SPEED_ANNOUNCE_DELAY_MS = 450;
// Historial: el cambio de velocidad se registra al soltar el control o tras 1,5 s sin cambios
const SPEED_RECORD_DELAY_MS = 1500;

const formatRate = (rate: number) => `${rate.toFixed(1)}x`;

export const SettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const {
    speechRate,
    setSpeechRate,
    wakeWord,
    setWakeWord,
    vibrateEnabled,
    setVibrateEnabled,
    logout,
    speakAnnouncement,
    triggerFieldFeedback,
    userEmail,
  } = useApp();

  const [localWakeWord, setLocalWakeWord] = useState(wakeWord);
  const [savedNotice, setSavedNotice] = useState(false);
  const [seccionComentario, setSeccionComentario] = useState<SeccionComentario>(
    SECCION_COMENTARIO_INICIAL
  );
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Historial: valor de velocidad al empezar a moverla y último valor elegido
  const rateStartRef = useRef<number | null>(null);
  const rateLatestRef = useRef<number>(speechRate);
  const rateRecordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userEmailRef = useRef(userEmail);
  useEffect(() => {
    userEmailRef.current = userEmail;
  }, [userEmail]);

  /** Registra UNA vez el cambio de velocidad (inicial → final); si terminó igual, no registra. */
  const commitRateChange = useCallback(() => {
    if (rateRecordTimerRef.current) clearTimeout(rateRecordTimerRef.current);
    rateRecordTimerRef.current = null;
    const start = rateStartRef.current;
    rateStartRef.current = null;
    if (start === null) return;
    const from = formatRate(start);
    const to = formatRate(rateLatestRef.current);
    if (from === to) return;
    recordActivity(userEmailRef.current, 'AJUSTES', 'VELOCIDAD_VOZ', {
      descripcion: `Cambió la velocidad de voz de ${from} a ${to}`,
      valor_anterior: Number(start.toFixed(1)),
      valor_nuevo: Number(rateLatestRef.current.toFixed(1)),
    });
  }, []);

  // Limpiar el anuncio pendiente al salir de la pantalla y registrar un cambio de velocidad pendiente
  useEffect(() => {
    return () => {
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      commitRateChange();
    };
  }, [commitRateChange]);

  // Al mover el slider: se aplica al instante en el motor de voz global
  // y se anuncia por voz (sin toast) cuando el usuario deja de moverlo.
  const handleSpeedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rate = Math.round(parseFloat(e.target.value) * 10) / 10;
    if (rateStartRef.current === null) rateStartRef.current = speechRate;
    rateLatestRef.current = rate;
    setSpeechRate(rate);

    if (rateRecordTimerRef.current) clearTimeout(rateRecordTimerRef.current);
    rateRecordTimerRef.current = setTimeout(commitRateChange, SPEED_RECORD_DELAY_MS);

    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announceTimerRef.current = setTimeout(() => {
      speakAnnouncement(`Velocidad de voz en ${formatRate(rate)}`);
    }, SPEED_ANNOUNCE_DELAY_MS);
  };

  const handleWakeWordSave = () => {
    const changed = localWakeWord.trim() !== wakeWord.trim();
    setWakeWord(localWakeWord);
    // Historial: sin mostrar la palabra elegida
    if (changed) {
      recordActivity(userEmail, 'AJUSTES', 'PALABRA_ACTIVACION', {
        descripcion: 'Cambió la palabra de activación',
      });
    }
    setSavedNotice(true);
    speakAnnouncement(`Palabra de activación actualizada a ${localWakeWord}`);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  // Texto de la pantalla: lo usan la lectura automática al entrar y el botón de parlante
  const textoPantalla = getTextoAjustes({
    velocidad: formatRate(speechRate),
    wakeWord,
    vibrateEnabled,
    seccionComentario,
    maxCaracteresComentario: MAX_CARACTERES_COMENTARIO,
  });
  useLecturaAutomatica(textoPantalla);

  // Botón de parlante del encabezado: lee la configuración actual y el resto de la pantalla
  const handleReadSettings = () => {
    speakAnnouncement(textoPantalla);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const speedPercent = ((speechRate - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100;

  return (
    <div>
      {/* Encabezado */}
      <ScreenHeader
        title="Ajustes"
        onSpeak={handleReadSettings}
        speakLabel="Leer en voz alta la configuración actual"
      />

      <div className="px-5 py-5 space-y-4">
        {/* Sección VOZ */}
        <section
          aria-labelledby="voz-title"
          className="bg-white border-2 border-[#E5E0D3] rounded-3xl p-5 shadow-xs space-y-5"
        >
          <h2 id="voz-title" className="text-xs font-black tracking-[0.15em] text-[#3A4A5A] uppercase">
            Voz
          </h2>

          {/* Velocidad de voz (slider) */}
          <div className="space-y-3">
            <div className="flex items-end justify-between">
              <label htmlFor="speech-rate" className="text-base font-bold text-[#1C2B38]">
                Velocidad de voz
              </label>
              <span className="text-base font-black text-[#2B5784]" aria-hidden="true">
                {formatRate(speechRate)}
              </span>
            </div>
            <input
              id="speech-rate"
              type="range"
              min={SPEED_MIN}
              max={SPEED_MAX}
              step={SPEED_STEP}
              value={speechRate}
              onChange={handleSpeedChange}
              onPointerUp={commitRateChange}
              onTouchEnd={commitRateChange}
              onBlur={commitRateChange}
              onFocus={() => triggerFieldFeedback('Velocidad de voz')}
              aria-valuetext={`${formatRate(speechRate)} de velocidad de voz`}
              className="speed-slider w-full touch-target"
              style={{ '--slider-fill': `${speedPercent}%` } as React.CSSProperties}
            />
          </div>

          {/* Palabra de activación editable */}
          <div className="space-y-2">
            <div>
              <label htmlFor="wakeword-input" className="block text-base font-bold text-[#1C2B38]">
                Palabra de activación
              </label>
              <p className="text-sm text-[#586B7B]">Lo que dices para llamar al asistente</p>
            </div>

            <div className="flex gap-2">
              <input
                id="wakeword-input"
                type="text"
                value={localWakeWord}
                onChange={(e) => setLocalWakeWord(e.target.value)}
                onFocus={() => triggerFieldFeedback('Palabra de activación')}
                className="flex-1 bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2 text-sm font-bold text-[#1C2B38]"
                placeholder="Asistente"
              />
              <button
                type="button"
                onClick={handleWakeWordSave}
                className="bg-[#2B5784] text-white px-4 py-2 rounded-xl text-xs font-bold touch-target cursor-pointer"
              >
                Guardar
              </button>
            </div>
            {savedNotice && (
              <p className="text-xs font-bold text-green-600 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Palabra guardada
              </p>
            )}
          </div>
        </section>

        {/* Sección AVISOS */}
        <section
          aria-labelledby="avisos-title"
          className="bg-white border-2 border-[#E5E0D3] rounded-3xl p-5 shadow-xs space-y-4"
        >
          <h2 id="avisos-title" className="text-xs font-black tracking-[0.15em] text-[#3A4A5A] uppercase">
            Avisos
          </h2>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784]">
                <Vibrate className="w-5 h-5" />
              </div>
              <div>
                <label htmlFor="vibrate-toggle" className="text-base font-bold text-[#1C2B38]">
                  Vibrar con cada aviso
                </label>
                <p className="text-sm text-[#586B7B]">Respuesta háptica al detectar obstáculos</p>
              </div>
            </div>

            <input
              id="vibrate-toggle"
              type="checkbox"
              checked={vibrateEnabled}
              onChange={(e) => {
                setVibrateEnabled(e.target.checked);
                recordActivity(userEmail, 'AJUSTES', 'VIBRACION', {
                  descripcion: e.target.checked
                    ? 'Activó la vibración en los avisos'
                    : 'Desactivó la vibración en los avisos',
                  valor_anterior: !e.target.checked,
                  valor_nuevo: e.target.checked,
                });
                speakAnnouncement(e.target.checked ? 'Vibración activada' : 'Vibración desactivada');
              }}
              className="w-6 h-6 rounded accent-[#2B5784] cursor-pointer"
            />
          </div>
        </section>

        {/* Enviar comentario (llega al panel administrativo) */}
        <ComentarioForm onSeccionChange={setSeccionComentario} />

        {/* Cerrar sesión */}
        <div className="pt-2">
          <button
            onClick={handleLogout}
            className="w-full bg-white hover:bg-red-50 border-2 border-[#D94834] text-[#D94834] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform"
          >
            <LogOut className="w-5 h-5" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
};
