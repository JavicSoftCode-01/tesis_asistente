/** Pestaña Comentarios (CU18, CU22) — sección 6. */
import React, { useState } from 'react';
import { Check } from 'lucide-react';
import {
  Avatar,
  Boton,
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  EstadoVacio,
  Etiqueta,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { useAdmin } from './AdminContext';
import { ahora } from './adminApi';
import { fechaRelativaCorta, fechaRevision } from './adminFormato';
import type { Comentario } from './adminTypes';

type Vista = 'nuevos' | 'revisados' | 'todos';

const TarjetaComentario: React.FC<{
  c: Comentario;
  ref_: Date;
  onRevisar: (id: string) => Promise<void>;
}> = ({ c, ref_, onRevisar }) => {
  const [enviando, setEnviando] = useState(false);
  const nuevo = c.estado === 'NUEVO';

  return (
    <Tarjeta as="article" aria-label={`Comentario de ${c.usuario}`}>
      <div className="flex items-start gap-3">
        <Avatar iniciales={c.iniciales} color={c.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold text-[var(--color-text)]">{c.usuario}</p>
          <p className="text-[13px] text-[var(--color-text-secondary)]">
            <time dateTime={c.fecha}>{fechaRelativaCorta(c.fecha, ref_)}</time>
          </p>
        </div>
        {nuevo ? (
          <Etiqueta variante="nuevo" punto>
            Nuevo
          </Etiqueta>
        ) : (
          <Etiqueta variante="revisado" icono={<Check className="h-3 w-3" strokeWidth={3} />}>
            Revisado
          </Etiqueta>
        )}
      </div>

      <blockquote className="mt-3 text-[15px] leading-relaxed text-[var(--color-text)]">“{c.texto}”</blockquote>

      {(c.seccion || nuevo) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {c.seccion ? (
            <Etiqueta variante="neutro" className="py-1.5 text-xs font-bold tracking-normal">
              <span className="adm-sr-only">Sección: </span>
              {c.seccion}
            </Etiqueta>
          ) : (
            <span />
          )}
          {nuevo && (
            <Boton
              variante="secundario"
              disabled={enviando}
              aria-label={`Marcar revisado el comentario de ${c.usuario}`}
              icono={<Check className="h-4 w-4" strokeWidth={2.5} />}
              onClick={async () => {
                setEnviando(true);
                await onRevisar(c.id);
                setEnviando(false);
              }}
            >
              {enviando ? 'Guardando…' : 'Marcar revisado'}
            </Boton>
          )}
        </div>
      )}

      {!nuevo && c.revisadoEn && (
        <p className="mt-3 border-t border-[var(--color-card-border)] pt-3 text-[13px] text-[var(--color-text-secondary)]">
          Revisado por {c.revisadoPor ?? 'Administrador'} · {fechaRevision(c.revisadoEn, ref_)}
        </p>
      )}
    </Tarjeta>
  );
};

export const ComentariosScreen: React.FC = () => {
  const ref = ahora();
  const { comentarios, estadoComentarios, recargarComentarios, nuevos, revisados, marcarRevisado } = useAdmin();
  const [vista, setVista] = useState<Vista>('nuevos');

  const pestanas: { id: Vista; texto: string; n: number }[] = [
    { id: 'nuevos', texto: 'Nuevos', n: nuevos },
    { id: 'revisados', texto: 'Revisados', n: revisados },
    { id: 'todos', texto: 'Todos', n: comentarios.length },
  ];

  const lista = comentarios
    .filter((c) => (vista === 'todos' ? true : vista === 'nuevos' ? c.estado === 'NUEVO' : c.estado === 'REVISADO'))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const vacio =
    vista === 'nuevos'
      ? 'No hay comentarios nuevos'
      : vista === 'revisados'
        ? 'No hay comentarios revisados'
        : 'No hay comentarios';

  return (
    <>
      <EncabezadoAdmin titulo="Comentarios" />

      <div role="tablist" aria-label="Estado de los comentarios" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {pestanas.map((p) => {
          const activa = vista === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`tab-${p.id}`}
              aria-selected={activa}
              aria-controls="panel-comentarios"
              onClick={() => setVista(p.id)}
              className={`adm-touch shrink-0 cursor-pointer rounded-full border px-4 text-sm font-bold transition-colors ${
                activa
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                  : 'border-[var(--color-card-border)] bg-white text-[var(--color-text)] hover:border-[var(--color-primary)]'
              }`}
            >
              {p.texto} · {estadoComentarios === 'listo' ? p.n : '…'}
            </button>
          );
        })}
      </div>

      <div id="panel-comentarios" role="tabpanel" aria-labelledby={`tab-${vista}`} className="mt-4">
        {estadoComentarios === 'error' ? (
          <EstadoError onReintentar={recargarComentarios} />
        ) : estadoComentarios === 'cargando' ? (
          <EstadoCargando tarjetas={3} alto={120} />
        ) : lista.length === 0 ? (
          <EstadoVacio titulo={vacio} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {lista.map((c) => (
              <TarjetaComentario key={c.id} c={c} ref_={ref} onRevisar={marcarRevisado} />
            ))}
          </div>
        )}
      </div>
    </>
  );
};
