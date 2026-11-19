/** Calendario mensual tipo mapa de calor de sesiones (sección 4.2). */
import React from 'react';
import { claveDia, diaYMes, fechaLocal, nombreMes } from '../../pages/admin/adminFormato';

const ENCABEZADOS = [
  { corto: 'L', largo: 'lunes' },
  { corto: 'M', largo: 'martes' },
  { corto: 'M', largo: 'miércoles' },
  { corto: 'J', largo: 'jueves' },
  { corto: 'V', largo: 'viernes' },
  { corto: 'S', largo: 'sábado' },
  { corto: 'D', largo: 'domingo' },
];

const tono = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3);

const ESTILO_TONO = [
  'bg-[var(--heat-0)] border border-[var(--color-card-border)] text-[var(--color-text)]',
  'bg-[var(--heat-1)] text-[var(--color-text)]',
  'bg-[var(--heat-2)] text-[#1B2A40]',
  'bg-[var(--heat-3)] text-white',
];

export const CalendarioCalor: React.FC<{
  anio: number;
  mes: number;
  hoy: Date;
  sesionesPorDia: Record<string, number>;
}> = ({ anio, mes, hoy, sesionesPorDia }) => {
  // Fechas del calendario en America/Guayaquil (independiente de la zona del navegador)
  const diasMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  // getUTCDay(): 0 = domingo → convertir a semana que empieza el lunes
  const desfase = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7;
  const claveHoy = claveDia(hoy);

  const celdas: (Date | null)[] = [
    ...Array.from({ length: desfase }, () => null),
    ...Array.from({ length: diasMes }, (_, i) => fechaLocal(anio, mes, i + 1, 12)),
  ];

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
        {ENCABEZADOS.map((d) => (
          <span key={d.largo} className="text-center text-[11px] font-extrabold text-[var(--color-text-secondary)]">
            {d.corto}
          </span>
        ))}
      </div>
      <ol
        className="mt-1.5 grid grid-cols-7 gap-1.5"
        aria-label={`Calendario de sesiones de ${nombreMes(mes)} ${anio}`}
      >
        {celdas.map((d, i) => {
          if (!d) return <li key={`v${i}`} aria-hidden="true" />;
          const clave = claveDia(d);
          const futuro = clave > claveHoy;
          const n = sesionesPorDia[clave] ?? 0;
          const esHoy = clave === claveHoy;
          const etiqueta = futuro
            ? `${diaYMes(d)}, día futuro`
            : `${diaYMes(d)}, ${n === 1 ? '1 sesión' : `${n} sesiones`}${esHoy ? ', hoy' : ''}`;
          return (
            <li
              key={clave}
              aria-label={etiqueta}
              className={`flex aspect-square items-center justify-center rounded-lg text-xs font-bold ${
                futuro
                  ? 'border border-dashed border-[var(--color-card-border)] bg-transparent text-[var(--color-muted)]'
                  : ESTILO_TONO[tono(n)]
              } ${esHoy ? 'ring-2 ring-[var(--color-sos)] ring-offset-1' : ''}`}
            >
              <span aria-hidden="true">{Number(clave.slice(8))}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] font-semibold text-[var(--color-text-secondary)]">
        <span>Menos</span>
        {ESTILO_TONO.map((c, i) => (
          <span key={i} aria-hidden="true" className={`h-3.5 w-3.5 rounded ${c}`} />
        ))}
        <span>Más</span>
      </div>
    </div>
  );
};
