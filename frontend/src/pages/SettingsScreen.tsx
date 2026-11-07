import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Vibrate, LogOut, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';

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
  } = useApp();

  const [localWakeWord, setLocalWakeWord] = useState(wakeWord);
  const [retentionDays, setRetentionDays] = useState('7 días');
  const [savedNotice, setSavedNotice] = useState(false);

  const speedOptions = [0.8, 1.0, 1.2, 1.5];

  const handleSpeedSelect = (rate: number) => {
    setSpeechRate(rate);
    speakAnnouncement(`Velocidad configurada en ${rate}x`);
  };

  const handleWakeWordSave = () => {
    setWakeWord(localWakeWord);
    setSavedNotice(true);
    speakAnnouncement(`Palabra de activación actualizada a ${localWakeWord}`);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleLogout = () => {
    logout();
    speakAnnouncement('Sesión cerrada correctamente.');
    navigate('/login');
  };

  return (
    <div className="px-5 py-6 space-y-6">
      {/* Top Header */}
      <div className="border-b border-[#D8D2C2] pb-4">
        <h1 className="text-2xl font-black text-[#1C2B38]">Ajustes</h1>
        <p className="text-xs font-semibold text-[#586B7B] mt-1">
          Personaliza la voz, avisos y comportamiento de la aplicación.
        </p>
      </div>

      {/* Section 1: VOZ */}
      <div className="space-y-4">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          VOZ
        </span>

        {/* Velocidad de voz */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#1C2B38]">Velocidad de voz</span>
            <span className="text-xs font-black bg-[#E7EFF6] text-[#2B5784] px-2.5 py-1 rounded-full">
              {speechRate}x
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            {speedOptions.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedSelect(rate)}
                className={`py-2 rounded-xl text-xs font-bold touch-target transition-all cursor-pointer ${
                  speechRate === rate
                    ? 'bg-[#2B5784] text-white shadow-xs'
                    : 'bg-[#F6F4EC] text-[#586B7B] hover:bg-[#ECE8DD]'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        {/* Palabra de activación editable */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="wakeword-input" className="text-sm font-bold text-[#1C2B38]">
              Palabra de activación
            </label>
            <span className="text-[11px] font-semibold text-[#586B7B]">
              Lo que dices para llamar
            </span>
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
      </div>

      {/* Section 2: AVISOS (Solo vibración háptica; sin volumen ni filtros según instrucción) */}
      <div className="space-y-3">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          AVISOS
        </span>

        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784]">
              <Vibrate className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1C2B38]">Vibrar con cada aviso</p>
              <p className="text-xs text-[#586B7B]">Respuesta háptica al detectar obstáculos</p>
            </div>
          </div>

          <input
            type="checkbox"
            checked={vibrateEnabled}
            onChange={(e) => {
              setVibrateEnabled(e.target.checked);
              speakAnnouncement(e.target.checked ? 'Vibración activada' : 'Vibración desactivada');
            }}
            className="w-6 h-6 rounded accent-[#2B5784] cursor-pointer"
          />
        </div>
      </div>

      {/* Section 3: PROCESAMIENTO / HISTORIAL */}
      <div className="space-y-3">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          ALMACENAMIENTO LOCAL
        </span>

        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-[#1C2B38]">Guardar textos leídos</p>
            <p className="text-xs text-[#586B7B]">Se borran después de este tiempo</p>
          </div>
          <select
            value={retentionDays}
            onChange={(e) => setRetentionDays(e.target.value)}
            className="bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#1C2B38]"
          >
            <option value="7 días">7 días</option>
            <option value="30 días">30 días</option>
            <option value="Nunca">Nunca</option>
          </select>
        </div>
      </div>

      {/* Logout Button */}
      <div className="pt-4">
        <button
          onClick={handleLogout}
          className="w-full bg-white hover:bg-red-50 border-2 border-[#D94834] text-[#D94834] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer active:scale-95 transition-transform"
        >
          <LogOut className="w-5 h-5" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
};
