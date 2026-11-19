import { describe, expect, it, vi } from 'vitest';

// Guardia del panel con Prisma simulado: el usuario 1 es ADMIN, el 2 no.
vi.mock('../../src/config/database.js', () => {
  const prisma = {
    usuario: {
      findFirst: vi.fn(async ({ where }: any) =>
        where.id_usuario === 1n && where.rol?.nombre === 'ADMIN' ? { id_usuario: 1n } : null
      ),
    },
  };
  return { default: prisma, prisma };
});

import { buildApp } from '../../src/app.js';
import { claveDia, inicioDelDia, inicioDelMes, partesLocales } from '../../src/utils/zonaHoraria.js';
import { inicialesDe, sanearTextoTecnico } from '../../src/utils/sanear.js';

describe('Zona horaria America/Guayaquil', () => {
  it('una actividad a las 23:30 locales pertenece a ese día y no al siguiente (UTC)', () => {
    const d = new Date('2026-11-17T04:30:00.000Z'); // 23:30 del 16 en Guayaquil
    expect(claveDia(d)).toBe('2026-11-16');
    expect(partesLocales(d)).toEqual({ anio: 2026, mes: 10, dia: 16 });
    expect(inicioDelDia(d).toISOString()).toBe('2026-11-16T05:00:00.000Z');
    expect(inicioDelMes(d).toISOString()).toBe('2026-11-01T05:00:00.000Z');
  });
});

describe('Saneado de texto técnico', () => {
  it('quita tokens, contraseñas, claves, hashes e imágenes', () => {
    const s = sanearTextoTecnico(
      'Authorization: Bearer abc.def password=secreto123 key=AIzaSyA1234567890abcdefghijk $argon2id$v=19$m=65536$xyz data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    );
    expect(s).not.toMatch(/secreto123|AIzaSy|argon2id|\/9j\/4AAQ|abc\.def/);
  });

  it('calcula las iniciales con nombre y apellido', () => {
    expect(inicialesDe('María José', 'Torres')).toBe('MT');
    expect(inicialesDe('Administrador', '')).toBe('AD');
  });
});

describe('Guardia de /api/admin/*', () => {
  const app = buildApp();
  const token = (id: string, rol: string) => app.jwt.sign({ id_usuario: id, correo: 'x@x.com', rol });

  it('sin token responde 401', async () => {
    await app.ready();
    for (const url of ['/api/admin/resumen', '/api/admin/errores', '/api/admin/cuenta']) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
    }
    const patch = await app.inject({ method: 'PATCH', url: '/api/admin/comentarios/1/revisado' });
    expect(patch.statusCode).toBe(401);
  });

  it('un usuario sin rol ADMIN en la base responde 403, aunque el token diga ADMIN', async () => {
    await app.ready();
    const r = await app.inject({
      method: 'GET',
      url: '/api/admin/resumen',
      headers: { authorization: `Bearer ${token('2', 'ADMIN')}` },
    });
    expect(r.statusCode).toBe(403);
  });
});
