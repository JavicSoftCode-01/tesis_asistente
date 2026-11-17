/** Edad mínima para registrarse. */
export const BIRTH_MIN_AGE = 13;
/** Cuántos años hacia atrás muestra la lista de años. */
export const BIRTH_MAX_YEARS_BACK = 110;

export const MONTH_NAMES: readonly string[] = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export interface BirthDateParts {
  /** 1–31, o null si no se eligió. */
  day: number | null;
  /** 1–12, o null si no se eligió. */
  month: number | null;
  year: number | null;
}

export interface BirthDateValidationResult {
  isValid: boolean;
  error: string | null;
}

/**
 * Días reales del mes (considera febrero y años bisiestos).
 * Sin mes devuelve 31; sin año, febrero tiene 29.
 */
export function daysInMonth(month: number | null, year: number | null): number {
  if (!month) return 31;
  if (month === 2 && !year) return 29;
  return new Date(year ?? 2000, month, 0).getDate();
}

/** Años para la lista, de mayor a menor: desde el año actual hasta hace 110 años. */
export function getBirthYearOptions(today: Date = new Date()): number[] {
  const current = today.getFullYear();
  return Array.from({ length: BIRTH_MAX_YEARS_BACK + 1 }, (_, i) => current - i);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Arma la fecha en formato "aaaa-mm-dd", o "" si está incompleta. */
export function formatBirthDate({ day, month, year }: BirthDateParts): string {
  if (!day || !month || !year) return '';
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Separa una fecha "aaaa-mm-dd" en día, mes y año (vacíos si no es válida). */
export function parseBirthDate(value: string | null | undefined): BirthDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return { day: null, month: null, year: null };
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Valida la fecha: completa, no futura y con edad mínima de 13 años. */
export function validateBirthDate(
  parts: BirthDateParts,
  today: Date = new Date()
): BirthDateValidationResult {
  const { day, month, year } = parts;
  if (!day || !month || !year || day > daysInMonth(month, year)) {
    return { isValid: false, error: 'Selecciona tu fecha de nacimiento completa' };
  }

  // Comparación por texto "aaaa-mm-dd" en hora local (sin desfases de zona horaria)
  const birth = formatBirthDate(parts);
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  if (birth > todayStr) {
    return { isValid: false, error: 'La fecha no puede ser posterior a hoy' };
  }

  const minAgeDate = `${year + BIRTH_MIN_AGE}-${pad(month)}-${pad(day)}`;
  if (minAgeDate > todayStr) {
    return { isValid: false, error: `Debes tener al menos ${BIRTH_MIN_AGE} años` };
  }

  return { isValid: true, error: null };
}
