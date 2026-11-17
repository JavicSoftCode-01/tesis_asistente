/**
 * Componentes base del Panel Administrativo.
 * Usan los tokens de pages/admin/admin.css (alcance .admin-scope),
 * la misma fuente del proyecto y los íconos lucide-react ya instalados.
 */
import React from 'react';
import {
  Check,
  Inbox,
  Lock,
  RotateCw,
  Server,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import type { NivelRegistro, OrigenRegistro } from '../../pages/admin/adminTypes';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------
// Tipografía
// ---------------------------------------------------------------

export const Eyebrow: React.FC<{
  children: React.ReactNode;
  className?: string;
  as?: 'p' | 'h2' | 'h3' | 'span' | 'dt';
  id?: string;
}> = ({ children, className, as: Tag = 'p', id }) => (
  <Tag id={id} className={cx('adm-eyebrow', className)}>
    {children}
  </Tag>
);

export const BadgeAdmin: React.FC = () => (
  <span
    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-icon-bg)] px-3 py-1.5 text-xs font-extrabold tracking-wide text-[var(--color-primary)]"
    aria-label="Rol administrador"
  >
    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
    ADMIN
  </span>
);

/** Encabezado de pantalla: eyebrow + título grande + badge ADMIN */
export const EncabezadoAdmin: React.FC<{
  titulo: string;
  eyebrow?: string;
  izquierda?: React.ReactNode;
  derecha?: React.ReactNode;
  sinBadge?: boolean;
}> = ({ titulo, eyebrow = 'ADMINISTRACIÓN', izquierda, derecha, sinBadge }) => (
  <header className="mb-5 flex items-start justify-between gap-3">
    <div className="flex items-center gap-3">
      {izquierda}
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-1 text-[28px] font-black leading-tight tracking-tight text-[var(--color-text)]">
          {titulo}
        </h1>
      </div>
    </div>
    {derecha ?? (!sinBadge && <BadgeAdmin />)}
  </header>
);

// ---------------------------------------------------------------
// Tarjeta
// ---------------------------------------------------------------

export type TonoTarjeta = 'normal' | 'sos' | 'warning' | 'crema';

const TONOS: Record<TonoTarjeta, string> = {
  normal: 'bg-[var(--color-card)] border-[var(--color-card-border)]',
  sos: 'bg-[var(--color-sos-light)] border-[var(--color-sos-border)]',
  warning: 'bg-[var(--color-warning-light)] border-[var(--color-warning-border)]',
  crema: 'bg-[var(--color-bg)] border-[var(--color-card-border)]',
};

export const Tarjeta: React.FC<
  React.HTMLAttributes<HTMLElement> & { tono?: TonoTarjeta; as?: 'div' | 'section' | 'article' | 'li' }
> = ({ tono = 'normal', as: Tag = 'div', className, children, ...rest }) => (
  <Tag className={cx('rounded-2xl border p-4', TONOS[tono], className)} {...rest}>
    {children}
  </Tag>
);

// ---------------------------------------------------------------
// Botones
// ---------------------------------------------------------------

type VarianteBoton = 'primario' | 'secundario' | 'peligro';

const VARIANTES: Record<VarianteBoton, string> = {
  primario:
    'bg-[var(--color-primary)] text-white border border-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]',
  secundario:
    'bg-white text-[var(--color-primary)] border border-[var(--color-primary)] hover:bg-[var(--color-icon-bg)]',
  peligro:
    'bg-white text-[var(--color-sos-text)] border border-[var(--color-sos)] hover:bg-[var(--color-sos-light)]',
};

export const Boton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variante?: VarianteBoton;
    icono?: React.ReactNode;
    ancho?: boolean;
  }
> = ({ variante = 'primario', icono, ancho, className, children, type = 'button', ...rest }) => (
  <button
    type={type}
    className={cx(
      'adm-touch inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
      VARIANTES[variante],
      ancho && 'w-full',
      className
    )}
    {...rest}
  >
    {icono && <span aria-hidden="true" className="inline-flex">{icono}</span>}
    {children}
  </button>
);

// ---------------------------------------------------------------
// Chips (pill) de filtro
// ---------------------------------------------------------------

export const ChipFiltro: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { activo?: boolean; icono?: React.ReactNode; check?: boolean }
> = ({ activo, icono, check, className, children, type = 'button', ...rest }) => (
  <button
    type={type}
    aria-pressed={activo}
    className={cx(
      'adm-touch inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition-colors',
      activo
        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
        : 'border-[var(--color-card-border)] bg-white text-[var(--color-text)] hover:border-[var(--color-primary)]',
      className
    )}
    {...rest}
  >
    {check && activo && <Check className="h-4 w-4" aria-hidden="true" />}
    {icono && <span aria-hidden="true" className="inline-flex">{icono}</span>}
    {children}
  </button>
);

// ---------------------------------------------------------------
// Badges / etiquetas
// ---------------------------------------------------------------

export type VarianteEtiqueta =
  | 'revisado'
  | 'nuevo'
  | 'error'
  | 'advertencia'
  | 'info'
  | 'app'
  | 'servidor'
  | 'neutro'
  | 'enLinea';

const ETIQUETAS: Record<VarianteEtiqueta, string> = {
  revisado: 'bg-[var(--color-success-light)] text-[var(--color-success-text)] border-[var(--color-success-border)]',
  enLinea: 'bg-[var(--color-success-light)] text-[var(--color-success-text)] border-[var(--color-success-border)]',
  nuevo: 'bg-[var(--color-warning-light)] text-[var(--color-warning-text)] border-[var(--color-warning-border)]',
  error: 'bg-[var(--color-sos-light)] text-[var(--color-sos-text)] border-[var(--color-sos)]',
  advertencia: 'bg-[var(--color-warning-light)] text-[var(--color-warning-text)] border-[var(--color-warning-border)]',
  info: 'bg-[var(--color-icon-bg)] text-[var(--color-primary)] border-transparent',
  app: 'bg-[var(--color-chip)] text-[var(--color-text)] border-transparent',
  servidor: 'bg-[var(--color-chip)] text-[var(--color-text)] border-transparent',
  neutro: 'bg-[var(--color-chip)] text-[var(--color-text)] border-transparent',
};

export const Etiqueta: React.FC<{
  variante: VarianteEtiqueta;
  children: React.ReactNode;
  punto?: boolean;
  icono?: React.ReactNode;
  className?: string;
}> = ({ variante, children, punto, icono, className }) => (
  <span
    className={cx(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-extrabold tracking-wide',
      ETIQUETAS[variante],
      className
    )}
  >
    {punto && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
    {icono && <span aria-hidden="true" className="inline-flex">{icono}</span>}
    {children}
  </span>
);

export const EtiquetaNivel: React.FC<{ nivel: NivelRegistro; corto?: boolean }> = ({ nivel, corto }) => {
  if (nivel === 'ERROR') return <Etiqueta variante="error">ERROR</Etiqueta>;
  if (nivel === 'ADVERTENCIA')
    return <Etiqueta variante="advertencia">{corto ? 'ADVERT.' : 'ADVERTENCIA'}</Etiqueta>;
  return <Etiqueta variante="info">INFO</Etiqueta>;
};

export const EtiquetaOrigen: React.FC<{ origen: OrigenRegistro }> = ({ origen }) =>
  origen === 'APP' ? (
    <Etiqueta variante="app" icono={<Smartphone className="h-3 w-3" />}>APP</Etiqueta>
  ) : (
    <Etiqueta variante="servidor" icono={<Server className="h-3 w-3" />}>SERVIDOR</Etiqueta>
  );

// ---------------------------------------------------------------
// Avatar
// ---------------------------------------------------------------

export const Avatar: React.FC<{ iniciales: string; color: string; tamano?: 'sm' | 'md' | 'lg' }> = ({
  iniciales,
  color,
  tamano = 'md',
}) => (
  <span
    aria-hidden="true"
    style={{ backgroundColor: color }}
    className={cx(
      'inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-white',
      tamano === 'sm' && 'h-8 w-8 text-xs',
      tamano === 'md' && 'h-10 w-10 text-sm',
      tamano === 'lg' && 'h-14 w-14 text-lg'
    )}
  >
    {iniciales}
  </span>
);

// ---------------------------------------------------------------
// Estados de pantalla (sección 8)
// ---------------------------------------------------------------

export const EstadoCargando: React.FC<{ tarjetas?: number; alto?: number }> = ({ tarjetas = 3, alto = 88 }) => (
  <div role="status" aria-live="polite" aria-busy="true" className="space-y-3">
    <span className="adm-sr-only">Cargando registros</span>
    {Array.from({ length: tarjetas }).map((_, i) => (
      <div
        key={i}
        aria-hidden="true"
        className="rounded-2xl border border-[var(--color-card-border)] bg-white p-4"
      >
        <div className="flex items-center gap-3">
          <div className="adm-skeleton h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="adm-skeleton h-3.5 w-2/5" />
            <div className="adm-skeleton h-3 w-1/4" />
          </div>
        </div>
        <div className="adm-skeleton mt-3 w-full" style={{ height: Math.max(12, alto - 64) }} />
      </div>
    ))}
  </div>
);

export const EstadoVacio: React.FC<{ titulo: string; subtexto?: string }> = ({
  titulo,
  subtexto = 'Cuando un usuario envíe uno, aparecerá aquí.',
}) => (
  <Tarjeta className="flex flex-col items-center px-6 py-10 text-center" role="status">
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-icon-bg)] text-[var(--color-primary)]">
      <Inbox className="h-7 w-7" aria-hidden="true" />
    </span>
    <p className="mt-4 text-base font-extrabold text-[var(--color-text)]">{titulo}</p>
    <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">{subtexto}</p>
  </Tarjeta>
);

export const EstadoError: React.FC<{ onReintentar: () => void }> = ({ onReintentar }) => (
  <Tarjeta tono="sos" className="flex flex-col items-center px-6 py-8 text-center" role="alert">
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[var(--color-sos)]">
      <WifiOff className="h-7 w-7" aria-hidden="true" />
    </span>
    <p className="mt-4 text-base font-extrabold text-[var(--color-sos-text)]">No se pudo cargar el registro</p>
    <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">Revisa tu conexión e inténtalo otra vez.</p>
    <Boton className="mt-5" onClick={onReintentar} icono={<RotateCw className="h-4 w-4" />}>
      Reintentar
    </Boton>
  </Tarjeta>
);

/** Encabezado de bloque: eyebrow a la izquierda y enlace/acción a la derecha */
export const CabeceraBloque: React.FC<{ titulo: string; id?: string; accion?: React.ReactNode }> = ({
  titulo,
  id,
  accion,
}) => (
  <div className="mb-2.5 mt-6 flex items-center justify-between gap-3">
    <Eyebrow as="h2" id={id}>
      {titulo}
    </Eyebrow>
    {accion}
  </div>
);
