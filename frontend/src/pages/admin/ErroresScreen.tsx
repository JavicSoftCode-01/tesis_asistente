/** Pestaña Errores (CU20, CU21) — sección 7.1. */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Funnel, User } from 'lucide-react';
import {
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  EstadoVacio,
  EtiquetaNivel,
  EtiquetaOrigen,
} from '../../components/admin/AdminUi';
import { FILTROS_VACIOS, FiltrosSheet, type ValorFiltros } from '../../components/admin/FiltrosSheet';
import { ahora, obtenerContadoresErrores, obtenerErrores, obtenerUsuarios } from './adminApi';
import { desdeInputFecha, finDelDia, hora, inicioDelDia, inicioDelMes, restarDias } from './adminFormato';
import type { NivelRegistro, OrigenRegistro, RegistroError } from './adminTypes';
import { useConsulta } from './useConsulta';

type Ventana = '24h' | '7d' | 'mes';

const FRANJA: Record<NivelRegistro, string> = {
  ERROR: 'var(--color-sos)',
  ADVERTENCIA: 'var(--color-warning)',
  INFO: 'var(--color-primary)',
};

const NOMBRE_NIVEL: Record<NivelRegistro, string> = {
  ERROR: 'Error',
  ADVERTENCIA: 'Advertencia',
  INFO: 'Información',
};

/** Rango de la ventana en America/Guayaquil */
function rango(v: Ventana, f: ValorFiltros, ref: Date) {
  if (f.desde || f.hasta) {
    return {
      desde: f.desde ? desdeInputFecha(f.desde).toISOString() : undefined,
      hasta: f.hasta ? finDelDia(desdeInputFecha(f.hasta)).toISOString() : ref.toISOString(),
    };
  }
  if (v === '24h') return { desde: new Date(ref.getTime() - 86_400_000).toISOString(), hasta: ref.toISOString() };
  const d = v === '7d' ? restarDias(inicioDelDia(ref), 6) : inicioDelMes(ref);
  return { desde: d.toISOString(), hasta: ref.toISOString() };
}

const Contador: React.FC<{ etiqueta: string; n: number; nivel: NivelRegistro }> = ({ etiqueta, n, nivel }) => {
  const estilos =
    nivel === 'ERROR'
      ? 'bg-[var(--color-sos-light)] border-[var(--color-sos-border)] text-[var(--color-sos-text)]'
      : nivel === 'ADVERTENCIA'
        ? 'bg-[var(--color-warning-light)] border-[var(--color-warning-border)] text-[var(--color-warning-text)]'
        : 'bg-white border-[var(--color-card-border)] text-[var(--color-primary)]';
  return (
    <li className={`rounded-2xl border p-3.5 ${estilos}`}>
      <p className="text-[11px] font-extrabold tracking-[0.08em]">{etiqueta}</p>
      <p className="mt-1 text-[30px] font-black leading-none tabular-nums">{n}</p>
    </li>
  );
};

const TarjetaRegistro: React.FC<{ r: RegistroError }> = ({ r }) => {
  const linea = [r.usuario, r.ruta ?? r.dispositivo].filter(Boolean).join(' · ');
  return (
    <Link
      to={`/admin/errores/${r.id}`}
      aria-label={`${NOMBRE_NIVEL[r.nivel]} de ${r.origen === 'APP' ? 'la app' : 'el servidor'} a las ${hora(
        r.fecha
      )}: ${r.mensaje}. Ver detalle`}
      className="block overflow-hidden rounded-2xl border border-[var(--color-card-border)] bg-white transition-shadow hover:shadow-[0_2px_10px_rgba(33,42,55,0.08)]"
    >
      <div className="flex">
        <span aria-hidden="true" className="w-1.5 shrink-0" style={{ backgroundColor: FRANJA[r.nivel] }} />
        <div className="min-w-0 flex-1 p-4">
          <div className="flex items-center gap-2">
            <EtiquetaNivel nivel={r.nivel} />
            <EtiquetaOrigen origen={r.origen} />
            <time dateTime={r.fecha} className="ml-auto text-xs font-bold tabular-nums text-[var(--color-text-secondary)]">
              {hora(r.fecha)}
            </time>
          </div>
          <p className="mt-2.5 text-[15px] font-extrabold leading-snug text-[var(--color-text)]">{r.mensaje}</p>
          {linea && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)]">
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{linea}</span>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};

const chipSelect =
  'adm-touch cursor-pointer appearance-none rounded-full border py-2 pl-4 pr-9 text-sm font-bold';

export const ErroresScreen: React.FC = () => {
  const [ventana, setVentana] = useState<Ventana>('24h');
  const [filtros, setFiltros] = useState<ValorFiltros>(FILTROS_VACIOS);
  const [panel, setPanel] = useState(false);

  const usuarios = useConsulta(obtenerUsuarios, 'usuarios');
  // Los contadores (de todos los niveles) y la lista (filtrada por nivel) los calcula el servidor
  // La clave depende solo de los filtros (no de la hora actual); el rango se calcula al pedir los datos
  const consulta = useConsulta(
    async () => {
      const base = {
        ...rango(ventana, filtros, ahora()),
        idUsuario: filtros.idUsuario || undefined,
        origenes: filtros.origenes,
      };
      const [lista, contadores] = await Promise.all([
        obtenerErrores({ ...base, niveles: filtros.niveles }),
        obtenerContadoresErrores(base),
      ]);
      return { lista, contadores };
    },
    JSON.stringify([ventana, filtros.desde, filtros.hasta, filtros.idUsuario, filtros.origenes, filtros.niveles])
  );

  const lista = consulta.datos?.lista ?? [];
  const contadores = consulta.datos?.contadores;
  const cuenta = (n: NivelRegistro) =>
    !contadores ? 0 : n === 'ERROR' ? contadores.error : n === 'ADVERTENCIA' ? contadores.advertencia : contadores.info;

  const origenSel: '' | OrigenRegistro = filtros.origenes.length === 1 ? filtros.origenes[0] : '';
  const hayFiltros = filtros.niveles.length > 0 || !!filtros.idUsuario || !!filtros.desde || !!filtros.hasta;

  return (
    <>
      <EncabezadoAdmin titulo="Errores" />

      {consulta.estado === 'listo' && (
        <ul className="grid grid-cols-3 gap-2.5 lg:max-w-2xl" aria-label="Totales del periodo">
          <Contador etiqueta="ERRORES" n={cuenta('ERROR')} nivel="ERROR" />
          <Contador etiqueta="ADVERT." n={cuenta('ADVERTENCIA')} nivel="ADVERTENCIA" />
          <Contador etiqueta="INFO" n={cuenta('INFO')} nivel="INFO" />
        </ul>
      )}

      <div className="mt-3 flex items-center gap-2">
        <div className="relative">
          <label htmlFor="sel-ventana" className="adm-sr-only">
            Periodo
          </label>
          <select
            id="sel-ventana"
            value={filtros.desde || filtros.hasta ? 'rango' : ventana}
            onChange={(e) => {
              if (e.target.value === 'rango') return;
              setVentana(e.target.value as Ventana);
              setFiltros((f) => ({ ...f, desde: '', hasta: '' }));
            }}
            className={`${chipSelect} border-[var(--color-primary)] bg-[var(--color-primary)] text-white`}
          >
            <option value="24h">24 h</option>
            <option value="7d">7 días</option>
            <option value="mes">Este mes</option>
            {(filtros.desde || filtros.hasta) && <option value="rango">Rango</option>}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white" />
        </div>

        <div className="relative">
          <label htmlFor="sel-origen" className="adm-sr-only">
            Origen
          </label>
          <select
            id="sel-origen"
            value={origenSel}
            onChange={(e) =>
              setFiltros((f) => ({ ...f, origenes: e.target.value ? [e.target.value as OrigenRegistro] : [] }))
            }
            className={`${chipSelect} border-[var(--color-card-border)] bg-white text-[var(--color-text)]`}
          >
            <option value="">Origen: todos</option>
            <option value="APP">Origen: App</option>
            <option value="SERVIDOR">Origen: Servidor</option>
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-secondary)]"
          />
        </div>

        <button
          type="button"
          onClick={() => setPanel(true)}
          aria-label={hayFiltros ? 'Abrir filtros (hay filtros aplicados)' : 'Abrir filtros'}
          className={`adm-touch ml-auto flex cursor-pointer items-center justify-center rounded-full border lg:ml-0 ${
            hayFiltros
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
              : 'border-[var(--color-card-border)] bg-white text-[var(--color-primary)]'
          }`}
        >
          <Funnel className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4" aria-busy={consulta.actualizando || undefined}>
        {consulta.estado === 'error' ? (
          <EstadoError onReintentar={consulta.reintentar} />
        ) : consulta.estado === 'cargando' ? (
          <EstadoCargando tarjetas={4} alto={96} />
        ) : lista.length === 0 ? (
          <EstadoVacio titulo="No hay errores registrados" subtexto="Cuando ocurra uno, aparecerá aquí." />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {lista.map((x) => (
              <li key={x.id}>
                <TarjetaRegistro r={x} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <FiltrosSheet
        abierto={panel}
        modo="errores"
        usuarios={usuarios.datos ?? []}
        valor={filtros}
        onCerrar={() => setPanel(false)}
        onAplicar={setFiltros}
      />
    </>
  );
};
