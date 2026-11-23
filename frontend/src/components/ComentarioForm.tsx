/**
 * Formulario "Enviar comentario" de Ajustes (CU18).
 * El comentario llega a la pestaña Comentarios del panel administrativo.
 * Misma línea visual que las demás secciones de Ajustes.
 */
import React, { useState } from 'react';
import { MessageSquare, Send, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { enviarComentario } from '../core/backend/sesionBackend';

const SECCIONES = [
  'General',
  'Detección de objetos',
  'Escáner visual',
  'Práctica de voz',
  'Historial',
  'Contactos',
  'Alerta SOS',
] as const;

export type SeccionComentario = (typeof SECCIONES)[number];
/** Sección seleccionada al abrir el formulario. */
export const SECCION_COMENTARIO_INICIAL: SeccionComentario = 'General';

const MIN = 3;
export const MAX_CARACTERES_COMENTARIO = 1000;
const MAX = MAX_CARACTERES_COMENTARIO;

interface ComentarioFormProps {
  /** Avisa la sección elegida (Ajustes la usa para leerla en voz alta). */
  onSeccionChange?: (seccion: SeccionComentario) => void;
}

export const ComentarioForm: React.FC<ComentarioFormProps> = ({ onSeccionChange }) => {
  const { speakAnnouncement, triggerFieldFeedback } = useApp();
  const [texto, setTexto] = useState('');
  const [seccion, setSeccion] = useState<SeccionComentario>(SECCION_COMENTARIO_INICIAL);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limpio = texto.trim();

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (limpio.length < MIN) {
      const msg = 'Escribe tu comentario (al menos 3 caracteres).';
      setError(msg);
      speakAnnouncement(msg);
      return;
    }
    setError(null);
    setEnviando(true);
    const r = await enviarComentario(limpio, seccion === 'General' ? undefined : seccion);
    setEnviando(false);
    if (r.ok) {
      setTexto('');
      setEnviado(true);
      speakAnnouncement('Comentario enviado. Gracias por tu opinión.');
      setTimeout(() => setEnviado(false), 3000);
    } else {
      setError(r.mensaje);
      speakAnnouncement(r.mensaje);
    }
  };

  return (
    <section
      aria-labelledby="comentario-title"
      className="bg-white border-2 border-[#E5E0D3] rounded-3xl p-5 shadow-xs space-y-4"
    >
      <h2 id="comentario-title" className="text-xs font-black tracking-[0.15em] text-[#3A4A5A] uppercase">
        Comentarios
      </h2>

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784]">
          <MessageSquare className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-base font-bold text-[#1C2B38]">Enviar comentario</p>
          <p className="text-sm text-[#586B7B]">Cuéntanos qué mejorar o qué te funciona bien</p>
        </div>
      </div>

      <form onSubmit={enviar} className="space-y-3" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="comentario-seccion" className="block text-sm font-bold text-[#1C2B38]">
            Sección
          </label>
          <select
            id="comentario-seccion"
            value={seccion}
            onChange={(e) => {
              const nueva = e.target.value as SeccionComentario;
              setSeccion(nueva);
              onSeccionChange?.(nueva);
            }}
            onFocus={() => triggerFieldFeedback('Sección del comentario')}
            className="w-full bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C2B38] touch-target cursor-pointer"
          >
            {SECCIONES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="comentario-texto" className="block text-sm font-bold text-[#1C2B38]">
            Tu comentario
          </label>
          <textarea
            id="comentario-texto"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value.slice(0, MAX));
              if (error) setError(null);
            }}
            onFocus={() => triggerFieldFeedback('Tu comentario')}
            rows={4}
            maxLength={MAX}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'comentario-error' : 'comentario-contador'}
            className={`w-full bg-[#F6F4EC] border rounded-xl px-3 py-2.5 text-sm text-[#1C2B38] placeholder-[#7E8E9E] resize-y ${
              error ? 'border-[#D94834]' : 'border-[#D8D2C2]'
            }`}
            placeholder="Escribe aquí tu opinión"
          />
          <div className="flex items-start justify-between gap-2">
            {error ? (
              <p id="comentario-error" role="alert" className="text-xs font-bold text-[#D94834]">
                {error}
              </p>
            ) : (
              <span />
            )}
            <p id="comentario-contador" className="text-xs text-[#586B7B] tabular-nums shrink-0">
              {texto.length}/{MAX}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={enviando}
          className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-base rounded-2xl py-3 flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          {enviando ? 'Enviando…' : 'Enviar comentario'}
        </button>

        <p role="status" aria-live="polite" className="min-h-0">
          {enviado && (
            <span className="text-xs font-bold text-green-600 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> Comentario enviado. ¡Gracias!
            </span>
          )}
        </p>
      </form>
    </section>
  );
};
