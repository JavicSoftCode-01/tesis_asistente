/** Detalle del error (sección 7.2). Solo lectura; el contenido llega saneado. */
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Copy, Eye } from 'lucide-react';
import {
  Boton,
  EncabezadoAdmin,
  EstadoCargando,
  EstadoError,
  EstadoVacio,
  Etiqueta,
  EtiquetaNivel,
  EtiquetaOrigen,
  Eyebrow,
  Tarjeta,
} from '../../components/admin/AdminUi';
import { useAdmin } from './AdminContext';
import { obtenerError } from './adminApi';
import { fechaCompleta, sanearTextoTecnico } from './adminFormato';
import type { NivelRegistro, RegistroError } from './adminTypes';
import { useConsulta } from './useConsulta';

const BORDE: Record<NivelRegistro, string> = {
  ERROR: 'border-[var(--color-sos)]',
  ADVERTENCIA: 'border-[var(--color-warning)]',
  INFO: 'border-[var(--color-primary)]',
};

const TEXTO_ETIQUETA: Record<NivelRegistro, string> = {
  ERROR: 'text-[var(--color-sos-text)]',
  ADVERTENCIA: 'text-[var(--color-warning-text)]',
  INFO: 'text-[var(--color-primary)]',
};

function filas(r: RegistroError): [string, string][] {
  const f: [string, string | undefined][] = [
    ['FECHA', fechaCompleta(r.fecha)],
    ['USUARIO', r.usuario],
    ['RUTA', r.ruta ? [r.metodo, r.ruta].filter(Boolean).join(' ') : undefined],
    ['MODELO', r.modelo],
    ['CÓDIGO', r.codigo],
    ['DISPOSITIVO', r.dispositivo],
    ['VERSIÓN', r.versionApp],
  ];
  return f.filter((x): x is [string, string] => !!x[1]);
}

function textoParaCopiar(r: RegistroError): string {
  const lineas = [
    `[${r.nivel}] [${r.origen}] ${r.mensaje}`,
    ...filas(r).map(([k, v]) => `${k}: ${v}`),
  ];
  if (r.stack) lineas.push('', 'DETALLE TÉCNICO:', r.stack);
  // Doble barrera: nunca copiar secretos aunque el backend fallara al sanear
  return sanearTextoTecnico(lineas.join('\n'));
}

export const ErrorDetalleScreen: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { mostrarAviso } = useAdmin();
  const { estado, datos, reintentar } = useConsulta(() => obtenerError(id), `err-${id}`);

  const volver = (
    <button
      type="button"
      onClick={() => navigate('/admin/errores')}
      aria-label="Volver al registro de errores"
      className="adm-touch flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--color-card-border)] bg-white text-[var(--color-primary)]"
    >
      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
    </button>
  );

  const encabezado = (
    <EncabezadoAdmin titulo="Detalle del error" eyebrow="REGISTRO DE ERRORES" izquierda={volver} sinBadge />
  );

  if (estado === 'error') return <>{encabezado}<EstadoError onReintentar={reintentar} /></>;
  if (estado === 'cargando') return <>{encabezado}<EstadoCargando tarjetas={2} alto={180} /></>;
  if (!datos)
    return (
      <>
        {encabezado}
        <EstadoVacio titulo="No se encontró el registro" subtexto="Puede que haya sido archivado." />
      </>
    );

  const r = datos;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(r));
      mostrarAviso('Detalle copiado al portapapeles');
    } catch {
      mostrarAviso('No se pudo copiar el detalle', 'error');
    }
  };

  return (
    <div className="lg:max-w-3xl">
      {encabezado}

      <Tarjeta as="section" aria-label="Datos del registro" className={`border-2 ${BORDE[r.nivel]}`}>
        <div className="flex flex-wrap items-center gap-2">
          <EtiquetaNivel nivel={r.nivel} />
          <EtiquetaOrigen origen={r.origen} />
          <Etiqueta variante="info" icono={<Eye className="h-3 w-3" />} className="ml-auto">
            Solo lectura
          </Etiqueta>
        </div>
        <h2 className="mt-3 text-lg font-black leading-snug text-[var(--color-text)]">{r.mensaje}</h2>

        <dl className="mt-4 divide-y divide-[var(--color-card-border)]">
          {filas(r).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[110px_1fr] gap-3 py-2.5">
              <dt className={`text-[11px] font-extrabold tracking-[0.08em] ${TEXTO_ETIQUETA[r.nivel]}`}>{k}</dt>
              <dd className="break-words text-sm font-semibold text-[var(--color-text)]">{v}</dd>
            </div>
          ))}
        </dl>
      </Tarjeta>

      {r.stack && (
        <>
          <Eyebrow as="h2" className="mb-2.5 mt-6">
            Detalle técnico
          </Eyebrow>
          <pre
            tabIndex={0}
            aria-label="Detalle técnico del error"
            className="overflow-x-auto rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-bg)] p-4 text-[12.5px] leading-relaxed text-[var(--color-text)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {r.stack}
          </pre>
        </>
      )}

      <Boton variante="secundario" ancho className="mt-5" onClick={copiar} icono={<Copy className="h-4 w-4" />}>
        Copiar detalle
      </Boton>
    </div>
  );
};
