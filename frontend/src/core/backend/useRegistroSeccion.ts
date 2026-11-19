import { useCallback, useEffect, useRef } from 'react';
import { registrarUsoSeccion, type SeccionApp } from './sesionBackend';

/**
 * Registra el uso de una sección (CU16): al salir de la pantalla envía, en segundo
 * plano, la hora de apertura, la duración y un contador (documentos, comandos...).
 * Si la app se cierra o se oculta, también se envía (keepalive).
 *
 * `contar()` suma 1 al contador de la visita actual.
 * `fijar(n)` establece el contador (por ejemplo, sesiones mostradas en Historial).
 */
export function useRegistroSeccion(tipo: SeccionApp, campo?: 'documentos' | 'comandos' | 'sesiones') {
  const inicio = useRef<Date | null>(null);
  const contador = useRef(0);
  const enviado = useRef(false);

  useEffect(() => {
    inicio.current = new Date();
    contador.current = 0;
    enviado.current = false;

    const enviar = () => {
      if (enviado.current || !inicio.current) return;
      const desde = inicio.current;
      const duracion_s = Math.round((Date.now() - desde.getTime()) / 1000);
      // Visitas de menos de 2 s (o el doble montaje de StrictMode) no cuentan como uso
      if (duracion_s < 2) return;
      enviado.current = true;
      registrarUsoSeccion({
        tipo,
        inicio: desde.toISOString(),
        duracion_s,
        ...(campo ? { [campo]: contador.current } : {}),
      });
    };

    window.addEventListener('pagehide', enviar);
    return () => {
      window.removeEventListener('pagehide', enviar);
      enviar();
    };
  }, [tipo, campo]);

  const contar = useCallback(() => {
    contador.current += 1;
  }, []);
  const fijar = useCallback((n: number) => {
    contador.current = n;
  }, []);

  return { contar, fijar };
}
