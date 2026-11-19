/** Utilidades de fecha y texto en español para el panel administrativo. */

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const dos = (n: number) => String(n).padStart(2, '0');
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------
// Zona horaria del proyecto: America/Guayaquil (UTC-05:00, sin horario de verano).
// Todas las fechas del panel se calculan aquí, sin depender de la zona del navegador.
// ---------------------------------------------------------------
export const ZONA_HORARIA = 'America/Guayaquil';
const DESFASE_MS = 5 * 60 * 60 * 1000;
const DIA_MS = 86_400_000;

/** Partes del calendario local (Guayaquil) de un instante */
function partes(d: Date) {
  const l = new Date(d.getTime() - DESFASE_MS);
  return {
    anio: l.getUTCFullYear(),
    mes: l.getUTCMonth(),
    dia: l.getUTCDate(),
    diaSemana: l.getUTCDay(),
    h: l.getUTCHours(),
    min: l.getUTCMinutes(),
    s: l.getUTCSeconds(),
  };
}

/** Instante real de una fecha/hora del calendario local */
export function fechaLocal(anio: number, mes: number, dia: number, h = 0, m = 0, s = 0, ms = 0): Date {
  return new Date(Date.UTC(anio, mes, dia, h, m, s, ms) + DESFASE_MS);
}

/** Año y mes (0-11) locales */
export function anioMesLocal(d: Date): { anio: number; mes: number } {
  const p = partes(d);
  return { anio: p.anio, mes: p.mes };
}

export const nombreMes = (mes: number) => MESES[mes];

export function inicioDelDia(d: Date): Date {
  const p = partes(d);
  return fechaLocal(p.anio, p.mes, p.dia);
}

export function finDelDia(d: Date): Date {
  const p = partes(d);
  return fechaLocal(p.anio, p.mes, p.dia, 23, 59, 59, 999);
}

export function inicioDelMes(d: Date): Date {
  const p = partes(d);
  return fechaLocal(p.anio, p.mes, 1);
}

/** Resta días de calendario (sin horario de verano, un día = 24 h) */
export const restarDias = (d: Date, n: number) => new Date(d.getTime() - n * DIA_MS);

/** "YYYY-MM-DD" (de un input type=date) → inicio de ese día local */
export function desdeInputFecha(s: string): Date {
  const [a, m, d] = s.split('-').map(Number);
  return fechaLocal(a, m - 1, d);
}

export function claveDia(d: Date): string {
  const p = partes(d);
  return `${p.anio}-${dos(p.mes + 1)}-${dos(p.dia)}`;
}

/** Diferencia en días de calendario: 0 = mismo día, 1 = ayer... */
export function diasDeDiferencia(fecha: Date, referencia: Date): number {
  const ms = inicioDelDia(referencia).getTime() - inicioDelDia(fecha).getTime();
  return Math.round(ms / DIA_MS);
}

export function hora(iso: string): string {
  const p = partes(new Date(iso));
  return `${dos(p.h)}:${dos(p.min)}`;
}

/** "Lunes, 16 de noviembre de 2026" */
export function fechaLarga(d: Date): string {
  const p = partes(d);
  return `${mayus(DIAS[p.diaSemana])}, ${p.dia} de ${MESES[p.mes]} de ${p.anio}`;
}

/** "HOY · LUNES 16 NOV" / "AYER · DOMINGO 15 NOV" / "SÁBADO 14 NOV" */
export function etiquetaGrupoDia(iso: string, ref: Date): string {
  const d = new Date(iso);
  const p = partes(d);
  const base = `${DIAS[p.diaSemana]} ${p.dia} ${MESES_CORTOS[p.mes]}`.toUpperCase();
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `HOY · ${base}`;
  if (dif === 1) return `AYER · ${base}`;
  return base;
}

/** "Hoy · 23:40" / "Ayer · 18:12" / "12 nov · 09:03" */
export function fechaRelativaCorta(iso: string, ref: Date): string {
  const d = new Date(iso);
  const p = partes(d);
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `Hoy · ${hora(iso)}`;
  if (dif === 1) return `Ayer · ${hora(iso)}`;
  return `${p.dia} ${MESES_CORTOS[p.mes]} · ${hora(iso)}`;
}

/** "hoy 01:20" / "ayer 18:12" / "11 nov 09:30" (para "Revisado por ...") */
export function fechaRevision(iso: string, ref: Date): string {
  const d = new Date(iso);
  const p = partes(d);
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `hoy ${hora(iso)}`;
  if (dif === 1) return `ayer ${hora(iso)}`;
  return `${p.dia} ${MESES_CORTOS[p.mes]} ${hora(iso)}`;
}

/** "hace 8 min" / "hace 2 h" / "hace 3 días" */
export function haceTiempo(iso: string, ref: Date): string {
  const min = Math.max(0, Math.round((ref.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'hace 1 día' : `hace ${d} días`;
}

/** "16/11/2026 · 01:05:12" */
export function fechaCompleta(iso: string): string {
  const p = partes(new Date(iso));
  return `${dos(p.dia)}/${dos(p.mes + 1)}/${p.anio} · ${dos(p.h)}:${dos(p.min)}:${dos(p.s)}`;
}

/** "5 de noviembre" */
export function diaYMes(d: Date): string {
  const p = partes(d);
  return `${p.dia} de ${MESES[p.mes]}`;
}

/**
 * Saneado defensivo de texto técnico. El backend debe sanear antes de
 * guardar/enviar; esto es una segunda barrera para que el detalle nunca
 * muestre contraseñas, tokens ni imágenes.
 */
export function sanearTextoTecnico(texto: string): string {
  return texto
    .replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '[IMAGEN OMITIDA]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [OCULTO]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[TOKEN OCULTO]')
    .replace(
      /\b(password|contrase(?:ñ|n)a|pass|pwd|token|secret|api[_-]?key|authorization)(["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
      '$1$2[OCULTO]'
    )
    .replace(/[A-Za-z0-9+/]{200,}={0,2}/g, '[DATOS BINARIOS OMITIDOS]');
}
