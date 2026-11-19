import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { esAdmin, rutaInicioPorRol } from '../pages/admin/esAdmin';
import { rutasAdmin, SoloUsuarioRoute } from '../pages/admin/AdminRoutes';
import {
  claveDia,
  diasDeDiferencia,
  etiquetaGrupoDia,
  fechaLarga,
  hora,
  inicioDelDia,
  sanearTextoTecnico,
} from '../pages/admin/adminFormato';

// ---------------------------------------------------------------
// Backend simulado (solo pruebas). El panel no tiene datos de ejemplo:
// todo lo que muestra sale de estas respuestas de /api/admin/*.
// ---------------------------------------------------------------

type Respuesta = { status?: number; body: unknown } | 'caido';
let rutas: Record<string, Respuesta> = {};
let llamadas: { url: string; method: string }[] = [];

const RESUMEN_VACIO = {
  usuariosActivosHoy: 0,
  diferenciaVsAyer: 0,
  sesionesMes: 0,
  promedioDuracionMin: 0,
  alertasSosMes: 0,
  ultimaAlertaSos: null,
  comentariosNuevos: 0,
  errores24h: { error: 0, advertencia: 0, info: 0, total: 0 },
  actividadReciente: [],
};

const comentarioApi = (id: string, estado: 'NUEVO' | 'REVISADO') => ({
  id,
  idUsuario: '7',
  usuario: 'Usuaria Prueba',
  iniciales: 'UP',
  texto: `Comentario ${id}`,
  seccion: null,
  fecha: new Date().toISOString(),
  estado,
  revisadoPor: estado === 'REVISADO' ? 'Administrador' : null,
  revisadoEn: estado === 'REVISADO' ? new Date().toISOString() : null,
});

function backend(base: Record<string, Respuesta>) {
  rutas = {
    '/api/admin/comentarios/contadores': { body: { nuevos: 0, revisados: 0, todos: 0 } },
    '/api/admin/comentarios': { body: { datos: [], total: 0, pagina: 1, limite: 100 } },
    '/api/admin/resumen': { body: RESUMEN_VACIO },
    '/api/admin/errores/contadores': { body: { error: 0, advertencia: 0, info: 0 } },
    '/api/admin/errores': { body: { datos: [], total: 0, pagina: 1, limite: 100 } },
    '/api/admin/auditoria': { body: { dias: [], total: 0, pagina: 1, limite: 100 } },
    '/api/admin/usuarios': { body: [] },
    ...base,
  };
}

beforeEach(() => {
  llamadas = [];
  backend({});
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const ruta = new URL(url, 'http://x').pathname;
      llamadas.push({ url, method: init?.method ?? 'GET' });
      // La ruta más específica primero (contadores antes que la lista)
      const clave = Object.keys(rutas)
        .sort((a, b) => b.length - a.length)
        .find((k) => ruta === k || (k.endsWith('/') && ruta.startsWith(k)) || ruta.startsWith(`${k}/`) || ruta === k);
      const r = clave ? rutas[clave] : { status: 404, body: {} };
      if (r === 'caido') throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
    })
  );
});

afterEach(() => vi.unstubAllGlobals());

function iniciarSesion(correo: string, rol: string | null) {
  localStorage.setItem('asistente_user_email', correo);
  localStorage.setItem('asistente_user_name', correo === 'admin123@gmail.com' ? 'Administrador' : 'Usuaria Prueba');
  localStorage.setItem('asistente_is_logged_in', 'true');
  if (rol) {
    localStorage.setItem('asistente_token', 'token-de-prueba');
    localStorage.setItem('asistente_user_rol', rol);
  }
}

function montar(ruta: string) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route
            path="/inicio"
            element={
              <SoloUsuarioRoute>
                <p>Pantalla de inicio del usuario</p>
              </SoloUsuarioRoute>
            }
          />
          <Route path="/login" element={<p>Pantalla de login</p>} />
          {rutasAdmin}
        </Routes>
      </MemoryRouter>
    </AppProvider>
  );
}

describe('esAdmin (fuente única del rol)', () => {
  it('usa el rol del backend y, sin conexión, el correo administrativo', () => {
    expect(esAdmin({ correo: 'cualquiera@gmail.com', rol: 'ADMIN' })).toBe(true);
    expect(esAdmin({ correo: 'admin123@gmail.com', rol: 'USUARIO_NO_VIDENTE' })).toBe(false);
    expect(esAdmin({ correo: ' Admin123@Gmail.com ' })).toBe(true);
    expect(esAdmin({ correo: 'otra@gmail.com' })).toBe(false);
    expect(esAdmin(null)).toBe(false);
    expect(rutaInicioPorRol({ rol: 'ADMIN' })).toBe('/admin');
    expect(rutaInicioPorRol({ rol: 'USUARIO_NO_VIDENTE' })).toBe('/inicio');
  });
});

describe('Rutas protegidas por rol', () => {
  beforeEach(() => localStorage.clear());

  it('un usuario normal que abre /admin vuelve a su Inicio', () => {
    iniciarSesion('usuaria@gmail.com', 'USUARIO_NO_VIDENTE');
    montar('/admin/errores');
    expect(screen.getByText('Pantalla de inicio del usuario')).toBeInTheDocument();
  });

  it('el admin que abre /inicio va al Resumen', async () => {
    iniciarSesion('admin123@gmail.com', 'ADMIN');
    montar('/inicio');
    expect(await screen.findByRole('heading', { name: 'Resumen' })).toBeInTheDocument();
  });

  it('sin sesión, /admin manda a login', () => {
    montar('/admin');
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });
});

describe('Panel administrativo con datos del backend', () => {
  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('admin123@gmail.com', 'ADMIN');
  });

  it('envía el token y, con la base vacía, muestra los KPI en 0 y sin botón SOS', async () => {
    montar('/admin');
    const nav = screen.getAllByRole('navigation', { name: 'Navegación de administración' });
    const movil = nav[nav.length - 1];
    for (const t of ['Resumen', 'Auditoría', 'Errores', 'Cuenta']) {
      expect(within(movil).getByRole('link', { name: t })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /SOS/i })).not.toBeInTheDocument();
    const indicadores = (await screen.findAllByRole('list', { name: 'Indicadores principales' }))[0];
    expect(within(indicadores).getByText('Usuarios activos hoy')).toBeInTheDocument();
    expect(within(indicadores).getAllByText('0').length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText('Igual que ayer').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sin alertas').length).toBeGreaterThan(0);

    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const [, init] = fetchMock.mock.calls.find(([u]) => String(u).includes('/api/admin/resumen'))!;
    expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer token-de-prueba' });
  });

  it('muestra los valores reales del resumen y la diferencia negativa con ayer', async () => {
    backend({
      '/api/admin/resumen': {
        body: { ...RESUMEN_VACIO, usuariosActivosHoy: 4, diferenciaVsAyer: -2, sesionesMes: 31, promedioDuracionMin: 14 },
      },
    });
    montar('/admin');
    expect((await screen.findAllByText('31')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Prom. 14 min').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 menos que ayer/).length).toBeGreaterThan(0);
  });

  it('marcar revisado usa la respuesta del servidor para tarjeta, pestañas y badge', async () => {
    backend({
      '/api/admin/comentarios/contadores': { body: { nuevos: 2, revisados: 1, todos: 3 } },
      '/api/admin/comentarios': {
        body: { datos: [comentarioApi('1', 'NUEVO'), comentarioApi('2', 'NUEVO'), comentarioApi('3', 'REVISADO')], total: 3, pagina: 1, limite: 100 },
      },
    });
    montar('/admin/comentarios');
    expect(await screen.findByRole('tab', { name: 'Nuevos · 2' })).toBeInTheDocument();

    rutas['/api/admin/comentarios/1/revisado'] = {
      body: { comentario: comentarioApi('1', 'REVISADO'), contadores: { nuevos: 1, revisados: 2, todos: 3 } },
    };
    fireEvent.click(screen.getAllByRole('button', { name: 'Marcar revisado el comentario de Usuaria Prueba' })[0]);

    expect(await screen.findByText('Comentario marcado como revisado')).toBeInTheDocument();
    expect(llamadas.some((l) => l.method === 'PATCH' && l.url.includes('/api/admin/comentarios/1/revisado'))).toBe(true);
    expect(screen.getByRole('tab', { name: 'Nuevos · 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Revisados · 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Todos · 3' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Comentarios, 1 comentario nuevo' }).length).toBeGreaterThan(0);
  });

  it('si el PATCH falla, avisa y no cambia nada', async () => {
    backend({
      '/api/admin/comentarios/contadores': { body: { nuevos: 1, revisados: 0, todos: 1 } },
      '/api/admin/comentarios': { body: { datos: [comentarioApi('1', 'NUEVO')], total: 1, pagina: 1, limite: 100 } },
    });
    montar('/admin/comentarios');
    expect(await screen.findByRole('tab', { name: 'Nuevos · 1' })).toBeInTheDocument();
    rutas['/api/admin/comentarios/1/revisado'] = { status: 500, body: {} };
    fireEvent.click(screen.getByRole('button', { name: 'Marcar revisado el comentario de Usuaria Prueba' }));
    expect(await screen.findByText('No se pudo marcar el comentario. Inténtalo otra vez.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Nuevos · 1' })).toBeInTheDocument();
  });

  it('errores: los contadores vienen del endpoint de contadores', async () => {
    backend({ '/api/admin/errores/contadores': { body: { error: 3, advertencia: 4, info: 9 } } });
    montar('/admin/errores');
    const totales = await screen.findByRole('list', { name: 'Totales del periodo' });
    expect(within(totales).getByText('3')).toBeInTheDocument();
    expect(within(totales).getByText('4')).toBeInTheDocument();
    expect(within(totales).getByText('9')).toBeInTheDocument();
    expect(await screen.findByText('No hay errores registrados')).toBeInTheDocument();
  });

  it('con el backend apagado muestra el estado de error con Reintentar', async () => {
    backend({ '/api/admin/resumen': 'caido', '/api/admin/errores': 'caido' });
    montar('/admin');
    expect(await screen.findByText('No se pudo cargar el registro')).toBeInTheDocument();
    backend({});
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));
    expect((await screen.findAllByText('Usuarios activos hoy')).length).toBeGreaterThan(0);
  });
});

describe('Sin bucle de recargas', () => {
  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('admin123@gmail.com', 'ADMIN');
  });

  const contar = (ruta: string) => llamadas.filter((l) => new URL(l.url, 'http://x').pathname === ruta).length;
  const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it('Auditoría pide los datos una sola vez al entrar y otra al cambiar el filtro', async () => {
    montar('/admin/auditoria');
    expect(await screen.findByText('No hay actividad registrada hoy')).toBeInTheDocument();
    await esperar(300);
    expect(contar('/api/admin/auditoria')).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: '7 días' }));
    expect(await screen.findByText('No hay actividad en este rango')).toBeInTheDocument();
    await esperar(300);
    expect(contar('/api/admin/auditoria')).toBe(2);
  });

  it('Errores pide lista y contadores una sola vez al entrar', async () => {
    montar('/admin/errores');
    expect(await screen.findByText('No hay errores registrados')).toBeInTheDocument();
    await esperar(300);
    expect(contar('/api/admin/errores')).toBe(1);
    expect(contar('/api/admin/errores/contadores')).toBe(1);
  });
});

describe('Zona horaria America/Guayaquil', () => {
  // 23:30 del lunes 16 de noviembre en Guayaquil = 04:30 UTC del martes 17
  const actividad = '2026-11-17T04:30:00.000Z';
  const ref = new Date('2026-11-17T04:50:00.000Z'); // 23:50 local del mismo lunes

  it('una actividad a las 23:30 locales cuenta como "hoy", no como mañana', () => {
    expect(claveDia(new Date(actividad))).toBe('2026-11-16');
    expect(hora(actividad)).toBe('23:30');
    expect(diasDeDiferencia(new Date(actividad), ref)).toBe(0);
    expect(etiquetaGrupoDia(actividad, ref)).toBe('HOY · LUNES 16 NOV');
    expect(fechaLarga(ref)).toBe('Lunes, 16 de noviembre de 2026');
    expect(inicioDelDia(ref).toISOString()).toBe('2026-11-16T05:00:00.000Z');
  });
});

describe('Saneado del detalle técnico', () => {
  it('oculta tokens, contraseñas e imágenes', () => {
    const s = sanearTextoTecnico(
      'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.abc123 password=secreto123 img=data:image/png;base64,iVBORw0KGgo='
    );
    expect(s).not.toMatch(/eyJhbGci|secreto123|iVBORw0KGgo/);
    expect(s).toContain('[IMAGEN OMITIDA]');
  });
});
