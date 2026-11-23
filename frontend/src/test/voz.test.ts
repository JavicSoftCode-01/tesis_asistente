import { describe, it, expect } from 'vitest';
import { normalizar, coincide, similitud, esComandoCancelar } from '../services/voz';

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

  it('acepta los 7 comandos de la práctica y no los confunde entre sí', () => {
    const comandos: Record<string, string[]> = {
      deteccion: ['detección de objetos', 'detectar objetos', 'detección', 'activar detección'],
      escaner: ['escáner visual', 'escáner', 'escanear', 'leer texto'],
      historial: ['historial', 'ver historial', 'abrir historial'],
      ajustes: ['ajustes', 'ajuste', 'configuración', 'abrir ajustes'],
      emergencia: ['botón de emergencia', 'emergencia', 'auxilio', 'ayuda'],
      contactos: ['contactos', 'ver contactos', 'abrir contactos'],
      practica: ['práctica de voz', 'practicar voz', 'practicar'],
    };
    expect(coincide('Boton de emergencia', comandos.emergencia)).toBe(true);
    expect(coincide('escaner visual', comandos.escaner)).toBe(true);
    expect(coincide('Configuracion', comandos.ajustes)).toBe(true);
    expect(coincide('practica de voz', comandos.practica)).toBe(true);
    // Cada variante solo debe coincidir con su propio comando
    for (const [id, variantes] of Object.entries(comandos)) {
      for (const dicho of variantes) {
        for (const [otro, otras] of Object.entries(comandos)) {
          expect([dicho, otro, coincide(dicho, otras)]).toEqual([dicho, otro, otro === id]);
        }
      }
    }
  });

  it('rechaza frases distintas o vacías', () => {
    expect(coincide('leer texto', ['repetir', 'repite'])).toBe(false);
    expect(coincide('hola', ['emergencia'])).toBe(false);
    expect(coincide('', ['emergencia'])).toBe(false);
  });
});

describe('servicio de voz: esComandoCancelar', () => {
  it('acepta "cancelar" y sus variantes sin importar mayúsculas ni tildes', () => {
    for (const t of ['cancelar', 'Cancela', 'CANCELADO', 'cancelar alerta', 'por favor cancélalo', 'Cancelen']) {
      expect(esComandoCancelar(t)).toBe(true);
    }
  });
  it('no confunde otras palabras', () => {
    for (const t of ['', 'canela', 'ayuda', 'me caí', 'sí, envía la alerta']) {
      expect(esComandoCancelar(t)).toBe(false);
    }
  });
});
