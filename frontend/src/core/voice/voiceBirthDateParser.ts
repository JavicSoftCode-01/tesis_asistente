const SPANISH_MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const SPANISH_NUMBERS: Record<string, number> = {
  uno: 1,
  primero: 1,
  primer: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  dieciséis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiuno: 21,
  veintidos: 22,
  veintidós: 22,
  veintitres: 23,
  veintitrés: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintiséis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  'treinta y uno': 31,
};

export function parseSpokenDay(spokenText: string): number | null {
  const clean = spokenText.toLowerCase().trim().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
  const directNum = parseInt(clean, 10);
  if (!isNaN(directNum) && directNum >= 1 && directNum <= 31) {
    return directNum;
  }
  if (SPANISH_NUMBERS[clean] !== undefined) {
    const val = SPANISH_NUMBERS[clean];
    if (val >= 1 && val <= 31) return val;
  }
  return null;
}

export function parseSpokenMonth(spokenText: string): number | null {
  const clean = spokenText.toLowerCase().trim().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
  if (SPANISH_MONTHS[clean] !== undefined) {
    return SPANISH_MONTHS[clean];
  }
  const directNum = parseInt(clean, 10);
  if (!isNaN(directNum) && directNum >= 1 && directNum <= 12) {
    return directNum;
  }
  if (SPANISH_NUMBERS[clean] !== undefined) {
    const val = SPANISH_NUMBERS[clean];
    if (val >= 1 && val <= 12) return val;
  }
  return null;
}

export function parseSpokenYear(spokenText: string): number | null {
  const clean = spokenText.toLowerCase().trim().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
  const directNum = parseInt(clean, 10);
  const currentYear = new Date().getFullYear();
  if (!isNaN(directNum) && directNum >= 1900 && directNum <= currentYear) {
    return directNum;
  }

  // Handle words like "mil novecientos noventa y ocho" or "dos mil cinco"
  if (clean.includes('dos mil')) {
    const rest = clean.replace('dos mil', '').trim();
    if (rest === '') return 2000;
    const restNum = parseInt(rest, 10);
    if (!isNaN(restNum)) return 2000 + restNum;
    if (SPANISH_NUMBERS[rest] !== undefined) return 2000 + SPANISH_NUMBERS[rest];
  }

  if (clean.includes('mil novecientos')) {
    const rest = clean.replace('mil novecientos', '').trim();
    const restNum = parseInt(rest, 10);
    if (!isNaN(restNum)) return 1900 + restNum;
  }

  return null;
}

export function calculateAge(day: number, month: number, year: number): number | null {
  const birthDate = new Date(year, month - 1, day);
  // Validate real calendar date (e.g. not Feb 31)
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}
