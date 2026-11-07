import { describe, it, expect } from 'vitest';
import { validatePassword } from '../core/utils/passwordValidator';

describe('PasswordValidator (L1 Unit Test)', () => {
  it('should reject passwords shorter than 8 characters', () => {
    const result = validatePassword('Ab1!');
    expect(result.isValid).toBe(false);
    expect(result.checks.minLength).toBe(false);
    expect(result.errors).toContain('Mínimo 8 caracteres');
  });

  it('should reject passwords without uppercase letter', () => {
    const result = validatePassword('password123!');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasUpper).toBe(false);
  });

  it('should reject passwords without lowercase letter', () => {
    const result = validatePassword('PASSWORD123!');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasLower).toBe(false);
  });

  it('should reject passwords without number', () => {
    const result = validatePassword('Password!');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasNumber).toBe(false);
  });

  it('should reject passwords without special character', () => {
    const result = validatePassword('Password123');
    expect(result.isValid).toBe(false);
    expect(result.checks.hasSpecial).toBe(false);
  });

  it('should validate strong password satisfying all 5 criteria', () => {
    const result = validatePassword('Pass1234!');
    expect(result.isValid).toBe(true);
    expect(result.checks.minLength).toBe(true);
    expect(result.checks.hasUpper).toBe(true);
    expect(result.checks.hasLower).toBe(true);
    expect(result.checks.hasNumber).toBe(true);
    expect(result.checks.hasSpecial).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
