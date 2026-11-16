import React from 'react';
import { Check, Lightbulb } from 'lucide-react';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

interface SuggestionChipsProps {
  /** Opciones sugeridas; cada una se muestra tal cual en su chip. */
  options: readonly string[];
  /** Se llama con la opción elegida. */
  onSelect: (option: string) => void;
  /** Id del contenedor (para accesibilidad, p. ej. aria-describedby). */
  id: string;
  /** Texto que lee el lector de pantalla para cada chip (p. ej. "Usar Tío como parentesco"). */
  getAriaLabel: (option: string) => string;
}

/**
 * Tarjeta "¿Quisiste decir?" con chips tocables para corregir un campo con un toque.
 * Los chips bajan a la siguiente línea si no caben y nunca se salen del ancho.
 */
export const SuggestionChips: React.FC<SuggestionChipsProps> = ({
  options,
  onSelect,
  id,
  getAriaLabel,
}) => {
  if (options.length === 0) return null;

  return (
    <div
      id={id}
      role="group"
      aria-label="Sugerencias"
      className="mt-2 bg-[#F0F6FD] border border-[#D4E6F8] rounded-2xl p-3"
    >
      <p className="flex items-center gap-1.5 mb-2 text-sm font-bold text-[#1C2B38]" aria-hidden="true">
        <Lightbulb className="w-4 h-4 text-[#2B5784] shrink-0" />
        ¿Quisiste decir?
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-label={getAriaLabel(option)}
            onClick={() => {
              globalVoiceEngine.triggerHapticVibration(40);
              onSelect(option);
            }}
            className="max-w-full min-h-[44px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E3EFFB] text-[#2B5784] text-base font-bold border-2 border-transparent hover:bg-[#D4E6F8] hover:border-[#2B5784] focus:bg-[#D4E6F8] focus:border-[#2B5784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5784] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F0F6FD] active:scale-95 transition-all cursor-pointer"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            {/* break-all: un correo largo se parte en vez de salirse de la pantalla */}
            <span className="min-w-0 break-all text-left">{option}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
