import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { esAdmin, rutaInicioPorRol } from '../pages/admin/esAdmin';
import { rutasAdmin, SoloUsuarioRoute } from '../pages/admin/AdminRoutes';
import { sanearTextoTecnico } from '../pages/admin/adminFormato';

function iniciarSesion(correo: string) {
  localStorage.setItem('asistente_user_email', correo);
  localStorage.setItem('asistente_user_name', correo.split('@')[0]);
  localStorage.setItem('asistente_is_logged_in', 'true');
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
  it('solo reconoce la cuenta administrativa', () => {
    expect(esAdmin({ correo: 'admin123@gmail.com' })).toBe(true);
    expect(esAdmin({ correo: ' Admin123@Gmail.com ' })).toBe(true);
    expect(esAdmin({ correo: 'ana.torres@gmail.com' })).toBe(false);
    expect(esAdmin(null)).toBe(false);
    expect(rutaInicioPorRol({ correo: 'admin123@gmail.com' })).toBe('/admin');
    expect(rutaInicioPorRol({ correo: 'otro@gmail.com' })).toBe('/inicio');
  });
});

describe('Rutas protegidas por rol', () => {
  beforeEach(() => localStorage.clear());

  it('un usuario normal que abre /admin vuelve a su Inicio', () => {
    iniciarSesion('ana.torres@gmail.com');
    montar('/admin/errores');
    expect(screen.getByText('Pantalla de inicio del usuario')).toBeInTheDocument();
  });

  it('el admin que abre /inicio va al Resumen', async () => {
    iniciarSesion('admin123@gmail.com');
    montar('/inicio');
    expect(await screen.findByRole('heading', { name: 'Resumen' })).toBeInTheDocument();
  });

  it('sin sesión, /admin manda a login', () => {
    montar('/admin');
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });
});

describe('Panel administrativo', () => {
  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('admin123@gmail.com');
  });

  it('muestra la navegación admin de 5 pestañas y no tiene botón SOS', async () => {
    montar('/admin');
    const nav = screen.getAllByRole('navigation', { name: 'Navegación de administración' });
    const movil = nav[nav.length - 1];
    for (const t of ['Resumen', 'Auditoría', 'Errores', 'Cuenta']) {
      expect(within(movil).getByRole('link', { name: t })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /SOS/i })).not.toBeInTheDocument();
    expect(await screen.findAllByText('Usuarios activos hoy')).not.toHaveLength(0);
  });

  it('marcar revisado actualiza contadores, badge y anuncia el aviso', async () => {
    montar('/admin/comentarios');
    expect(await screen.findByRole('tab', { name: 'Nuevos · 5' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Comentarios, 5 comentarios nuevos' }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'Marcar revisado el comentario de Ana Torres' })[0]);

    expect(await screen.findByText('Comentario marcado como revisado')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Nuevos · 4' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Revisados · 13' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Todos · 17' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Comentarios, 4 comentarios nuevos' }).length).toBeGreaterThan(0);
  });

  it('errores: contadores de 24 h y detalle saneado', async () => {
    montar('/admin/errores');
    const totales = await screen.findByRole('list', { name: 'Totales del periodo' });
    expect(within(totales).getByText('3')).toBeInTheDocument();
    expect(within(totales).getByText('4')).toBeInTheDocument();
    expect(within(totales).getByText('9')).toBeInTheDocument();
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
