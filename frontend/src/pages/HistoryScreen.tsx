import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ScanText,
  Mic,
  AlertTriangle,
  ExternalLink,
  ShieldAlert,
  Users,
  Settings,
  History as HistoryIcon,
} from 'lucide-react';
import { useApp, type HistoryAlert } from '../context/AppContext';
import { ScreenHeader } from '../components/ScreenHeader';
import {
  loadSessions,
  SESSIONS_CHANGED_EVENT,
  type CodigoModulo,
  type EstadoSesion,
  type SesionAsistenciaLocal,
} from '../core/history/sessionHistory';
import {
  formatClock,
  formatClockSpoken,
  groupByDay,
  localDayKey,
  msUntilNextMidnight,
} from '../core/history/dayGroups';
import {
  ACTIVITIES_CHANGED_EVENT,
  activitySpokenText,
  activityText,
  loadActivities,
  type CategoriaActividad,
  type LogActividadLocal,
} from '../core/history/activityHistory';
import { useRegistroSeccion } from '../core/backend/useRegistroSeccion';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';
import type { DayGroup } from '../core/history/dayGroups';

const SECTIONS: Record<CategoriaActividad, { name: string; icon: React.FC<{ className?: string }> }> = {
  CONTACTOS: { name: 'Contactos', icon: Users },
  AJUSTES: { name: 'Ajustes', icon: Settings },
};

/** Elemento de la pestaña "Sesiones": una sesión de módulo o una acción en Contactos/Ajustes. */
type TimelineItem =
  | { kind: 'session'; id: string; fecha: string; session: SesionAsistenciaLocal }
  | { kind: 'activity'; id: string; fecha: string; activity: LogActividadLocal };

function activityAriaLabel(a: LogActividadLocal): string {
  const section = SECTIONS[a.categoria]?.name ?? 'Actividad';
  return `${section}, a las ${formatClockSpoken(new Date(a.fecha_hora))}, ${activitySpokenText(a)}`;
}

const MODULES: Record<
  CodigoModulo,
  { name: string; icon: React.FC<{ className?: string }>; iconStyle: string; unit: [string, string] }
> = {
  GUIA_CAMINO: {
    name: 'Detección de objetos',
    icon: Compass,
    iconStyle: 'bg-[#E7EFF6] text-[#2B5784]',
    unit: ['detección', 'detecciones'],
  },
  ESCANER_VISUAL: {
    name: 'Escáner visual',
    icon: ScanText,
    iconStyle: 'bg-[#CCFBF1] text-[#0F766E]',
    unit: ['lectura', 'lecturas'],
  },
  PRACTICA_VOZ: {
    name: 'Práctica de voz',
    icon: Mic,
    iconStyle: 'bg-[#EDE9FE] text-[#6D28D9]',
    unit: ['comando', 'comandos'],
  },
};

const STATUS: Record<EstadoSesion, { label: string; style: string }> = {
  FINALIZADA: { label: 'Finalizada', style: 'text-[#15803D] bg-[#DCFCE7] border-[#86EFAC]' },
  SIN_CONEXION: { label: 'Sin conexión', style: 'text-[#B45309] bg-[#FEF3C7] border-[#FCD34D]' },
  INTERRUMPIDA: { label: 'Interrumpida', style: 'text-[#475569] bg-[#E2E8F0] border-[#CBD5E1]' },
  EN_PROCESO: { label: 'En curso', style: 'text-[#2B5784] bg-[#E7EFF6] border-[#BFD3E6]' },
};

const plural = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;

/** "A", "A y B", "A, B y C" */
function joinSpanish(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}

function sessionEnd(s: SesionAsistenciaLocal): Date {
  return new Date(s.fecha_fin || s.ultima_actividad || s.fecha_inicio);
}

function sessionAriaLabel(s: SesionAsistenciaLocal): string {
  const mod = MODULES[s.codigo_modulo];
  const inicio = new Date(s.fecha_inicio);
  return [
    mod?.name ?? 'Sesión',
    `de ${formatClockSpoken(inicio)} a ${formatClockSpoken(sessionEnd(s))}`,
    plural(s.total_operaciones, mod?.unit ?? ['operación', 'operaciones']),
    (STATUS[s.estado]?.label ?? s.estado).toLowerCase(),
  ].join(', ');
}

function alertSpokenText(a: HistoryAlert): string {
  const hora = a.fecha ? formatClockSpoken(new Date(a.fecha)) : a.timestamp;
  const avisados =
    a.contactsNotifiedCount === 1
      ? '1 contacto avisado'
      : `${a.contactsNotifiedCount} contactos avisados`;
  return `Alerta SOS enviada a las ${hora}, ${avisados}, severidad ${a.severity}, ${a.location}`;
}

/** Máximo de registros que se leen en voz alta (los más recientes). */
const MAX_REGISTROS_LEIDOS = 10;

/** Lee los grupos por día ("Hoy: … . Ayer: …") con tope de registros. */
function groupsSpokenText<T>(groups: DayGroup<T>[], itemText: (item: T) => string): string {
  const partes: string[] = [];
  let leidos = 0;
  let total = 0;
  for (const g of groups) {
    total += g.items.length;
    const restantes = MAX_REGISTROS_LEIDOS - leidos;
    if (restantes <= 0) continue;
    const items = g.items.slice(0, restantes);
    leidos += items.length;
    // "HOY" / "AYER" en mayúsculas → "Hoy" / "Ayer" (para que no se deletree)
    const label =
      g.label === g.label.toUpperCase()
        ? g.label.charAt(0) + g.label.slice(1).toLowerCase()
        : g.label;
    partes.push(`${label}: ${items.map(itemText).join('. ')}.`);
  }
  if (total > leidos) {
    partes.push(`Y ${plural(total - leidos, ['registro anterior', 'registros anteriores'])} más.`);
  }
  return partes.join(' ');
}

/**
 * Texto de la pantalla Historial: resumen de hoy + registros de la pestaña activa con hora
 * y detalle. Lo usan la lectura automática al entrar y el botón de parlante.
 */
export function getTextoHistorial({
  activeTab,
  sessions,
  activities,
  alerts,
  timelineGroups,
  alertGroups,
  now,
}: {
  activeTab: 'sessions' | 'alerts';
  sessions: SesionAsistenciaLocal[];
  activities: LogActividadLocal[];
  alerts: HistoryAlert[];
  timelineGroups: DayGroup<TimelineItem>[];
  alertGroups: DayGroup<HistoryAlert>[];
  now: Date;
}): string {
  const todayKey = localDayKey(now);
  const counts = new Map<CodigoModulo, number>();
  for (const s of sessions) {
    if (localDayKey(new Date(s.fecha_inicio)) === todayKey) {
      counts.set(s.codigo_modulo, (counts.get(s.codigo_modulo) ?? 0) + 1);
    }
  }
  const used = (Object.keys(MODULES) as CodigoModulo[])
    .filter((m) => counts.has(m))
    .map((m) => {
      const n = counts.get(m)!;
      return `${MODULES[m].name} ${n} ${n === 1 ? 'vez' : 'veces'}`;
    });

  const changes = new Map<CategoriaActividad, number>();
  for (const a of activities) {
    if (localDayKey(new Date(a.fecha_hora)) === todayKey) {
      changes.set(a.categoria, (changes.get(a.categoria) ?? 0) + 1);
    }
  }
  // "2 cambios en Contactos y 1 en Ajustes": la palabra "cambio(s)" solo en el primero
  const changed = (Object.keys(SECTIONS) as CategoriaActividad[])
    .filter((c) => changes.has(c))
    .map((c, i) => {
      const n = changes.get(c)!;
      return i === 0
        ? `${plural(n, ['cambio', 'cambios'])} en ${SECTIONS[c].name}`
        : `${n} en ${SECTIONS[c].name}`;
    });

  const alertsToday = alerts.filter(
    (a) => a.fecha && localDayKey(new Date(a.fecha)) === todayKey
  ).length;

  const parts: string[] = [];
  if (used.length) parts.push(`usaste ${joinSpanish(used)}`);
  if (changed.length) parts.push(`hiciste ${joinSpanish(changed)}`);
  const todayText = parts.length
    ? `Hoy ${parts.join(', ')}.`
    : 'Hoy no usaste ninguna sección.';
  const alertsText = alertsToday
    ? `Tienes ${plural(alertsToday, ['alerta', 'alertas'])} hoy.`
    : 'No tienes alertas hoy.';

  let detalle: string;
  if (activeTab === 'sessions') {
    detalle =
      timelineGroups.length === 0
        ? 'Pestaña Sesiones: aún no tienes actividad registrada.'
        : 'Pestaña Sesiones. ' +
          groupsSpokenText(timelineGroups, (item) =>
            item.kind === 'session'
              ? sessionAriaLabel(item.session)
              : activityAriaLabel(item.activity)
          );
  } else {
    detalle =
      alertGroups.length === 0
        ? 'Pestaña Alertas: aún no tienes alertas emitidas.'
        : 'Pestaña Alertas. ' + groupsSpokenText(alertGroups, alertSpokenText);
  }

  return `Historial. ${todayText} ${alertsText} ${detalle}`;
}

export const HistoryScreen: React.FC = () => {
  const { alerts, userEmail, speakAnnouncement } = useApp();
  const [activeTab, setActiveTab] = useState<'sessions' | 'alerts'>('sessions');
  const [sessions, setSessions] = useState<SesionAsistenciaLocal[]>(() => loadSessions(userEmail));
  const [activities, setActivities] = useState<LogActividadLocal[]>(() =>
    loadActivities(userEmail)
  );
  const [now, setNow] = useState<Date>(() => new Date());
  // CU16: uso del Historial con el número de sesiones que el usuario tenía para revisar
  const { fijar: fijarSesiones } = useRegistroSeccion('HISTORIAL', 'sesiones');
  useEffect(() => fijarSesiones(sessions.length), [fijarSesiones, sessions.length]);

  const refresh = useCallback(() => {
    setSessions(loadSessions(userEmail));
    setActivities(loadActivities(userEmail));
    setNow(new Date());
  }, [userEmail]);

  // Recargar al registrarse una sesión o actividad y al volver a la app (la carga inicial está en useState)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(SESSIONS_CHANGED_EVENT, refresh);
    window.addEventListener(ACTIVITIES_CHANGED_EVENT, refresh);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener(SESSIONS_CHANGED_EVENT, refresh);
      window.removeEventListener(ACTIVITIES_CHANGED_EVENT, refresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refresh]);

  // A medianoche los grupos se recalculan solos (lo de HOY pasa a AYER)
  useEffect(() => {
    const timer = setTimeout(refresh, msUntilNextMidnight(now));
    return () => clearTimeout(timer);
  }, [now, refresh]);

  // Sesiones y actividades mezcladas en orden cronológico (lo más reciente primero)
  const timelineGroups = useMemo(() => {
    const items: TimelineItem[] = [
      ...sessions.map((s): TimelineItem => ({
        kind: 'session',
        id: s.id_sesion,
        fecha: s.fecha_inicio,
        session: s,
      })),
      ...activities.map((a): TimelineItem => ({
        kind: 'activity',
        id: a.id_log,
        fecha: a.fecha_hora,
        activity: a,
      })),
    ];
    return groupByDay(items, (item) => item.fecha, now);
  }, [sessions, activities, now]);
  const alertGroups = useMemo(
    () => groupByDay<HistoryAlert>(alerts, (a) => a.fecha, now),
    [alerts, now]
  );

  // Texto de la pantalla (pestaña activa): lectura automática al entrar y botón de parlante.
  // Sesiones, actividades y alertas se cargan al montar (desde el almacenamiento local).
  const textoPantalla = getTextoHistorial({
    activeTab,
    sessions,
    activities,
    alerts,
    timelineGroups,
    alertGroups,
    now,
  });
  useLecturaAutomatica(textoPantalla);

  const handleReadSummary = () => {
    void speakAnnouncement(textoPantalla);
  };

  return (
    <div>
      <ScreenHeader
        title="Historial"
        onSpeak={handleReadSummary}
        speakLabel="Leer en voz alta el resumen de hoy y tus registros"
      />

      <div className="px-5 py-5 space-y-5">
        <p className="text-sm font-semibold text-[#586B7B]">
          Registro cronológico de tus actividades y alertas emitidas.
        </p>

        {/* Tabs: Sesiones vs Alertas */}
        <div className="grid grid-cols-2 p-1.5 bg-[#ECE8DD] rounded-2xl border border-[#D8D2C2]">
          <button
            type="button"
            aria-pressed={activeTab === 'sessions'}
            onClick={() => {
              setActiveTab('sessions');
              speakAnnouncement('Pestaña de sesiones');
            }}
            className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
              activeTab === 'sessions'
                ? 'bg-[#2B5784] text-white shadow-xs'
                : 'text-[#586B7B] hover:text-[#1C2B38]'
            }`}
          >
            <Compass className="w-4 h-4" />
            Sesiones
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'alerts'}
            onClick={() => {
              setActiveTab('alerts');
              speakAnnouncement('Pestaña de alertas');
            }}
            className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
              activeTab === 'alerts'
                ? 'bg-[#2B5784] text-white shadow-xs'
                : 'text-[#586B7B] hover:text-[#1C2B38]'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            Alertas
          </button>
        </div>

        {/* Pestaña 1: Sesiones (sesiones de los módulos + acciones en Contactos y Ajustes) */}
        {activeTab === 'sessions' &&
          (timelineGroups.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-[#D8D2C2] rounded-2xl px-5 py-8 flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 rounded-full bg-[#E7EFF6] flex items-center justify-center text-[#2B5784]">
                <HistoryIcon className="w-7 h-7" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#1C2B38] leading-snug">
                Aún no tienes actividad. Cuando uses Detección de objetos, Escáner visual, Práctica
                de voz, Contactos o Ajustes, aparecerá aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {timelineGroups.map((group) => (
                <section key={group.key} aria-labelledby={`ses-${group.key}`}>
                  <h2
                    id={`ses-${group.key}`}
                    className="text-xs font-black tracking-wider text-[#586B7B] uppercase"
                  >
                    {group.label}
                  </h2>
                  <ul className="mt-2 space-y-3">
                    {group.items.map((item) => {
                      if (item.kind === 'activity') {
                        const a = item.activity;
                        const section = SECTIONS[a.categoria];
                        const SectionIcon = section?.icon ?? Settings;
                        return (
                          <li
                            key={item.id}
                            aria-label={activityAriaLabel(a)}
                            className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0" aria-hidden="true">
                              <div className="w-10 h-10 rounded-xl bg-[#E3EFFB] text-[#2B5784] flex items-center justify-center shrink-0">
                                <SectionIcon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-black text-[#1C2B38]">
                                  {section?.name ?? 'Actividad'}
                                </p>
                                <p className="text-xs font-semibold text-[#586B7B] mt-0.5 break-words">
                                  {formatClock(new Date(a.fecha_hora))} · {activityText(a)}
                                </p>
                              </div>
                            </div>
                          </li>
                        );
                      }

                      const s = item.session;
                      const mod = MODULES[s.codigo_modulo];
                      const status = STATUS[s.estado] ?? STATUS.FINALIZADA;
                      const Icon = mod?.icon ?? Compass;
                      return (
                        <li
                          key={item.id}
                          aria-label={sessionAriaLabel(s)}
                          className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0" aria-hidden="true">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                mod?.iconStyle ?? 'bg-[#E7EFF6] text-[#2B5784]'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-black text-[#1C2B38]">
                                {mod?.name ?? 'Sesión'}
                              </p>
                              <p className="text-xs font-semibold text-[#586B7B] mt-0.5">
                                {formatClock(new Date(s.fecha_inicio))} –{' '}
                                {formatClock(sessionEnd(s))} ·{' '}
                                {plural(s.total_operaciones, mod?.unit ?? ['operación', 'operaciones'])}
                              </p>
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${status.style}`}
                          >
                            {status.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          ))}

        {/* Pestaña 2: Alertas (solo alertas) */}
        {activeTab === 'alerts' &&
          (alertGroups.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-[#D8D2C2] rounded-2xl px-5 py-8 flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 rounded-full bg-[#FDE8E1] flex items-center justify-center text-[#D94834]">
                <ShieldAlert className="w-7 h-7" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#1C2B38]">Aún no tienes alertas emitidas.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {alertGroups.map((group) => (
                <section key={group.key} aria-labelledby={`alt-${group.key}`}>
                  <h2
                    id={`alt-${group.key}`}
                    className="text-xs font-black tracking-wider text-[#586B7B] uppercase"
                  >
                    {group.label}
                  </h2>
                  <div className="mt-2 space-y-3">
                    {group.items.map((alert) => (
                      <div
                        key={alert.id}
                        className="bg-white border-2 border-[#F1A68E] rounded-2xl p-4 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#FDE8E1] border border-[#D94834] flex items-center justify-center text-[#D94834]">
                              <ShieldAlert className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-black text-[#1C2B38]">
                                Alerta SOS enviada
                              </p>
                              <p className="text-xs font-semibold text-[#586B7B]">
                                {alert.fecha ? formatClock(new Date(alert.fecha)) : alert.timestamp}{' '}
                                ·{' '}
                                {alert.contactsNotifiedCount === 1
                                  ? '1 contacto avisado'
                                  : `${alert.contactsNotifiedCount} contactos avisados`}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-[#D94834] bg-[#FDE8E1] px-2.5 py-0.5 rounded-full border border-[#D94834]">
                            {alert.severity}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-[#586B7B]">{alert.location}</span>
                          <a
                            href={`https://maps.google.com/?q=${alert.coords.lat},${alert.coords.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#2B5784] font-bold flex items-center gap-1 hover:underline"
                          >
                            Ver en mapa
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ))}
      </div>
    </div>
  );
};
