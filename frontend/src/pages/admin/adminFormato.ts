/** Utilidades de fecha y texto en español para el panel administrativo. */

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const dos = (n: number) => String(n).padStart(2, '0');
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const nombreMes = (mes: number) => MESES[mes];

export function inicioDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function finDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function claveDia(d: Date): string {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Diferencia en días de calendario: 0 = mismo día, 1 = ayer... */
export function diasDeDiferencia(fecha: Date, referencia: Date): number {
  const ms = inicioDelDia(referencia).getTime() - inicioDelDia(fecha).getTime();
  return Math.round(ms / 86_400_000);
}

export function hora(iso: string): string {
  const d = new Date(iso);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** "Domingo, 15 de noviembre de 2026" */
export function fechaLarga(d: Date): string {
  return `${mayus(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "HOY · DOMINGO 15 NOV" / "AYER · SÁBADO 14 NOV" / "VIERNES 13 NOV" */
export function etiquetaGrupoDia(iso: string, ref: Date): string {
  const d = new Date(iso);
  const base = `${DIAS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`.toUpperCase();
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `HOY · ${base}`;
  if (dif === 1) return `AYER · ${base}`;
  return base;
}

/** "Hoy · 23:40" / "Ayer · 18:12" / "12 nov · 09:03" */
export function fechaRelativaCorta(iso: string, ref: Date): string {
  const d = new Date(iso);
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `Hoy · ${hora(iso)}`;
  if (dif === 1) return `Ayer · ${hora(iso)}`;
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} · ${hora(iso)}`;
}

/** "hoy 01:20" / "ayer 18:12" / "11 nov 09:30" (para "Revisado por ...") */
export function fechaRevision(iso: string, ref: Date): string {
  const d = new Date(iso);
  const dif = diasDeDiferencia(d, ref);
  if (dif === 0) return `hoy ${hora(iso)}`;
  if (dif === 1) return `ayer ${hora(iso)}`;
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${hora(iso)}`;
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

/** "15/11/2026 · 01:05:12" */
export function fechaCompleta(iso: string): string {
  const d = new Date(iso);
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} · ${dos(d.getHours())}:${dos(
    d.getMinutes()
  )}:${dos(d.getSeconds())}`;
}

/** "5 de noviembre" */
export function diaYMes(d: Date): string {
  return `${d.getDate()} de ${MESES[d.getMonth()]}`;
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
