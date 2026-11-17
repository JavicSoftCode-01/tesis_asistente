
/**
 * Parentescos permitidos, en su forma oficial (con tilde y mayúscula inicial).
 * Es la forma que se guarda. Agrupados para que sea fácil editarlos.
 */
export const ALLOWED_RELATIONSHIPS: readonly string[] = [
  // Familia cercana
  'Madre', 'Padre', 'Hijo', 'Hija', 'Hermano', 'Hermana', 'Esposo', 'Esposa', 'Pareja',
  // Abuelos y descendientes
  'Abuelo', 'Abuela', 'Bisabuelo', 'Bisabuela', 'Nieto', 'Nieta', 'Bisnieto', 'Bisnieta',
  // Familia extendida
  'Tío', 'Tía', 'Tío abuelo', 'Tía abuela', 'Primo', 'Prima', 'Sobrino', 'Sobrina',
  // Familia política y reconstituida
  'Cuñado', 'Cuñada', 'Suegro', 'Suegra', 'Yerno', 'Nuera', 'Concuñado', 'Concuñada',
  'Padrastro', 'Madrastra', 'Hijastro', 'Hijastra', 'Hermanastro', 'Hermanastra',
  'Medio hermano', 'Media hermana',
  // Padrinos y compadres
  'Padrino', 'Madrina', 'Ahijado', 'Ahijada', 'Compadre', 'Comadre',
  // Tutores y cuidado
  'Tutor', 'Tutora', 'Cuidador', 'Cuidadora', 'Enfermero', 'Enfermera',
  // Pareja
  'Novio', 'Novia', 'Prometido', 'Prometida',
  // Amistad y cercanía
  'Amigo', 'Amiga', 'Mejor amigo', 'Mejor amiga', 'Vecino', 'Vecina',
  // Trabajo y estudio
  'Jefe', 'Jefa', 'Compañero de trabajo', 'Compañera de trabajo',
  'Compañero de estudio', 'Compañera de estudio', 'Compañero', 'Compañera',
  'Profesor', 'Profesora',
];

/**
 * Formas coloquiales → parentesco oficial.
 * Las claves van en minúsculas y SIN tildes (así se comparan).
 */
export const RELATIONSHIP_SYNONYMS: Readonly<Record<string, string>> = {
  mama: 'Madre',
  mami: 'Madre',
  papa: 'Padre',
  papi: 'Padre',
  mujer: 'Esposa',
  senora: 'Esposa',
  marido: 'Esposo',
  senor: 'Esposo',
  abuelita: 'Abuela',
  abue: 'Abuela',
  abuelito: 'Abuelo',
  nana: 'Cuidadora',
  enamorado: 'Novio',
  enamorada: 'Novia',
  pana: 'Amigo',
  compa: 'Amigo',
  amigui: 'Amigo',
  profe: 'Profesor',
  hermanito: 'Hermano',
  hermanita: 'Hermana',
  jefecito: 'Jefe',
};

export const RELATIONSHIP_EMPTY_ERROR = 'Indica qué relación tiene contigo';
export const RELATIONSHIP_INVALID_ERROR =
  'El parentesco no es válido. Por ejemplo: madre, hijo, tía o amigo';

export interface RelationshipValidationResult {
  isValid: boolean;
  error: string | null;
  /** Forma oficial para guardar cuando es válido (p. ej. "mi mamá" → "Madre"). */
  value: string | null;
}

/**
 * Normaliza para comparar: quita espacios sobrantes, pasa a minúsculas, quita tildes
 * y quita "mi " o "mis " al inicio ("Mi Tía" → "tia").
 */
export function normalizeRelationshipKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^mis? /, '');
}

// Índice: forma normalizada → forma oficial
const OFFICIAL_BY_KEY: ReadonlyMap<string, string> = new Map(
  ALLOWED_RELATIONSHIPS.map((r) => [normalizeRelationshipKey(r), r])
);

/**
 * Valida el parentesco contra la lista permitida (acepta sinónimos, sin tildes y con "mi").
 * Solo es válido si coincide EXACTO (después de normalizar) con un parentesco o sinónimo;
 * no hay autocompletar ni corrección de tipeo ("ma", "prmo" son error).
 */
export function validateRelationship(input: string): RelationshipValidationResult {
  const key = normalizeRelationshipKey(input);

  if (!key) {
    return { isValid: false, error: RELATIONSHIP_EMPTY_ERROR, value: null };
  }

  const official = OFFICIAL_BY_KEY.get(key) ?? RELATIONSHIP_SYNONYMS[key];
  if (official) {
    return { isValid: true, error: null, value: official };
  }

  return { isValid: false, error: RELATIONSHIP_INVALID_ERROR, value: null };
}
