/**
 * Layout del Panel Administrativo.
 * Móvil: barra de navegación inferior de 5 pestañas (sin botón SOS).
 * PC (≥1024 px): barra superior con pestañas segmentadas y datos de sesión.
 */
import React, { Suspense } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, Bug, LayoutGrid, LogOut, MessageSquare, User } from 'lucide-react';
import './admin.css';
import { useApp } from '../../context/AppContext';
import { AdminProvider, useAdmin } from './AdminContext';
import { Avatar, Boton, Etiqueta, Eyebrow } from '../../components/admin/AdminUi';
import { COLOR_AVATAR } from './adminPaleta';

/** Iniciales del nombre de la sesión: primera letra del nombre y del apellido */
function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
  return (p[0] ?? '').slice(0, 2).toUpperCase() || '?';
}

interface Pestana {
  a: string;
  texto: string;
  icono: React.ComponentType<{ className?: string }>;
  fin?: boolean;
  soloMovil?: boolean;
}

const PESTANAS: Pestana[] = [
  { a: '/admin', texto: 'Resumen', icono: LayoutGrid, fin: true },
  { a: '/admin/auditoria', texto: 'Auditoría', icono: Activity },
  { a: '/admin/comentarios', texto: 'Comentarios', icono: MessageSquare },
  { a: '/admin/errores', texto: 'Errores', icono: Bug },
  { a: '/admin/cuenta', texto: 'Cuenta', icono: User, soloMovil: true },
];

const BadgeConteo: React.FC<{ n: number; className?: string }> = ({ n, className = '' }) =>
  n > 0 ? (
    <span
      aria-hidden="true"
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-sos)] px-1 text-[11px] font-extrabold text-white ${className}`}
    >
      {n}
    </span>
  ) : null;

const etiquetaPestana = (p: Pestana, nuevos: number) =>
  p.a === '/admin/comentarios' && nuevos > 0
    ? `${p.texto}, ${nuevos} ${nuevos === 1 ? 'comentario nuevo' : 'comentarios nuevos'}`
    : p.texto;

/** Barra inferior (móvil) */
const NavInferior: React.FC = () => {
  const { nuevos, estadoComentarios } = useAdmin();
  const conteo = estadoComentarios === 'listo' ? nuevos : 0;
  return (
    <nav
      aria-label="Navegación de administración"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-[var(--color-card-border)] bg-white px-1.5 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="flex h-[68px] items-center justify-around">
        {PESTANAS.map((p) => {
          const Icono = p.icono;
          return (
            <li key={p.a} className="flex-1">
              <NavLink
                to={p.a}
                end={p.fin}
                aria-label={etiquetaPestana(p, conteo)}
                className={({ isActive }) =>
                  `adm-touch relative mx-0.5 flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] transition-colors ${
                    isActive
                      ? 'bg-[var(--color-icon-bg)] font-extrabold text-[var(--color-primary)]'
                      : 'font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]'
                  }`
                }
              >
                <span className="relative">
                  <Icono className="h-[22px] w-[22px]" />
                  {p.a === '/admin/comentarios' && (
                    <BadgeConteo n={conteo} className="absolute -right-3 -top-2" />
                  )}
                </span>
                <span className="mt-1">{p.texto}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

/** Barra superior (PC) */
const NavSuperior: React.FC<{ onSalir: () => void; correo: string; nombre: string }> = ({ onSalir, correo, nombre }) => {
  const { nuevos, estadoComentarios } = useAdmin();
  const conteo = estadoComentarios === 'listo' ? nuevos : 0;
  return (
    <header className="sticky top-0 z-30 hidden border-b border-[var(--color-card-border)] bg-white/95 backdrop-blur lg:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-8 py-3">
        <div>
          <Eyebrow>ADMINISTRACIÓN</Eyebrow>
          <p className="text-xl font-black leading-tight text-[var(--color-text)]">Panel</p>
        </div>

        <nav aria-label="Navegación de administración">
          <ul className="flex items-center gap-1 rounded-2xl bg-[var(--color-bg)] p-1">
            {PESTANAS.filter((p) => !p.soloMovil).map((p) => {
              const Icono = p.icono;
              return (
                <li key={p.a}>
                  <NavLink
                    to={p.a}
                    end={p.fin}
                    aria-label={etiquetaPestana(p, conteo)}
                    className={({ isActive }) =>
                      `adm-touch flex items-center gap-2 rounded-xl px-4 text-sm transition-colors ${
                        isActive
                          ? 'bg-white font-extrabold text-[var(--color-primary)] shadow-[0_1px_4px_rgba(33,42,55,0.12)]'
                          : 'font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]'
                      }`
                    }
                  >
                    <Icono className="h-[18px] w-[18px]" />
                    {p.texto}
                    {p.a === '/admin/comentarios' && <BadgeConteo n={conteo} />}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-4">
          <Etiqueta variante="enLinea" punto>
            En línea
          </Etiqueta>
          <div className="flex items-center gap-2.5">
            <Avatar iniciales={iniciales(nombre)} color={COLOR_AVATAR.marino} />
            <div className="leading-tight">
              <p className="text-sm font-extrabold text-[var(--color-text)]">{nombre}</p>
              <p className="text-xs text-[var(--color-text-secondary)]">{correo}</p>
            </div>
          </div>
          <Boton variante="peligro" onClick={onSalir} icono={<LogOut className="h-4 w-4" />}>
            Cerrar sesión
          </Boton>
        </div>
      </div>
    </header>
  );
};

export const AdminLayout: React.FC = () => {
  const { logout, userEmail, userName } = useApp();
  const navigate = useNavigate();

  const salir = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="admin-scope min-h-screen">
      <AdminProvider>
        <NavSuperior onSalir={salir} correo={userEmail} nombre={userName} />
        <main className="mx-auto max-w-md px-4 pb-28 pt-6 lg:max-w-7xl lg:px-8 lg:pb-12 lg:pt-8">
          {/* Las pantallas del panel se cargan aparte; la navegación queda visible mientras tanto */}
          <Suspense
            fallback={
              <p role="status" className="text-sm font-semibold text-[#586B7B]">
                Cargando…
              </p>
            }
          >
            <Outlet context={{ salir }} />
          </Suspense>
        </main>
        <NavInferior />
      </AdminProvider>
    </div>
  );
};

export interface AdminOutletContext {
  salir: () => void;
}
