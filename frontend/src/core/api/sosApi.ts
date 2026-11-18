import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { API_BASE_URL, fetchWithApiFallback } from '../../config/api';
import { HardwareControls } from '../hardware/HardwareControls';
import type { EmergencyContact } from '../../context/AppContext';

const JWT_STORAGE_KEY = 'asistente_jwt_token';

export interface AuthApiResult {
  ok: boolean;
  token?: string;
  user?: {
    id_usuario?: string | number;
    nombres?: string;
    apellidos?: string;
    correo?: string;
  };
  error?: string;
  code?: string;
}

export interface SosNotificationStatus {
  id_contacto: string;
  nombre_contacto: string;
  canal: string;
  estado: string;
  destino: string;
}

export interface SosDispatchResponse {
  success: boolean;
  id_alerta?: string;
  estado?: string;
  latitud?: number;
  longitud?: number;
  precision_gps_m?: number;
  fecha_creacion?: string;
  total_contactos_notificados?: number;
  notificaciones?: SosNotificationStatus[];
  error?: string;
}

export function getStoredJwtToken(): string {
  try {
    return localStorage.getItem(JWT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredJwtToken(token: string): void {
  try {
    if (token) {
      localStorage.setItem(JWT_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(JWT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function sanitizeUiError(rawMessage: unknown, fallback: string): string {
  const text = String(rawMessage || '').trim();
  if (
    !text ||
    text.length > 140 ||
    /prisma|invocation in|authentication failed|econnrefused|c:\\|\/src\//i.test(text)
  ) {
    return fallback;
  }
  return text;
}

async function performAuthLogin(payload: {
  correo?: string;
  password?: string;
  google_sub?: string;
  nombres?: string;
}): Promise<AuthApiResult> {
  try {
    const res = await fetchWithApiFallback('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token) {
      const fallbackMsg =
        res.status >= 500
          ? 'Servicio no disponible en este momento. Intenta más tarde.'
          : 'Correo o contraseña incorrectos.';
      return {
        ok: false,
        code: data?.code,
        error: sanitizeUiError(data?.message, fallbackMsg),
      };
    }

    setStoredJwtToken(data.token);
    if (Capacitor.isNativePlatform()) {
      HardwareControls.syncSosNativeConfig({
        apiBaseUrl: API_BASE_URL,
        jwtToken: data.token,
      }).catch(() => {});
    }

    return {
      ok: true,
      token: data.token,
      user: data.user,
    };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'No se pudo conectar con el servidor. Verifica tu conexión a internet.',
    };
  }
}

export async function loginWithEmailPassword(
  correo: string,
  password: string
): Promise<AuthApiResult> {
  return performAuthLogin({ correo, password });
}

export async function loginWithGoogleSub(
  google_sub: string,
  correo: string,
  nombres: string
): Promise<AuthApiResult> {
  return performAuthLogin({ google_sub, correo, nombres });
}

export async function registerUserAccount(params: {
  nombres: string;
  apellidos: string;
  correo: string;
  password: string;
  telefono?: string;
  fecha_nacimiento?: string;
}): Promise<AuthApiResult> {
  try {
    const regRes = await fetchWithApiFallback('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const regData = await regRes.json().catch(() => null);
    if (!regRes.ok) {
      const diag = Array.isArray(regData?.diagnostics) ? regData.diagnostics[0] : null;
      return {
        ok: false,
        error: sanitizeUiError(
          diag || regData?.message,
          'No se pudo completar el registro. Intenta más tarde.'
        ),
      };
    }

    return await loginWithEmailPassword(params.correo, params.password);
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'No se pudo conectar con el servidor para registrar tu cuenta.',
    };
  }
}

export async function fetchBackendContacts(tokenOverride?: string): Promise<EmergencyContact[] | null> {
  const token = tokenOverride || getStoredJwtToken();
  if (!token) return null;

  try {
    const res = await fetchWithApiFallback('/api/contacts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const list: any[] = data?.contacts || [];
    return list.map((c) => ({
      id: `db_${c.id_contacto}`,
      backendId: String(c.id_contacto),
      name: String(c.nombre || ''),
      relationship: String(c.parentesco || c.relacion || 'Familiar'),
      phone: String(c.telefono || ''),
      email: String(c.correo || ''),
      notifyBy: 'email' as const,
      isPrimary: Boolean(c.es_principal),
      isDeleted: false,
    }));
  } catch {
    return null;
  }
}

export async function createBackendContact(
  c: Omit<EmergencyContact, 'id'>,
  tokenOverride?: string
): Promise<string | null> {
  const token = tokenOverride || getStoredJwtToken();
  if (!token) return null;

  try {
    const res = await fetchWithApiFallback('/api/contacts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nombre: c.name,
        parentesco: c.relationship || 'Familiar',
        telefono: c.phone || '0000000000',
        correo: c.email.trim().toLowerCase(),
        es_principal: Boolean(c.isPrimary),
        via_correo: true,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.contact?.id_contacto ? String(data.contact.id_contacto) : null;
  } catch {
    return null;
  }
}

export async function updateBackendContact(
  backendId: string,
  updated: Partial<EmergencyContact>,
  tokenOverride?: string
): Promise<void> {
  const token = tokenOverride || getStoredJwtToken();
  if (!token || !backendId) return;

  try {
    const payload: Record<string, any> = {};
    if (updated.name !== undefined) payload.nombre = updated.name;
    if (updated.relationship !== undefined) payload.parentesco = updated.relationship;
    if (updated.phone !== undefined) payload.telefono = updated.phone;
    if (updated.email !== undefined) payload.correo = updated.email.trim().toLowerCase();
    if (updated.isPrimary !== undefined) payload.es_principal = updated.isPrimary;

    await fetchWithApiFallback(`/api/contacts/${backendId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Ignore offline error
  }
}

export async function deleteBackendContact(
  backendId: string,
  tokenOverride?: string
): Promise<void> {
  const token = tokenOverride || getStoredJwtToken();
  if (!token || !backendId) return;

  try {
    await fetchWithApiFallback(`/api/contacts/${backendId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore offline error
  }
}

export async function syncContactsToBackend(
  contacts: EmergencyContact[],
  tokenOverride?: string
): Promise<void> {
  const token = tokenOverride || getStoredJwtToken();
  if (!token) return;

  const activeLocal = contacts.filter((c) => !c.isDeleted && c.email?.trim());
  if (activeLocal.length === 0) return;

  try {
    const dbContacts = await fetchBackendContacts(token);
    if (!dbContacts) return;
    const existingEmails = new Set<string>(
      dbContacts.map((c) => c.email.toLowerCase().trim())
    );

    for (const c of activeLocal) {
      const emailNorm = c.email.toLowerCase().trim();
      if (existingEmails.has(emailNorm)) continue;
      await createBackendContact(c, token);
    }
  } catch {
    // Ignore offline fallback
  }
}

export async function getCurrentGpsCoordinates(): Promise<{
  latitud: number;
  longitud: number;
  precision_gps_m: number;
  hasFix: boolean;
}> {
  if (Capacitor.isNativePlatform()) {
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 4500,
        maximumAge: 15000,
      });
      return {
        latitud: pos.coords.latitude,
        longitud: pos.coords.longitude,
        precision_gps_m: Math.round(pos.coords.accuracy || 10),
        hasFix: true,
      };
    } catch {
      // Fallback to browser navigator.geolocation
    }
  }

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 4500,
          maximumAge: 15000,
        });
      });
      return {
        latitud: pos.coords.latitude,
        longitud: pos.coords.longitude,
        precision_gps_m: Math.round(pos.coords.accuracy || 12),
        hasFix: true,
      };
    } catch {
      // Ignore geolocation failure
    }
  }

  return {
    latitud: 0,
    longitud: 0,
    precision_gps_m: 100,
    hasFix: false,
  };
}

export function buildContactsFallbackPayload(contacts: EmergencyContact[]) {
  return contacts
    .filter((c) => !c.isDeleted && c.email?.trim())
    .map((c) => ({
      nombre: c.name,
      correo: c.email.trim().toLowerCase(),
      telefono: c.phone || '0000000000',
      relacion: c.relationship || 'Familiar',
      es_principal: Boolean(c.isPrimary),
    }));
}

export async function dispatchRealSos(params: {
  latitud: number;
  longitud: number;
  precision_gps_m: number;
  motivo: 'CAIDA_GIROSCOPIO' | 'SOS_BOTON_VOLUMEN' | 'SOS_VOZ' | 'SOS_UI';
  pico_aceleracion_g?: number;
  pico_giroscopio_rad_s?: number;
  correo_usuario?: string;
  nombre_usuario?: string;
  contacts: EmergencyContact[];
}): Promise<SosDispatchResponse> {
  const token = getStoredJwtToken();

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetchWithApiFallback('/api/sos/dispatch', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        latitud: params.latitud,
        longitud: params.longitud,
        precision_gps_m: params.precision_gps_m,
        motivo: params.motivo,
        pico_aceleracion_g: params.pico_aceleracion_g,
        pico_giroscopio_rad_s: params.pico_giroscopio_rad_s,
        correo_usuario: params.correo_usuario || undefined,
        nombre_usuario: params.nombre_usuario || undefined,
        contactos_respaldo: buildContactsFallbackPayload(params.contacts),
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        error: sanitizeUiError(data?.message, 'No se pudo enviar la alerta en este momento.'),
      };
    }
    return data as SosDispatchResponse;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Error de conexión al despachar SOS',
    };
  }
}

export function getSosApiBaseUrl(): string {
  return API_BASE_URL;
}
