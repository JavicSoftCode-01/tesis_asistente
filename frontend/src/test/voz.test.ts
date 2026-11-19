import { describe, it, expect } from 'vitest';
import { normalizar, coincide, similitud } from '../services/voz';

describe('servicio de voz: normalizar', () => {
  it('quita mayúsculas, tildes y signos', () => {
    expect(normalizar('¿Qué hay frente a mí?')).toBe('que hay frente a mi');
    expect(normalizar('  Activar   DETECCIÓN. ')).toBe('activar deteccion');
    expect(normalizar('¡Emergencia!')).toBe('emergencia');
  });
});

describe('servicio de voz: coincide', () => {
  const frente = ['qué hay frente a mí', 'qué hay delante de mí', 'qué hay enfrente de mí'];

  it('acepta el comando exacto y sus variantes', () => {
    expect(coincide('Repetir', ['repetir', 'repite'])).toBe(true);
    expect(coincide('repite', ['repetir', 'repite'])).toBe(true);
    expect(coincide('Lee el texto', ['leer texto', 'lee texto', 'leer el texto'])).toBe(true);
    expect(coincide('qué hay delante de mí', frente)).toBe(true);
    expect(coincide('Qué hay enfrente de mi', frente)).toBe(true);
  });

  it('acepta cuando el texto contiene la frase', () => {
    expect(coincide('por favor emergencia ahora', ['emergencia'])).toBe(true);
  });

  it('tolera pequeños errores del reconocedor', () => {
    expect(coincide('activar detencion', ['activar detección'])).toBe(true);
    expect(similitud('emergensia', 'emergencia')).toBeGreaterThanOrEqual(0.75);
    expect(coincide('emergensia', ['emergencia'])).toBe(true);
  });

  it('rechaza frases distintas o vacías', () => {
    expect(coincide('leer texto', ['repetir', 'repite'])).toBe(false);
    expect(coincide('hola', ['emergencia'])).toBe(false);
    expect(coincide('', ['emergencia'])).toBe(false);
  });
});
