import { useCallback, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { SessionTracker, type CodigoModulo } from './sessionHistory';

/**
 * Registra una sesión mientras la pantalla está montada:
 * - Empieza al entrar y termina al salir.
 * - Al pasar a segundo plano queda en espera; si se vuelve en ≤ 30 s continúa la misma sesión.
 *
 * Devuelve `countOperation(offline?)` para sumar detecciones/lecturas/comandos y
 * `markOffline()` para indicar que se usó sin internet.
 */
export function useSessionTracker(modulo: CodigoModulo) {
  const { userEmail } = useApp();
  const trackerRef = useRef<SessionTracker | null>(null);

  useEffect(() => {
    const tracker = new SessionTracker(userEmail, modulo);
    trackerRef.current = tracker;

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      tracker.start();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tracker.resume();
      else tracker.suspend();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      tracker.stop();
      if (trackerRef.current === tracker) trackerRef.current = null;
    };
  }, [userEmail, modulo]);

  const countOperation = useCallback((offline: boolean = false) => {
    trackerRef.current?.countOperation(offline);
  }, []);

  const markOffline = useCallback(() => {
    trackerRef.current?.markOffline();
  }, []);

  return { countOperation, markOffline };
}
