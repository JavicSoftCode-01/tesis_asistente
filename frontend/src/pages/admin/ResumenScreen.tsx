/** Pestaña Resumen — pantalla inicial del administrador (sección 3 y 9). */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Compass, Funnel, TriangleAlert } from 'lucide-react';
import {
  Avatar,
  CabeceraBloque,
  ChipFiltro,
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  EstadoVacio,
  Etiqueta,
  EtiquetaNivel,
  Eyebrow,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { COLOR_ACTIVIDAD, TITULO_ACTIVIDAD } from '../../components/admin/LineaTiempo';
import { useAdmin } from './AdminContext';
import { ahora, obtenerAuditoria, obtenerErrores, obtenerResumen } from './adminApi';
import { fechaLarga, haceTiempo, hora, inicioDelDia, inicioDelMes, restarDias } from './adminFormato';
import type { EventoAuditoria, RegistroError, ResumenAdmin } from './adminTypes';
import { useConsulta } from './useConsulta';

type Periodo = 'hoy' | '7d' | 'mes';

/** Rango del periodo en America/Guayaquil */
function rangoPeriodo(p: Periodo, ref: Date) {
  const desde = p === 'mes' ? inicioDelMes(ref) : p === '7d' ? restarDias(inicioDelDia(ref), 6) : inicioDelDia(ref);
  return { desde: desde.toISOString(), hasta: ref.toISOString() };
}

/** "▲ 3 más que ayer" / "▼ 2 menos que ayer" / "Igual que ayer" */
const DiferenciaAyer: React.FC<{ n: number }> = ({ n }) => {
  if (n === 0) return <span className="font-bold">Igual que ayer</span>;
  const sube = n > 0;
  return (
    <span className={`font-bold ${sube ? 'text-[var(--color-success-text)]' : 'text-[var(--color-sos-text)]'}`}>
      <span aria-hidden="true">{sube ? '▲ ' : '▼ '}</span>
      {Math.abs(n)} {sube ? 'más' : 'menos'} que ayer
    </span>
  );
};

const enlace =
  'adm-touch inline-flex items-center gap-0.5 rounded-lg px-1 text-sm font-bold text-[var(--color-primary)] hover:underline';

/** Frase de "Actividad reciente": "<usuario> envió alerta SOS" */
function fraseActividad(e: EventoAuditoria): string {
  switch (e.tipo) {
    case 'SOS':
      return `${e.usuario} envió alerta SOS`;
    case 'SESION_INICIO':
      return `${e.usuario} inició sesión`;
    case 'SESION_CIERRE':
      return `${e.usuario} cerró sesión`;
    case 'DETECCION':
      return `${e.usuario} abrió Detección`;
    case 'ESCANER':
      return `${e.usuario} abrió Escáner visual`;
    case 'PRACTICA_VOZ':
      return `${e.usuario} abrió Práctica de voz`;
    case 'HISTORIAL':
      return `${e.usuario} consultó su Historial`;
  }
}

// ---------------------------------------------------------------
// Bloques reutilizados en móvil y PC
// ---------------------------------------------------------------

const Kpi: React.FC<{
  etiqueta: string;
  valor: React.ReactNode;
  sub: React.ReactNode;
  sos?: boolean;
}> = ({ etiqueta, valor, sub, sos }) => (
  <Tarjeta tono={sos ? 'sos' : 'normal'} as="li" className="flex flex-col">
    <p
      className={`text-[11px] font-extrabold uppercase tracking-[0.08em] ${
        sos ? 'text-[var(--color-sos-text)]' : 'text-[var(--color-text-secondary)]'
      }`}
    >
      {etiqueta}
    </p>
    <p
      className={`mt-2 text-[34px] font-black leading-none tabular-nums ${
        sos ? 'text-[var(--color-sos-text)]' : 'text-[var(--color-text)]'
      }`}
    >
      {valor}
    </p>
    <div className="mt-2 text-[13px] text-[var(--color-text-secondary)]">{sub}</div>
  </Tarjeta>
);

const SubNuevos: React.FC = () => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--color-warning)]" />
    sin revisar
  </span>
);

const BarraErrores: React.FC<{ errores: number; advertencias: number }> = ({ errores, advertencias }) => {
  const total = errores + advertencias;
  return (
    <div
      role="img"
      aria-label={`${errores} errores y ${advertencias} advertencias`}
      className="mt-3 flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-[var(--color-chip)]"
    >
      {total > 0 && (
        <>
          <span className="h-full rounded-full bg-[var(--color-sos)]" style={{ width: `${(errores / total) * 100}%` }} />
          <span
            className="h-full rounded-full bg-[var(--color-warning)]"
            style={{ width: `${(advertencias / total) * 100}%` }}
          />
        </>
      )}
    </div>
  );
};

function kpis(r: ResumenAdmin, nuevos: number | string, ref: Date) {
  return {
    activos: (
      <Kpi
        etiqueta="Usuarios activos hoy"
        valor={r.usuariosActivosHoy}
        sub={<DiferenciaAyer n={r.diferenciaVsAyer} />}
      />
    ),
    sesiones: <Kpi etiqueta="Sesiones este mes" valor={r.sesionesMes} sub={`Prom. ${r.promedioDuracionMin} min`} />,
    sos: (
      <Kpi
        sos
        etiqueta="Alertas SOS · mes"
        valor={r.alertasSosMes}
        sub={r.ultimaAlertaSos ? `Última ${haceTiempo(r.ultimaAlertaSos, ref)}` : 'Sin alertas'}
      />
    ),
    nuevos: <Kpi etiqueta="Comentarios nuevos" valor={nuevos} sub={<SubNuevos />} />,
  };
}

// ---------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------

interface DatosResumen {
  resumen: ResumenAdmin;
  errores: RegistroError[];
}

export const ResumenScreen: React.FC = () => {
  const ref = ahora();
  const { nuevos, estadoComentarios, comentarios } = useAdmin();
  const [periodoTabla, setPeriodoTabla] = useState<Periodo>('hoy');

  const { estado, datos, reintentar } = useConsulta<DatosResumen>(async () => {
    const hace24 = new Date(ref.getTime() - 86_400_000).toISOString();
    const [resumen, errores] = await Promise.all([
      obtenerResumen(),
      obtenerErrores({ desde: hace24, hasta: ref.toISOString() }),
    ]);
    return { resumen, errores };
  }, 'resumen');

  const tabla = useConsulta(
    () => obtenerAuditoria(rangoPeriodo(periodoTabla, ref)),
    `tabla-${periodoTabla}`
  );

  const valorNuevos = estadoComentarios === 'listo' ? nuevos : '…';
  const fecha = <p className="-mt-3 mb-5 text-[13px] text-[var(--color-text-secondary)]">{fechaLarga(new Date())}</p>;

  if (estado !== 'listo' || !datos) {
    return (
      <>
        <EncabezadoAdmin titulo="Resumen" />
        {fecha}
        {estado === 'error' ? <EstadoError onReintentar={reintentar} /> : <EstadoCargando tarjetas={4} />}
      </>
    );
  }

  const { resumen, errores } = datos;
  const recientes = resumen.actividadReciente;
  const k = kpis(resumen, valorNuevos, ref);
  const { error: nErr, advertencia: nAdv } = resumen.errores24h;

  return (
    <>
      <EncabezadoAdmin titulo="Resumen" />
      {fecha}

      {/* ====================== MÓVIL ====================== */}
      <div className="lg:hidden">
        <ul className="grid grid-cols-2 gap-3" aria-label="Indicadores principales">
          {k.activos}
          {k.sesiones}
          {k.sos}
          {k.nuevos}
        </ul>

        <Tarjeta className="mt-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--color-text-secondary)]">
              Errores · últimas 24 h
            </p>
            <p className="text-[34px] font-black leading-none tabular-nums text-[var(--color-text)]">{nErr + nAdv}</p>
          </div>
          <BarraErrores errores={nErr} advertencias={nAdv} />
          <p className="mt-2 text-[13px] text-[var(--color-text-secondary)]">
            {nErr} errores · {nAdv} advertencias
          </p>
        </Tarjeta>

        <CabeceraBloque
          titulo="Actividad reciente"
          accion={
            <Link to="/admin/auditoria" className={enlace}>
              Ver todo
            </Link>
          }
        />
        <Tarjeta as="section" aria-label="Actividad reciente">
          {recientes.length === 0 ? (
            <p className="text-[13px] text-[var(--color-text-secondary)]">Sin actividad reciente.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-card-border)]">
              {recientes.slice(0, 3).map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      e.tipo === 'SOS'
                        ? 'bg-[var(--color-sos-light)] text-[var(--color-sos)]'
                        : 'bg-[var(--color-icon-bg)] text-[var(--color-primary)]'
                    }`}
                  >
                    {e.tipo === 'SOS' ? <TriangleAlert className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-[var(--color-text)]">{fraseActividad(e)}</p>
                    <p className="text-[13px] text-[var(--color-text-secondary)]">{haceTiempo(e.fecha, ref)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      {/* ======================== PC ======================== */}
      <div className="hidden lg:block">
        <ul className="grid grid-cols-5 gap-4" aria-label="Indicadores principales">
          {k.activos}
          {k.sesiones}
          {k.sos}
          {k.nuevos}
          <Kpi
            etiqueta="Errores · 24 h"
            valor={nErr + nAdv}
            sub={
              <>
                <BarraErrores errores={nErr} advertencias={nAdv} />
                <span className="mt-2 block">
                  {nErr} errores · {nAdv} advert.
                </span>
              </>
            }
          />
        </ul>

        <div className="mt-6 grid grid-cols-[3fr_2fr] gap-6">
          {/* Izquierda — Actividad de hoy */}
          <Tarjeta as="section" aria-labelledby="tit-actividad-hoy" className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <Eyebrow as="h2" id="tit-actividad-hoy">
                {periodoTabla === 'hoy' ? 'Actividad de hoy' : periodoTabla === '7d' ? 'Actividad · 7 días' : 'Actividad del mes'}
              </Eyebrow>
              <div className="flex items-center gap-2">
                <ChipFiltro activo={periodoTabla === 'hoy'} onClick={() => setPeriodoTabla('hoy')}>
                  Hoy
                </ChipFiltro>
                <ChipFiltro activo={periodoTabla === '7d'} onClick={() => setPeriodoTabla('7d')}>
                  7 días
                </ChipFiltro>
                <ChipFiltro activo={periodoTabla === 'mes'} onClick={() => setPeriodoTabla('mes')}>
                  Este mes
                </ChipFiltro>
                <Link
                  to="/admin/auditoria"
                  className="adm-touch inline-flex items-center gap-1.5 rounded-full border border-[var(--color-card-border)] px-4 text-sm font-bold text-[var(--color-text)] hover:border-[var(--color-primary)]"
                >
                  <Funnel className="h-4 w-4" aria-hidden="true" />
                  Filtrar
                </Link>
              </div>
            </div>

            {tabla.estado === 'error' ? (
              <EstadoError onReintentar={tabla.reintentar} />
            ) : tabla.estado === 'cargando' || !tabla.datos ? (
              <EstadoCargando tarjetas={2} alto={64} />
            ) : tabla.datos.length === 0 ? (
              <EstadoVacio titulo="No hay actividad en este periodo" subtexto="Prueba con otro rango de fechas." />
            ) : (
              <div className="max-h-[440px] overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-[var(--color-card-border)] text-[11px] font-extrabold uppercase tracking-[0.08em] text-[var(--color-text-secondary)]">
                      <th scope="col" className="py-2 pr-3">Hora</th>
                      <th scope="col" className="py-2 pr-3">Evento</th>
                      <th scope="col" className="py-2 pr-3">Usuario</th>
                      <th scope="col" className="py-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tabla.datos.map((e) => (
                      <tr key={e.id} className="border-b border-[var(--color-card-border)] last:border-0">
                        <td className="py-3 pr-3 font-bold tabular-nums text-[var(--color-text-secondary)]">
                          {hora(e.fecha)}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex items-center gap-2 font-bold ${
                              e.tipo === 'SOS' ? 'text-[var(--color-sos-text)]' : 'text-[var(--color-text)]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: COLOR_ACTIVIDAD[e.tipo] }}
                            />
                            {TITULO_ACTIVIDAD[e.tipo]}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-[var(--color-text)]">{e.usuario}</td>
                        <td className="py-3 text-[var(--color-text-secondary)]">{e.detalleCorto || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tarjeta>

          {/* Derecha */}
          <div className="space-y-6">
            <Tarjeta as="section" aria-labelledby="tit-com-nuevos" className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <Eyebrow as="h2" id="tit-com-nuevos">Comentarios nuevos</Eyebrow>
                <Link to="/admin/comentarios" className={enlace}>
                  Ver todos <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {estadoComentarios === 'cargando' ? (
                <EstadoCargando tarjetas={1} alto={64} />
              ) : comentarios.filter((c) => c.estado === 'NUEVO').length === 0 ? (
                <p className="text-[13px] text-[var(--color-text-secondary)]">No hay comentarios nuevos.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-card-border)]">
                  {comentarios
                    .filter((c) => c.estado === 'NUEVO')
                    .slice(0, 3)
                    .map((c) => (
                      <li key={c.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                        <Avatar iniciales={c.iniciales} color={c.color} tamano="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-[var(--color-text)]">{c.usuario}</p>
                            <Etiqueta variante="nuevo" punto>
                              Nuevo
                            </Etiqueta>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[13px] text-[var(--color-text-secondary)]">
                            “{c.texto}”
                          </p>
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </Tarjeta>

            <Tarjeta as="section" aria-labelledby="tit-err-recientes" className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <Eyebrow as="h2" id="tit-err-recientes">Errores recientes</Eyebrow>
                <Link to="/admin/errores" className={enlace}>
                  Ver registro <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {errores.length === 0 ? (
                <p className="text-[13px] text-[var(--color-text-secondary)]">Sin errores en las últimas 24 h.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-card-border)]">
                  {errores.slice(0, 4).map((r) => (
                    <li key={r.id}>
                      <Link
                        to={`/admin/errores/${r.id}`}
                        className="flex items-center gap-3 rounded-lg py-3 hover:bg-[var(--color-bg)]"
                      >
                        <EtiquetaNivel nivel={r.nivel} corto />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-text)]">
                          {r.mensaje}
                        </span>
                        <time dateTime={r.fecha} className="text-xs font-bold tabular-nums text-[var(--color-text-secondary)]">
                          {hora(r.fecha)}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Tarjeta>
          </div>
        </div>
      </div>
    </>
  );
};
