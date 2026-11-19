/** Pestaña Auditoría (CU19, CU21) — secciones 4 y 5. */
import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Funnel, User, X } from 'lucide-react';
import {
  Avatar,
  ChipFiltro,
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  EstadoVacio,
  Eyebrow,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { FILTROS_VACIOS, FiltrosSheet, type ValorFiltros } from '../../components/admin/FiltrosSheet';
import { LineaTiempo } from '../../components/admin/LineaTiempo';
import { CalendarioCalor } from '../../components/admin/CalendarioCalor';
import { ahora, obtenerAuditoria, obtenerEstadisticasUsuario, obtenerUsuarios } from './adminApi';
import {
  anioMesLocal,
  desdeInputFecha,
  diasDeDiferencia,
  finDelDia,
  hora,
  inicioDelDia,
  inicioDelMes,
  nombreMes,
  restarDias,
} from './adminFormato';
import type { UsuarioResumen } from './adminTypes';
import { useConsulta } from './useConsulta';

type Periodo = 'hoy' | '7d' | 'mes' | 'fechas';

/** Rango del periodo en America/Guayaquil */
function rangoDe(periodo: Periodo, f: ValorFiltros, ref: Date) {
  if (periodo === 'fechas') {
    return {
      desde: f.desde ? desdeInputFecha(f.desde).toISOString() : undefined,
      hasta: f.hasta ? finDelDia(desdeInputFecha(f.hasta)).toISOString() : ref.toISOString(),
    };
  }
  const desde =
    periodo === 'mes' ? inicioDelMes(ref) : periodo === '7d' ? restarDias(inicioDelDia(ref), 6) : inicioDelDia(ref);
  return { desde: desde.toISOString(), hasta: ref.toISOString() };
}

const TarjetaUsuario: React.FC<{ u: UsuarioResumen; onQuitar: () => void }> = ({ u, onQuitar }) => (
  <Tarjeta className="flex items-center gap-3">
    <Avatar iniciales={u.iniciales} color={u.color} />
    <div className="min-w-0 flex-1">
      <p className="truncate text-base font-extrabold text-[var(--color-text)]">{u.nombre}</p>
      <p className="truncate text-[13px] text-[var(--color-text-secondary)]">{u.correo}</p>
    </div>
    <button
      type="button"
      onClick={onQuitar}
      aria-label="Quitar usuario y ver todos los usuarios"
      className="adm-touch flex cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-icon-bg)]"
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  </Tarjeta>
);

const EstadisticasDeUsuario: React.FC<{ idUsuario: string; ref_: Date }> = ({ idUsuario, ref_ }) => {
  const { anio, mes } = anioMesLocal(ref_);
  const { estado, datos, reintentar } = useConsulta(
    () => obtenerEstadisticasUsuario(idUsuario, anio, mes),
    `est-${idUsuario}-${anio}-${mes}`
  );

  if (estado === 'error') return <EstadoError onReintentar={reintentar} />;
  if (estado === 'cargando' || !datos) return <EstadoCargando tarjetas={2} alto={160} />;

  const ultima = datos.ultimaSesion;
  const dif = ultima ? diasDeDiferencia(new Date(ultima), ref_) : null;
  const textoUltima = dif === null ? '—' : dif === 0 ? 'hoy' : dif === 1 ? 'ayer' : `hace ${dif} días`;

  return (
    <div className="space-y-3">
      <Tarjeta as="section" aria-labelledby="tit-sesiones-mes">
        <Eyebrow as="h2" id="tit-sesiones-mes">
          Sesiones en {nombreMes(mes)}
        </Eyebrow>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="text-[var(--color-text)]">
            <span className="text-[34px] font-black leading-none tabular-nums">{datos.sesionesMes}</span>{' '}
            <span className="text-sm font-bold text-[var(--color-text-secondary)]">sesiones</span>
          </p>
          <div className="text-right text-[13px] leading-snug text-[var(--color-text-secondary)]">
            <p>Prom. {datos.promedioMin} min</p>
            <p>Última: {textoUltima}</p>
            {ultima && <p className="font-bold tabular-nums">{hora(ultima)}</p>}
          </div>
        </div>
        <div className="mt-4">
          <CalendarioCalor anio={anio} mes={mes} hoy={ref_} sesionesPorDia={datos.sesionesPorDia} />
        </div>
      </Tarjeta>

      <Tarjeta as="section" aria-labelledby="tit-secciones">
        <Eyebrow as="h2" id="tit-secciones">
          Secciones más usadas
        </Eyebrow>
        {datos.secciones.length === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--color-text-secondary)]">Sin uso registrado este mes.</p>
        ) : (
          <ul className="mt-3 space-y-3.5">
            {datos.secciones.map((s) => (
              <li key={s.nombre}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-bold text-[var(--color-text)]">{s.nombre}</span>
                  <span className="font-extrabold tabular-nums text-[var(--color-text)]">{s.porcentaje} %</span>
                </div>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-[var(--color-chip)]"
                  role="progressbar"
                  aria-label={s.nombre}
                  aria-valuenow={s.porcentaje}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${s.porcentaje}%`, backgroundColor: s.color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
};

export const AuditoriaScreen: React.FC = () => {
  const ref = ahora();
  const [periodo, setPeriodo] = useState<Periodo>('hoy');
  const [filtros, setFiltros] = useState<ValorFiltros>(FILTROS_VACIOS);
  const [panelAbierto, setPanelAbierto] = useState(false);

  const usuarios = useConsulta(obtenerUsuarios, 'usuarios');
  const listaUsuarios = usuarios.datos ?? [];
  const usuarioSel = listaUsuarios.find((u) => u.id === filtros.idUsuario);

  // La clave depende solo de los filtros elegidos (nunca de la hora actual, que cambia en cada
  // render y provocaba un bucle de peticiones). El rango se calcula al momento de pedir los datos.
  const clave = JSON.stringify([periodo, filtros.desde, filtros.hasta, filtros.idUsuario, filtros.tipos]);
  const eventos = useConsulta(
    () =>
      obtenerAuditoria({
        ...rangoDe(periodo, filtros, ahora()),
        idUsuario: filtros.idUsuario || undefined,
        tipos: filtros.tipos,
      }),
    clave
  );

  const hayFiltrosPanel = useMemo(
    () => filtros.tipos.length > 0 || !!filtros.desde || !!filtros.hasta,
    [filtros]
  );

  const aplicar = (v: ValorFiltros) => {
    setFiltros(v);
    if (v.desde || v.hasta) setPeriodo('fechas');
    else if (periodo === 'fechas') setPeriodo('hoy');
  };

  const elegirPeriodo = (p: Periodo) => {
    setPeriodo(p);
    if (p !== 'fechas') setFiltros((f) => ({ ...f, desde: '', hasta: '' }));
  };

  const textoVacio =
    periodo === 'hoy' ? 'No hay actividad registrada hoy' : 'No hay actividad en este rango';

  const timeline =
    eventos.estado === 'error' ? (
      <EstadoError onReintentar={eventos.reintentar} />
    ) : eventos.estado === 'cargando' || !eventos.datos ? (
      <EstadoCargando tarjetas={3} />
    ) : eventos.datos.length === 0 ? (
      <EstadoVacio titulo={textoVacio} subtexto="Cuando un usuario use la app, aparecerá aquí." />
    ) : (
      <LineaTiempo
        eventos={eventos.datos}
        referencia={ref}
        sinUsuario={!!usuarioSel}
        columnas={!usuarioSel}
      />
    );

  return (
    <>
      <EncabezadoAdmin titulo="Auditoría" />

      {/* Selector de usuario + botón de filtros */}
      <div className="flex items-stretch gap-2">
        <div className="flex-1 lg:max-w-md">
          {usuarioSel ? (
            <TarjetaUsuario u={usuarioSel} onQuitar={() => setFiltros((f) => ({ ...f, idUsuario: '' }))} />
          ) : (
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-primary)]"
              />
              <label htmlFor="sel-usuario" className="adm-sr-only">
                Usuario
              </label>
              <select
                id="sel-usuario"
                value={filtros.idUsuario}
                onChange={(e) => setFiltros((f) => ({ ...f, idUsuario: e.target.value }))}
                disabled={usuarios.estado !== 'listo'}
                className="adm-touch h-full w-full cursor-pointer appearance-none rounded-2xl border border-[var(--color-card-border)] bg-white py-3 pl-11 pr-10 text-[15px] font-bold text-[var(--color-text)]"
              >
                <option value="">Todos los usuarios</option>
                {listaUsuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-text-secondary)]"
              />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPanelAbierto(true)}
          aria-label={hayFiltrosPanel ? 'Abrir filtros (hay filtros aplicados)' : 'Abrir filtros'}
          className={`adm-touch relative flex w-[52px] shrink-0 cursor-pointer items-center justify-center self-start rounded-2xl border ${
            hayFiltrosPanel
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
              : 'border-[var(--color-card-border)] bg-white text-[var(--color-primary)]'
          } ${usuarioSel ? 'h-[74px]' : 'h-[52px]'}`}
        >
          <Funnel className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Chips de periodo */}
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Periodo">
        <ChipFiltro activo={periodo === 'hoy'} onClick={() => elegirPeriodo('hoy')}>
          Hoy
        </ChipFiltro>
        <ChipFiltro activo={periodo === '7d'} onClick={() => elegirPeriodo('7d')}>
          7 días
        </ChipFiltro>
        <ChipFiltro activo={periodo === 'mes'} onClick={() => elegirPeriodo('mes')}>
          Este mes
        </ChipFiltro>
        <ChipFiltro
          activo={periodo === 'fechas'}
          icono={<Calendar className="h-4 w-4" />}
          onClick={() => setPanelAbierto(true)}
        >
          Fechas
        </ChipFiltro>
      </div>

      <div className="mt-5" aria-busy={eventos.actualizando || undefined}>
        {usuarioSel ? (
          <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
            <EstadisticasDeUsuario idUsuario={usuarioSel.id} ref_={ref} />
            <div>{timeline}</div>
          </div>
        ) : (
          timeline
        )}
      </div>

      <FiltrosSheet
        abierto={panelAbierto}
        modo="auditoria"
        usuarios={listaUsuarios}
        valor={filtros}
        onCerrar={() => setPanelAbierto(false)}
        onAplicar={aplicar}
      />
    </>
  );
};
