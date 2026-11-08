import { describe, it, expect } from 'vitest';
import { validatePassword, getMissingRequirementsText } from '../core/utils/passwordValidator';

describe('PasswordValidator (L1 Unit Test)', () => {
  it('should reject passwords shorter than 8 characters', () => {
    const result = validatePassword('Ab1');
    expect(result.isValid).toBe(false);
    expect(result.checks.minLength).toBe(false);
    expect(result.errors).toContain('Mínimo 8 caracteres');
  });

  it('should reject passwords without uppercase letter', () => {
    const result = validatePassword('password123');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasUpper).toBe(false);
  });

  it('should reject passwords without lowercase letter', () => {
    const result = validatePassword('PASSWORD123');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasLower).toBe(false);
  });

  it('should reject passwords without number', () => {
    const result = validatePassword('PasswordWord');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasNumber).toBe(false);
  });

  it('should identify missing requirements in Spanish', () => {
    const missing = getMissingRequirementsText('pass');
    expect(missing).toContain('mínimo ocho caracteres');
    expect(missing).toContain('letras mayúsculas y minúsculas');
    expect(missing).toContain('al menos un número');
  });

  it('should validate password satisfying the 3 UI criteria (min 8, upper/lower, number)', () => {
    const result = validatePassword('Password123');
    expect(result.isValid).toBe(true);
    expect(result.checks.minLength).toBe(true);
    expect(result.checks.hasUpper).toBe(true);
    expect(result.checks.hasLower).toBe(true);
    expect(result.checks.hasNumber).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(getMissingRequirementsText('Password123')).toHaveLength(0);
  });
});
