/**
 * Alertas del Historial guardadas en localStorage SEPARADAS POR USUARIO.
 *
 * Clave nueva: `asistente_alerts_v2::<correo>`. La clave vieja global `asistente_alerts_v1`
 * se migra a la del primer usuario que inicia sesión y luego se borra.
 */
import { normalizeUserKey } from './sessionHistory';

export const LEGACY_ALERTS_KEY = 'asistente_alerts_v1';

export const alertsKey = (user: string) => `asistente_alerts_v2::${normalizeUserKey(user)}`;

export function loadAlerts<T>(user: string): T[] {
  try {
    const raw = localStorage.getItem(alertsKey(user));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlerts<T>(user: string, alerts: T[]): void {
  try {
    localStorage.setItem(alertsKey(user), JSON.stringify(alerts));
  } catch {
    // Almacenamiento lleno o bloqueado: no romper la app.
  }
}

/**
 * Mueve las alertas de la clave vieja a la del usuario (sin duplicar ids) y borra la vieja.
 * Las alertas viejas no tienen `fecha`, así que en el Historial aparecen en "Anteriores".
 */
export function migrateLegacyAlerts<T extends { id: string }>(user: string): void {
  if (!user) return;
  let legacy: T[] = [];
  try {
    const raw = localStorage.getItem(LEGACY_ALERTS_KEY);
    if (raw === null) return;
    const parsed = JSON.parse(raw);
    legacy = Array.isArray(parsed) ? parsed : [];
  } catch {
    legacy = [];
  }

  const current = loadAlerts<T>(user);
  const ids = new Set(current.map((a) => a.id));
  const merged = [...current, ...legacy.filter((a) => a && !ids.has(a.id))];
  saveAlerts(user, merged);

  try {
    localStorage.removeItem(LEGACY_ALERTS_KEY);
  } catch {}
}
