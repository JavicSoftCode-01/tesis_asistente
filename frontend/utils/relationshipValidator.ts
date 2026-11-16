import { levenshtein } from './emailValidator';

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

/** Cuántas sugerencias se muestran como máximo. */
export const MAX_RELATIONSHIP_SUGGESTIONS = 3;
/** Letras mínimas para autocompletar ("ma" → Madre…). Con 1 letra no se sugiere nada. */
const MIN_AUTOCOMPLETE_LENGTH = 2;
/** Letras mínimas para corregir un error de tipeo ("prmo" → Primo). */
const MIN_TYPO_LENGTH = 4;

export interface RelationshipValidationResult {
  isValid: boolean;
  error: string | null;
  /**
   * Parentescos oficiales sugeridos (autocompletar o error de tipeo), sin repetidos,
   * en el orden de la lista y máximo 3. Vacío si no hay sugerencia.
   */
  suggestions: string[];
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

/** Posición de cada parentesco oficial en la lista (para ordenar: los más cercanos primero). */
const LIST_ORDER: ReadonlyMap<string, number> = new Map(
  ALLOWED_RELATIONSHIPS.map((r, i) => [r, i])
);

/** Ordena según la lista, quita repetidos y deja máximo 3. */
function pickSuggestions(officials: Iterable<string>): string[] {
  return [...new Set(officials)]
    .sort((a, b) => (LIST_ORDER.get(a) ?? 0) - (LIST_ORDER.get(b) ?? 0))
    .slice(0, MAX_RELATIONSHIP_SUGGESTIONS);
}

/**
 * b) AUTOCOMPLETAR: parentescos que EMPIEZAN con lo escrito. Requiere 2 letras o más.
 * Primero se buscan los nombres oficiales ("ma" → Madre, Madrastra, Madrina); los sinónimos
 * (mostrados con su forma oficial) solo si ningún nombre oficial empieza así ("mam" → Madre).
 * Así "ma" no sugiere "Esposo" por el sinónimo "marido".
 */
function findByPrefix(key: string): string[] {
  if (key.length < MIN_AUTOCOMPLETE_LENGTH) return [];
  const officialMatches: string[] = [];
  for (const [officialKey, official] of OFFICIAL_BY_KEY) {
    if (officialKey.startsWith(key)) officialMatches.push(official);
  }
  if (officialMatches.length > 0) return pickSuggestions(officialMatches);

  const synonymMatches: string[] = [];
  for (const [synonym, official] of Object.entries(RELATIONSHIP_SYNONYMS)) {
    if (synonym.startsWith(key)) synonymMatches.push(official);
  }
  return pickSuggestions(synonymMatches);
}

/**
 * c) ERROR DE TIPEO: solo con 4 letras o más y contra parentescos que empiezan con la MISMA
 * letra. Distancia máxima 1 para 4–5 letras y 2 para 6 o más; se sugieren los más cercanos
 * (empates incluidos). "prmo" → Primo; "bisabuel" → Bisabuelo o Bisabuela.
 */
function findTypos(key: string): string[] {
  if (key.length < MIN_TYPO_LENGTH) return [];
  const maxDistance = key.length >= 6 ? 2 : 1;
  let bestDistance = Infinity;
  let best: string[] = [];
  for (const [officialKey, official] of OFFICIAL_BY_KEY) {
    if (officialKey[0] !== key[0]) continue;
    const distance = levenshtein(key, officialKey);
    if (distance > maxDistance) continue;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = [official];
    } else if (distance === bestDistance) {
      best.push(official);
    }
  }
  return pickSuggestions(best);
}

/** Une opciones en español: "A", "A o B", "A, B o C". */
export function joinOptions(options: readonly string[]): string {
  if (options.length <= 1) return options[0] ?? '';
  return `${options.slice(0, -1).join(', ')} o ${options[options.length - 1]}`;
}

/**
 * Valida el parentesco contra la lista permitida (acepta sinónimos, sin tildes y con "mi").
 * Si no es válido: autocompleta por inicio, o corrige tipeos razonables; si nada aplica,
 * no sugiere nada.
 */
export function validateRelationship(input: string): RelationshipValidationResult {
  const key = normalizeRelationshipKey(input);

  if (!key) {
    return { isValid: false, error: RELATIONSHIP_EMPTY_ERROR, suggestions: [], value: null };
  }

  // a) Coincide con un parentesco o sinónimo
  const official = OFFICIAL_BY_KEY.get(key) ?? RELATIONSHIP_SYNONYMS[key];
  if (official) {
    return { isValid: true, error: null, suggestions: [], value: official };
  }

  // b) Autocompletar y, si no hay, c) error de tipeo
  const prefixMatches = findByPrefix(key);
  const suggestions = prefixMatches.length > 0 ? prefixMatches : findTypos(key);
  if (suggestions.length > 0) {
    return {
      isValid: false,
      error: `¿Quisiste decir ${joinOptions(suggestions)}?`,
      suggestions,
      value: null,
    };
  }

  // d) Nada aplica
  return { isValid: false, error: RELATIONSHIP_INVALID_ERROR, suggestions: [], value: null };
}
