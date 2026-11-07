import { describe, expect, it, vi } from 'vitest';
import { ContactoEmergenciaRepository } from '../../src/repositories/contacto.repository.js';
import { UsuarioRepository } from '../../src/repositories/usuario.repository.js';

describe('Soft Delete Repositories Logic', () => {
  it('UsuarioRepository.softDelete debe actualizar eliminado_en y activo: false', async () => {
    const mockUpdate = vi.fn().mockImplementation(async ({ where, data }) => ({
      id_usuario: where.id_usuario,
      activo: data.activo,
      eliminado_en: data.eliminado_en,
    }));

    const mockPrisma = {
      usuario: {
        update: mockUpdate,
      },
    } as any;

    const repo = new UsuarioRepository(mockPrisma);
    const result = await repo.softDelete(100n);

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const callArgs = mockUpdate.mock.calls[0][0];
    expect(callArgs.where.id_usuario).toBe(100n);
    expect(callArgs.data.activo).toBe(false);
    expect(callArgs.data.eliminado_en).toBeInstanceOf(Date);
    expect(result.activo).toBe(false);
  });

  it('UsuarioRepository.restore debe restaurar eliminado_en: null y activo: true', async () => {
    const mockUpdate = vi.fn().mockImplementation(async ({ where, data }) => ({
      id_usuario: where.id_usuario,
      activo: data.activo,
      eliminado_en: data.eliminado_en,
    }));

    const mockPrisma = {
      usuario: {
        update: mockUpdate,
      },
    } as any;

    const repo = new UsuarioRepository(mockPrisma);
    const result = await repo.restore(100n);

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const callArgs = mockUpdate.mock.calls[0][0];
    expect(callArgs.where.id_usuario).toBe(100n);
    expect(callArgs.data.activo).toBe(true);
    expect(callArgs.data.eliminado_en).toBeNull();
    expect(result.activo).toBe(true);
    expect(result.eliminado_en).toBeNull();
  });

  it('ContactoEmergenciaRepository.softDelete debe marcar contacto inactivo y eliminado', async () => {
    const mockUpdate = vi.fn().mockImplementation(async ({ where, data }) => ({
      id_contacto: where.id_contacto,
      activo: data.activo,
      eliminado_en: data.eliminado_en,
    }));

    const mockPrisma = {
      contactoEmergencia: {
        update: mockUpdate,
      },
    } as any;

    const repo = new ContactoEmergenciaRepository(mockPrisma);
    const result = await repo.softDelete(45n);

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const callArgs = mockUpdate.mock.calls[0][0];
    expect(callArgs.where.id_contacto).toBe(45n);
    expect(callArgs.data.activo).toBe(false);
    expect(callArgs.data.eliminado_en).toBeInstanceOf(Date);
    expect(result.activo).toBe(false);
  });
});
