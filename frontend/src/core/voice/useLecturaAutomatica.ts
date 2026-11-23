/**
 * Lectura automática del contenido de una pantalla al entrar a ella.
 *
 * - Lee UNA sola vez por visita a la pantalla (StrictMode y re-renders no la repiten).
 * - Espera a que `listo` sea true (datos cargados) y una breve pausa para que la lista
 *   termine de asentarse; si los datos cambian en esa pausa, lee la versión más reciente.
 * - Al salir de la pantalla corta cualquier lectura en curso.
 * - Si el navegador bloquea la voz por falta de interacción, la lectura se reproduce en el
 *   primer toque o tecla del usuario en cualquier parte de la página.
 * - Usa la velocidad de Ajustes (la aplica globalVoiceEngine) y pausa la escucha de la
 *   palabra de activación mientras habla (también lo hace globalVoiceEngine).
 */
import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { globalVoiceEngine } from './VoiceEngine';

/** Pausa antes de leer: deja terminar la navegación y que los datos se asienten. */
const ESPERA_ANTES_DE_LEER_MS = 450;
/** Si los datos no terminan de cargar en este tiempo, se lee lo que haya. */
const ESPERA_MAXIMA_DATOS_MS = 5000;
/** Eventos que el navegador cuenta como interacción que habilita la voz. */
const EVENTOS_INTERACCION = ['pointerup', 'touchend', 'keydown'] as const;

/** En el navegador, true si todavía no hubo ninguna interacción con la página. */
function faltaInteraccion(): boolean {
  if (Capacitor.isNativePlatform() || typeof navigator === 'undefined') return false;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
    .userActivation;
  return ua ? !ua.hasBeenActive : false;
}

export function useLecturaAutomatica(texto: string, listo = true): void {
  const textoRef = useRef(texto);
  const yaLeidoRef = useRef(false);
  const [tiempoAgotado, setTiempoAgotado] = useState(false);

  useEffect(() => {
    textoRef.current = texto;
  }, [texto]);

  // Tope de espera por si los datos nunca terminan de cargar
  useEffect(() => {
    if (listo) return;
    const t = setTimeout(() => setTiempoAgotado(true), ESPERA_MAXIMA_DATOS_MS);
    return () => clearTimeout(t);
  }, [listo]);

  const puedeLeer = listo || tiempoAgotado;

  useEffect(() => {
    if (!puedeLeer || yaLeidoRef.current) return;
    let activo = true;
    let quitarEscuchas: (() => void) | null = null;

    const leerEnPrimeraInteraccion = () => {
      if (quitarEscuchas) return;
      const alInteractuar = () => {
        quitarEscuchas?.();
        if (activo) void globalVoiceEngine.speak(textoRef.current);
      };
      EVENTOS_INTERACCION.forEach((ev) =>
        document.addEventListener(ev, alInteractuar, { capture: true, passive: true })
      );
      quitarEscuchas = () => {
        EVENTOS_INTERACCION.forEach((ev) =>
          document.removeEventListener(ev, alInteractuar, { capture: true })
        );
        quitarEscuchas = null;
      };
    };

    // El temporizador también evita la doble lectura de StrictMode: el montaje de prueba
    // se desmonta antes de que venza y solo el montaje definitivo llega a leer.
    const timer = setTimeout(async () => {
      if (!activo || yaLeidoRef.current) return;
      yaLeidoRef.current = true;
      if (faltaInteraccion()) {
        leerEnPrimeraInteraccion();
        return;
      }
      const resultado = await globalVoiceEngine.speakWithResult(textoRef.current);
      if (activo && resultado === 'bloqueado') leerEnPrimeraInteraccion();
    }, ESPERA_ANTES_DE_LEER_MS);

    return () => {
      activo = false;
      clearTimeout(timer);
      quitarEscuchas?.();
    };
  }, [puedeLeer]);

  // Al salir de la pantalla: cortar la lectura en curso (automática o de la bocina)
  // antes de que la pantalla nueva empiece la suya.
  useEffect(() => {
    return () => {
      globalVoiceEngine.stopSpeaking();
    };
  }, []);
}
