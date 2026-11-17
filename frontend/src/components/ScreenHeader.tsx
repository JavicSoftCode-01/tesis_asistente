import React from 'react';
import { Volume2 } from 'lucide-react';

interface ScreenHeaderProps {
  /** Título grande a la izquierda (p. ej. "Ajustes", "Contactos"). */
  title: string;
  /** Se llama al tocar el parlante (normalmente lee la pantalla en voz alta). */
  onSpeak: () => void;
  /** Lo que anuncia el lector de pantalla para el botón del parlante. */
  speakLabel: string;
}

/**
 * Encabezado de las pantallas principales: franja blanca, título a la izquierda y botón
 * circular con parlante a la derecha.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({ title, onSpeak, speakLabel }) => (
  <header className="bg-white border-b border-[#D8D2C2] px-5 py-4 flex items-center justify-between">
    <h1 className="text-3xl font-black text-[#1C2B38]">{title}</h1>
    <button
      type="button"
      onClick={onSpeak}
      aria-label={speakLabel}
      className="w-14 h-14 rounded-full bg-[#E3EFFB] flex items-center justify-center text-[#2B5784] hover:bg-[#D4E6F8] active:scale-95 transition-all cursor-pointer touch-target"
    >
      <Volume2 className="w-7 h-7" />
    </button>
  </header>
);
