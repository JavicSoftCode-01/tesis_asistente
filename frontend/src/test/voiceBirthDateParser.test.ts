import { describe, it, expect } from 'vitest';
import {
  parseSpokenDay,
  parseSpokenMonth,
  parseSpokenYear,
  calculateAge,
} from '../core/voice/voiceBirthDateParser';

describe('VoiceBirthDateParser (L1 Unit Test)', () => {
  describe('parseSpokenDay', () => {
    it('parses numeric digits', () => {
      expect(parseSpokenDay('15')).toBe(15);
      expect(parseSpokenDay('1')).toBe(1);
      expect(parseSpokenDay('31')).toBe(31);
    });

    it('parses Spanish spoken number words', () => {
      expect(parseSpokenDay('quince')).toBe(15);
      expect(parseSpokenDay('veintiocho')).toBe(28);
      expect(parseSpokenDay('primero')).toBe(1);
    });

    it('returns null for invalid day numbers', () => {
      expect(parseSpokenDay('32')).toBeNull();
      expect(parseSpokenDay('cero')).toBeNull();
      expect(parseSpokenDay('palabra aleatoria')).toBeNull();
    });
  });

  describe('parseSpokenMonth', () => {
    it('parses month names in Spanish', () => {
      expect(parseSpokenMonth('enero')).toBe(1);
      expect(parseSpokenMonth('octubre')).toBe(10);
      expect(parseSpokenMonth('diciembre')).toBe(12);
    });

    it('parses numeric month strings', () => {
      expect(parseSpokenMonth('5')).toBe(5);
      expect(parseSpokenMonth('12')).toBe(12);
    });

    it('returns null for invalid month input', () => {
      expect(parseSpokenMonth('13')).toBeNull();
      expect(parseSpokenMonth('verano')).toBeNull();
    });
  });

  describe('parseSpokenYear', () => {
    it('parses 4-digit numeric years', () => {
      expect(parseSpokenYear('2002')).toBe(2002);
      expect(parseSpokenYear('1995')).toBe(1995);
    });

    it('parses spoken compound years', () => {
      expect(parseSpokenYear('dos mil')).toBe(2000);
      expect(parseSpokenYear('dos mil tres')).toBe(2003);
    });

    it('rejects future or unrealistically old years', () => {
      expect(parseSpokenYear('1850')).toBeNull();
      expect(parseSpokenYear('2099')).toBeNull();
    });
  });

  describe('calculateAge', () => {
    it('calculates correct age given valid birth date', () => {
      const age = calculateAge(19, 10, 2002);
      expect(age).toBeGreaterThanOrEqual(21);
      expect(age).toBeLessThanOrEqual(25);
    });

    it('returns null for non-existent calendar date like Feb 31', () => {
      expect(calculateAge(31, 2, 2000)).toBeNull();
    });
  });
});
