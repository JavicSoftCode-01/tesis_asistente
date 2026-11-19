/**
 * Agrupación por día (hora local del teléfono) compartida por Sesiones y Alertas del Historial.
 */

export const LEGACY_GROUP_KEY = 'anteriores';

export interface DayGroup<T> {
  /** "YYYY-MM-DD" en hora local, o LEGACY_GROUP_KEY para registros sin fecha. */
  key: string;
  /** "HOY", "AYER", "Viernes, 13 de noviembre" o "Anteriores". */
  label: string;
  items: T[];
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Clave del día en hora local: "2026-11-16". */
export function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function keyOffset(now: Date, daysBack: number): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack);
  return localDayKey(d);
}

/** Etiqueta del grupo: HOY, AYER o "Viernes, 13 de noviembre" (con año si no es el actual). */
export function dayLabel(date: Date, now: Date = new Date()): string {
  const key = localDayKey(date);
  if (key === keyOffset(now, 0)) return 'HOY';
  if (key === keyOffset(now, 1)) return 'AYER';
  const text = date.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Hora local "06:30". */
export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Hora local para lector de pantalla: "6:30". */
export function formatClockSpoken(date: Date): string {
  return `${date.getHours()}:${pad2(date.getMinutes())}`;
}

/**
 * Agrupa por día, lo más reciente primero. Los registros sin fecha válida van a "Anteriores"
 * al final. Nunca devuelve grupos vacíos.
 */
export function groupByDay<T>(
  items: T[],
  getDate: (item: T) => string | null | undefined,
  now: Date = new Date()
): DayGroup<T>[] {
  const dated: { item: T; date: Date }[] = [];
  const legacy: T[] = [];

  for (const item of items) {
    const raw = getDate(item);
    const date = raw ? new Date(raw) : null;
    if (date && !Number.isNaN(date.getTime())) dated.push({ item, date });
    else legacy.push(item);
  }

  dated.sort((a, b) => b.date.getTime() - a.date.getTime());

  const groups: DayGroup<T>[] = [];
  for (const { item, date } of dated) {
    const key = localDayKey(date);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, label: dayLabel(date, now), items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }

  if (legacy.length > 0) {
    groups.push({ key: LEGACY_GROUP_KEY, label: 'Anteriores', items: legacy });
  }
  return groups;
}

/** Milisegundos hasta la próxima medianoche local (+1 s de margen). */
export function msUntilNextMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, next.getTime() - now.getTime());
}
