import { useCallback, useEffect, useRef, useState } from 'react';

export type EstadoConsulta = 'cargando' | 'listo' | 'error';

/**
 * Carga datos con estados de carga / error y reintento.
 *
 * - Solo vuelve a pedir datos cuando cambia `clave` (filtros) o se pulsa Reintentar.
 *   `clave` NO debe incluir valores que cambian en cada render (como la hora actual).
 * - Los skeletons ("cargando") se muestran únicamente en la primera carga o tras un error.
 *   Si ya hay datos en pantalla, se conservan mientras llega la respuesta nueva
 *   (`actualizando` = true) y se reemplazan al llegar; así la vista no parpadea.
 * - Una respuesta vieja que llega tarde se descarta (no pisa a la más reciente).
 */
export function useConsulta<T>(cargar: () => Promise<T>, clave: string) {
  const [estado, setEstado] = useState<EstadoConsulta>('cargando');
  const [datos, setDatos] = useState<T | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [intento, setIntento] = useState(0);
  const hayDatos = useRef(false);

  // Siempre la versión más reciente de `cargar`, sin que sea dependencia del efecto
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  useEffect(() => {
    let vigente = true;
    if (hayDatos.current) setActualizando(true);
    else setEstado('cargando');

    cargarRef
      .current()
      .then((d) => {
        if (!vigente) return;
        hayDatos.current = true;
        setDatos(d);
        setEstado('listo');
      })
      .catch(() => {
        if (!vigente) return;
        hayDatos.current = false;
        setEstado('error');
      })
      .finally(() => {
        if (vigente) setActualizando(false);
      });

    return () => {
      vigente = false;
    };
  }, [clave, intento]);

  const reintentar = useCallback(() => setIntento((i) => i + 1), []);

  return { estado, datos, actualizando, reintentar };
}
