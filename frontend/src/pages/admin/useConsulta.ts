import { useCallback, useEffect, useState } from 'react';

export type EstadoConsulta = 'cargando' | 'listo' | 'error';

/**
 * Carga datos con estados de carga / error y reintento.
 * `clave` debe cambiar cuando cambian los parámetros de la consulta.
 */
export function useConsulta<T>(cargar: () => Promise<T>, clave: string) {
  const [estado, setEstado] = useState<EstadoConsulta>('cargando');
  const [datos, setDatos] = useState<T | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado('cargando');
    cargar()
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        setEstado('listo');
      })
      .catch(() => {
        if (vigente) setEstado('error');
      });
    return () => {
      vigente = false;
    };
    // `cargar` se recrea en cada render; la clave controla cuándo recargar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, intento]);

  const reintentar = useCallback(() => setIntento((i) => i + 1), []);

  return { estado, datos, reintentar };
}
