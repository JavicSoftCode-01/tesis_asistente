import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Vibrate, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScreenHeader } from '../components/ScreenHeader';
import { ComentarioForm, MAX_CARACTERES_COMENTARIO } from '../components/ComentarioForm';
import { recordActivity } from '../core/history/activityHistory';
import { getTextoAjustes } from '../core/voice/textosPantalla';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';

// Velocidades disponibles, de la más lenta a la más rápida (orden visual y del lector de pantalla)
const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0] as const;

/** "1.0x", "0.75x", "2.0x": un decimal, salvo que haga falta el segundo. */
const formatRate = (rate: number) =>
  `${Number.isInteger(Math.round(rate * 100) / 10) ? rate.toFixed(1) : rate.toFixed(2)}x`;

export const SettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const {
    speechRate,
    setSpeechRate,
    vibrateEnabled,
    setVibrateEnabled,
    logout,
    speakAnnouncement,
    triggerFieldFeedback,
    userEmail,
  } = useApp();

  const speedButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  // Al tocar un cuadro: se aplica al instante en el motor de voz global (setSpeechRate también
  // la guarda en el teléfono) y se confirma por voz ya a la nueva velocidad.
  const handleSpeedSelect = (rate: number) => {
    if (rate !== speechRate) {
      recordActivity(userEmail, 'AJUSTES', 'VELOCIDAD_VOZ', {
        descripcion: `Cambió la velocidad de voz de ${formatRate(speechRate)} a ${formatRate(rate)}`,
        valor_anterior: speechRate,
        valor_nuevo: rate,
      });
    }
    setSpeechRate(rate);
    speakAnnouncement(`Velocidad ${rate}`);
  };

  // Teclado: las flechas mueven la selección dentro del grupo, como un grupo de radio
  const handleSpeedKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = SPEED_OPTIONS.length - 1;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    speedButtonsRef.current[next]?.focus();
    handleSpeedSelect(SPEED_OPTIONS[next]);
  };

  // Cuadro que recibe el foco con Tab: el seleccionado (o 1.0x si el valor guardado no está en la lista)
  const focusableRate = SPEED_OPTIONS.some((r) => r === speechRate) ? speechRate : 1.0;

  // Texto de la pantalla: lo usan la lectura automática al entrar y el botón de parlante
  const textoPantalla = getTextoAjustes({
    velocidad: formatRate(speechRate),
    vibrateEnabled,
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

          {/* Velocidad de voz (cuadros seleccionables, uno a la vez) */}
          <div className="space-y-3 @container">
            <div className="flex items-end justify-between">
              <span className="text-base font-bold text-[#1C2B38]">Velocidad de voz</span>
              <span className="text-base font-black text-[#2B5784]" aria-hidden="true">
                {formatRate(speechRate)}
              </span>
            </div>
            {/* Una fila de 6; si la tarjeta es angosta, 2 filas de 3 (mismo orden de lectura) */}
            <div
              role="radiogroup"
              aria-label="Velocidad de voz"
              className="grid grid-cols-3 @xs:grid-cols-6 gap-1.5"
            >
              {SPEED_OPTIONS.map((rate, index) => {
                const selected = rate === speechRate;
                return (
                  <button
                    key={rate}
                    ref={(el) => {
                      speedButtonsRef.current[index] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Velocidad ${rate} equis, ${selected ? 'seleccionado' : 'no seleccionado'}`}
                    tabIndex={rate === focusableRate ? 0 : -1}
                    onClick={() => handleSpeedSelect(rate)}
                    onKeyDown={(e) => handleSpeedKeyDown(e, index)}
                    onFocus={() => triggerFieldFeedback('Velocidad de voz')}
                    className={`min-w-12 min-h-12 w-full rounded-xl border text-sm font-bold cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#2B5784] border-[#2B5784] text-white'
                        : 'bg-[#F6F4EC] border-[#D8D2C2] text-[#2B5784]'
                    }`}
                  >
                    {formatRate(rate)}
                  </button>
                );
              })}
            </div>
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
        <ComentarioForm />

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
