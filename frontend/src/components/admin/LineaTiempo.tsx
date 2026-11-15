/** Línea de tiempo de auditoría agrupada por día (CU19). */
import React from 'react';
import type { EventoAuditoria, TipoActividad } from '../../pages/admin/adminTypes';
import { etiquetaGrupoDia, hora } from '../../pages/admin/adminFormato';
import { Eyebrow, Tarjeta } from './AdminUi';

export const TITULO_ACTIVIDAD: Record<TipoActividad, string> = {
  SOS: 'Alerta SOS enviada',
  SESION_INICIO: 'Inició sesión',
  SESION_CIERRE: 'Cerró sesión',
  DETECCION: 'Detección de objetos',
  ESCANER: 'Escáner visual',
  PRACTICA_VOZ: 'Práctica de voz',
  HISTORIAL: 'Historial',
};

export const COLOR_ACTIVIDAD: Record<TipoActividad, string> = {
  SOS: 'var(--color-sos)',
  SESION_INICIO: 'var(--color-success)',
  SESION_CIERRE: 'var(--color-muted)',
  DETECCION: 'var(--color-primary)',
  ESCANER: 'var(--color-warning)',
  PRACTICA_VOZ: 'var(--color-slate)',
  HISTORIAL: 'var(--color-primary)',
};

/** Agrupa eventos (ya ordenados desc.) por día de calendario */
export function agruparPorDia(eventos: EventoAuditoria[], ref: Date) {
  const grupos: { etiqueta: string; eventos: EventoAuditoria[] }[] = [];
  for (const e of eventos) {
    const etiqueta = etiquetaGrupoDia(e.fecha, ref);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.etiqueta === etiqueta) ultimo.eventos.push(e);
    else grupos.push({ etiqueta, eventos: [e] });
  }
  return grupos;
}

export const LineaTiempo: React.FC<{
  eventos: EventoAuditoria[];
  referencia: Date;
  /** Oculta el nombre del usuario en el subtexto (vista de un solo usuario) */
  sinUsuario?: boolean;
  columnas?: boolean;
}> = ({ eventos, referencia, sinUsuario, columnas }) => {
  const grupos = agruparPorDia(eventos, referencia);
  return (
    <div className={columnas ? 'grid gap-x-5 lg:grid-cols-2' : ''}>
      {grupos.map((g) => (
        <section key={g.etiqueta} aria-label={g.etiqueta} className="mt-5 first:mt-0 lg:mt-0 lg:mb-5">
          <Eyebrow as="h2" className="mb-2.5">
            {g.etiqueta}
          </Eyebrow>
          <Tarjeta>
            <ol className="relative">
              {g.eventos.map((e, i) => {
                const subtexto = [sinUsuario ? null : e.usuario, e.detalle].filter(Boolean).join(' · ');
                const ultimo = i === g.eventos.length - 1;
                return (
                  <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
                    <time
                      dateTime={e.fecha}
                      className="w-12 shrink-0 pt-0.5 text-[13px] font-bold tabular-nums text-[var(--color-text-secondary)]"
                    >
                      {hora(e.fecha)}
                    </time>
                    <div aria-hidden="true" className="relative flex w-4 shrink-0 justify-center">
                      <span
                        className="relative z-10 mt-1 h-3 w-3 rounded-full ring-4 ring-white"
                        style={{ backgroundColor: COLOR_ACTIVIDAD[e.tipo] }}
                      />
                      {!ultimo && (
                        <span className="absolute bottom-[-16px] top-4 w-px bg-[var(--color-card-border)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[15px] font-bold leading-snug ${
                          e.tipo === 'SOS' ? 'text-[var(--color-sos-text)]' : 'text-[var(--color-text)]'
                        }`}
                      >
                        {TITULO_ACTIVIDAD[e.tipo]}
                      </p>
                      {subtexto && (
                        <p className="mt-0.5 text-[13px] text-[var(--color-text-secondary)]">{subtexto}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Tarjeta>
        </section>
      ))}
    </div>
  );
};
