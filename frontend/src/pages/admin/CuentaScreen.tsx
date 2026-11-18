/** Pestaña Cuenta — reemplaza a Ajustes para el administrador (sección 2.4). */
import React from 'react';
import { useOutletContext } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import {
  Avatar,
  Boton,
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  Etiqueta,
  Eyebrow,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { ahora, obtenerCuenta } from './adminApi';
import { fechaRelativaCorta } from './adminFormato';
import { COLOR_AVATAR } from './adminPaleta';
import type { AdminOutletContext } from './AdminLayout';
import { useConsulta } from './useConsulta';

export const CuentaScreen: React.FC = () => {
  const { salir } = useOutletContext<AdminOutletContext>();
  const ref = ahora();
  const { estado, datos: cuenta, reintentar } = useConsulta(obtenerCuenta, 'cuenta-admin');

  const botonSalir = (
    <Boton variante="peligro" ancho className="mt-5 py-3" onClick={salir} icono={<LogOut className="h-4 w-4" />}>
      Cerrar sesión
    </Boton>
  );

  if (estado === 'error') {
    return (
      <div className="lg:max-w-xl">
        <EncabezadoAdmin titulo="Cuenta" />
        <EstadoError onReintentar={reintentar} />
        {botonSalir}
      </div>
    );
  }

  if (estado === 'cargando' || !cuenta) {
    return (
      <div className="lg:max-w-xl">
        <EncabezadoAdmin titulo="Cuenta" />
        <EstadoCargando tarjetas={2} alto={88} />
        {botonSalir}
      </div>
    );
  }

  return (
    <div className="lg:max-w-xl">
      <EncabezadoAdmin titulo="Cuenta" />

      <Tarjeta className="flex items-center gap-4">
        <Avatar iniciales={cuenta.iniciales} color={COLOR_AVATAR.marino} tamano="lg" />
        <div className="min-w-0">
          <p className="text-lg font-black text-[var(--color-text)]">{cuenta.nombre}</p>
          <p className="truncate text-[13px] text-[var(--color-text-secondary)]">{cuenta.correo}</p>
          <Etiqueta variante="info" icono={<ShieldCheck className="h-3.5 w-3.5" />} className="mt-2">
            Rol {cuenta.rol}
          </Etiqueta>
        </div>
      </Tarjeta>

      <Tarjeta as="section" aria-labelledby="tit-sesion" className="mt-3">
        <Eyebrow as="h2" id="tit-sesion">
          Sesión
        </Eyebrow>
        <dl className="mt-2 divide-y divide-[var(--color-card-border)]">
          {[
            ['INICIÓ', cuenta.sesionActual ? fechaRelativaCorta(cuenta.sesionActual.inicio, ref) : '—'],
            ['DISPOSITIVO', cuenta.sesionActual?.dispositivo ?? '—'],
            ['ÚLTIMA VEZ', cuenta.ultimaVez ? fechaRelativaCorta(cuenta.ultimaVez, ref) : '—'],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 py-3">
              <dt className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--color-text-secondary)]">{k}</dt>
              <dd className="text-sm font-bold text-[var(--color-text)]">{v}</dd>
            </div>
          ))}
        </dl>
      </Tarjeta>

      {botonSalir}
    </div>
  );
};
