/**
 * Panel de filtros (CU21). Hoja inferior en móvil, panel lateral en PC.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type {
  GrupoActividad,
  NivelRegistro,
  OrigenRegistro,
  UsuarioResumen,
} from '../../pages/admin/adminTypes';
import { Boton, ChipFiltro, Eyebrow } from './AdminUi';

export interface ValorFiltros {
  idUsuario: string;
  /** "YYYY-MM-DD" o "" */
  desde: string;
  hasta: string;
  tipos: GrupoActividad[];
  niveles: NivelRegistro[];
  origenes: OrigenRegistro[];
}

export const FILTROS_VACIOS: ValorFiltros = {
  idUsuario: '',
  desde: '',
  hasta: '',
  tipos: [],
  niveles: [],
  origenes: [],
};

const TIPOS: { valor: GrupoActividad; texto: string }[] = [
  { valor: 'SESIONES', texto: 'Sesiones' },
  { valor: 'SOS', texto: 'Alertas SOS' },
  { valor: 'DETECCION', texto: 'Detección' },
  { valor: 'ESCANER', texto: 'Escáner' },
  { valor: 'PRACTICA_VOZ', texto: 'Práctica de voz' },
  { valor: 'HISTORIAL', texto: 'Historial' },
];

const NIVELES: { valor: NivelRegistro; texto: string }[] = [
  { valor: 'ERROR', texto: 'Error' },
  { valor: 'ADVERTENCIA', texto: 'Advertencia' },
  { valor: 'INFO', texto: 'Info' },
];

const ORIGENES: { valor: OrigenRegistro; texto: string }[] = [
  { valor: 'APP', texto: 'App' },
  { valor: 'SERVIDOR', texto: 'Servidor' },
];

function alternar<T>(lista: T[], v: T): T[] {
  return lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v];
}

const campo =
  'adm-touch w-full rounded-xl border border-[var(--color-card-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm font-semibold text-[var(--color-text)]';

export const FiltrosSheet: React.FC<{
  abierto: boolean;
  modo: 'auditoria' | 'errores';
  usuarios: UsuarioResumen[];
  valor: ValorFiltros;
  onCerrar: () => void;
  onAplicar: (v: ValorFiltros) => void;
}> = ({ abierto, modo, usuarios, valor, onCerrar, onAplicar }) => {
  const [borrador, setBorrador] = useState<ValorFiltros>(valor);
  const panelRef = useRef<HTMLDivElement>(null);
  const anteriorFoco = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setBorrador(valor);
    anteriorFoco.current = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>('button, select, input')?.focus(), 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      // Atrapa el foco dentro del panel
      if (e.key === 'Tab' && panelRef.current) {
        const f = panelRef.current.querySelectorAll<HTMLElement>('button, select, input');
        if (!f.length) return;
        const primero = f[0];
        const ultimo = f[f.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      anteriorFoco.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-stretch lg:justify-end">
      <button
        type="button"
        aria-label="Cerrar filtros"
        tabIndex={-1}
        onClick={onCerrar}
        className="absolute inset-0 cursor-default bg-[#212A37]/45"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-filtros"
        className="adm-sheet relative flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white lg:max-h-none lg:w-[420px] lg:max-w-none lg:rounded-none lg:rounded-l-3xl"
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[var(--color-card-border)] lg:hidden" />

        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 id="titulo-filtros" className="text-xl font-black text-[var(--color-text)]">
            Filtrar registros
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar panel de filtros"
            className="adm-touch flex cursor-pointer items-center justify-center rounded-full bg-[var(--color-icon-bg)] text-[var(--color-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4">
          <div>
            <Eyebrow as="span" className="mb-2 block">
              <label htmlFor="filtro-usuario">USUARIO</label>
            </Eyebrow>
            <div className="relative">
              <select
                id="filtro-usuario"
                value={borrador.idUsuario}
                onChange={(e) => setBorrador({ ...borrador, idUsuario: e.target.value })}
                className={`${campo} appearance-none pr-10`}
              >
                <option value="">Todos los usuarios</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-secondary)]"
              />
            </div>
          </div>

          <fieldset>
            <legend className="adm-eyebrow mb-2">RANGO DE FECHAS</legend>
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Desde"
                value={borrador.desde}
                max={borrador.hasta || undefined}
                onChange={(e) => setBorrador({ ...borrador, desde: e.target.value })}
                className={campo}
              />
              <span className="text-sm font-semibold text-[var(--color-text-secondary)]">a</span>
              <input
                type="date"
                aria-label="Hasta"
                value={borrador.hasta}
                min={borrador.desde || undefined}
                onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value })}
                className={campo}
              />
            </div>
          </fieldset>

          {modo === 'auditoria' ? (
            <fieldset>
              <legend className="adm-eyebrow mb-2">TIPO DE ACTIVIDAD</legend>
              <div className="flex flex-wrap gap-2">
                {TIPOS.map((t) => (
                  <ChipFiltro
                    key={t.valor}
                    check
                    activo={borrador.tipos.includes(t.valor)}
                    onClick={() => setBorrador({ ...borrador, tipos: alternar(borrador.tipos, t.valor) })}
                  >
                    {t.texto}
                  </ChipFiltro>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <fieldset>
                <legend className="adm-eyebrow mb-2">NIVEL</legend>
                <div className="flex flex-wrap gap-2">
                  {NIVELES.map((n) => (
                    <ChipFiltro
                      key={n.valor}
                      check
                      activo={borrador.niveles.includes(n.valor)}
                      onClick={() => setBorrador({ ...borrador, niveles: alternar(borrador.niveles, n.valor) })}
                    >
                      {n.texto}
                    </ChipFiltro>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="adm-eyebrow mb-2">ORIGEN</legend>
                <div className="flex flex-wrap gap-2">
                  {ORIGENES.map((o) => (
                    <ChipFiltro
                      key={o.valor}
                      check
                      activo={borrador.origenes.includes(o.valor)}
                      onClick={() => setBorrador({ ...borrador, origenes: alternar(borrador.origenes, o.valor) })}
                    >
                      {o.texto}
                    </ChipFiltro>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[var(--color-card-border)] px-5 py-4">
          <Boton variante="secundario" onClick={() => setBorrador(FILTROS_VACIOS)}>
            Limpiar
          </Boton>
          <Boton
            onClick={() => {
              onAplicar(borrador);
              onCerrar();
            }}
          >
            Aplicar filtros
          </Boton>
        </div>
      </div>
    </div>
  );
};
