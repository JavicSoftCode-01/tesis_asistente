/**
 * Fechas de calendario en la zona del proyecto: America/Guayaquil (UTC-05:00).
 * Ecuador continental no usa horario de verano, así que el desfase es fijo.
 * "Hoy", "ayer", "este mes" y el calendario se calculan siempre con estas funciones,
 * nunca con la hora UTC del servidor.
 */
export const ZONA_HORARIA = 'America/Guayaquil';
const DESFASE_MS = 5 * 60 * 60 * 1000;

const dos = (n: number) => String(n).padStart(2, '0');

/** Año, mes (0-11) y día del calendario local para un instante. */
export function partesLocales(d: Date) {
  const l = new Date(d.getTime() - DESFASE_MS);
  return { anio: l.getUTCFullYear(), mes: l.getUTCMonth(), dia: l.getUTCDate() };
}

/** Instante real que corresponde a una fecha/hora del calendario local. */
export function instanteLocal(anio: number, mes: number, dia: number, h = 0, m = 0, s = 0, ms = 0): Date {
  return new Date(Date.UTC(anio, mes, dia, h, m, s, ms) + DESFASE_MS);
}

export function inicioDelDia(d: Date): Date {
  const p = partesLocales(d);
  return instanteLocal(p.anio, p.mes, p.dia);
}

export function inicioDelMes(d: Date): Date {
  const p = partesLocales(d);
  return instanteLocal(p.anio, p.mes, 1);
}

/** "YYYY-MM-DD" en hora local. */
export function claveDia(d: Date): string {
  const p = partesLocales(d);
  return `${p.anio}-${dos(p.mes + 1)}-${dos(p.dia)}`;
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
}
