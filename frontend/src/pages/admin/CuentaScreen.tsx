/** Pestaña Cuenta — reemplaza a Ajustes para el administrador (sección 2.4). */
import React from 'react';
import { useOutletContext } from 'react-router-dom';
import { Eye, LogOut, ShieldCheck } from 'lucide-react';
import {
  Avatar,
  Boton,
  EncabezadoAdmin,
  EstadoCargando,
  Etiqueta,
  Eyebrow,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { useApp } from '../../context/AppContext';
import { ahora, obtenerSesionAdmin } from './adminApi';
import { fechaRelativaCorta } from './adminFormato';
import { COLOR_AVATAR } from './adminMockData';
import { CORREO_ADMIN } from './esAdmin';
import type { AdminOutletContext } from './AdminLayout';
import { useConsulta } from './useConsulta';

export const CuentaScreen: React.FC = () => {
  const { userEmail } = useApp();
  const { salir } = useOutletContext<AdminOutletContext>();
  const ref = ahora();
  const sesion = useConsulta(obtenerSesionAdmin, 'sesion-admin');

  return (
    <div className="lg:max-w-xl">
      <EncabezadoAdmin titulo="Cuenta" />

      <Tarjeta className="flex items-center gap-4">
        <Avatar iniciales="AD" color={COLOR_AVATAR.marino} tamano="lg" />
        <div className="min-w-0">
          <p className="text-lg font-black text-[var(--color-text)]">Administrador</p>
          <p className="truncate text-[13px] text-[var(--color-text-secondary)]">{userEmail || CORREO_ADMIN}</p>
          <Etiqueta variante="info" icono={<ShieldCheck className="h-3.5 w-3.5" />} className="mt-2">
            Rol ADMIN
          </Etiqueta>
        </div>
      </Tarjeta>

      <Tarjeta as="section" aria-labelledby="tit-sesion" className="mt-3">
        <Eyebrow as="h2" id="tit-sesion">
          Sesión
        </Eyebrow>
        {sesion.estado !== 'listo' || !sesion.datos ? (
          <div className="mt-3">
            <EstadoCargando tarjetas={1} alto={64} />
          </div>
        ) : (
          <dl className="mt-2 divide-y divide-[var(--color-card-border)]">
            {[
              ['INICIÓ', fechaRelativaCorta(sesion.datos.inicio, ref)],
              ['DISPOSITIVO', sesion.datos.dispositivo],
              ['ÚLTIMA VEZ', sesion.datos.ultimaVez ? fechaRelativaCorta(sesion.datos.ultimaVez, ref) : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--color-text-secondary)]">{k}</dt>
                <dd className="text-sm font-bold text-[var(--color-text)]">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Tarjeta>

      <Tarjeta tono="crema" className="mt-3 flex gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-icon-bg)] text-[var(--color-primary)]"
        >
          <Eye className="h-5 w-5" />
        </span>
        <p className="text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
          <strong className="font-extrabold text-[var(--color-text)]">Cuenta solo de consulta.</strong> No usa
          detección, escáner ni contactos, por eso no tiene Historial, Contactos ni SOS.
        </p>
      </Tarjeta>

      <Boton variante="peligro" ancho className="mt-5 py-3" onClick={salir} icono={<LogOut className="h-4 w-4" />}>
        Cerrar sesión
      </Boton>
    </div>
  );
};
