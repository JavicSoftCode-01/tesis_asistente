/** Colores de presentación del panel (no son datos: los datos vienen del backend). */
import type { TipoActividad } from './adminTypes';

export const COLOR_AVATAR = {
  ambar: '#A8733A',
  oliva: '#6B7A3C',
  marino: '#3A5680',
};

const ORDEN_AVATAR = [COLOR_AVATAR.ambar, COLOR_AVATAR.oliva, COLOR_AVATAR.marino];

/** Color estable por usuario: siempre el mismo para el mismo id. */
export function colorDeUsuario(id: string): string {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return ORDEN_AVATAR[n % ORDEN_AVATAR.length];
}

/** Nombre y color de cada sección de la app en "Secciones más usadas" */
export const SECCION_APP: Partial<Record<TipoActividad, { nombre: string; color: string }>> = {
  DETECCION: { nombre: 'Detección de objetos', color: 'var(--color-primary)' },
  ESCANER: { nombre: 'Escáner visual', color: 'var(--color-warning)' },
  PRACTICA_VOZ: { nombre: 'Práctica de voz', color: 'var(--color-slate)' },
  HISTORIAL: { nombre: 'Historial', color: 'var(--color-success)' },
};
