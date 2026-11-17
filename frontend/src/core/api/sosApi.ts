import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { API_BASE_URL, fetchWithApiFallback } from '../../config/api';
import { HardwareControls } from '../hardware/HardwareControls';
import type { EmergencyContact } from '../../context/AppContext';

const JWT_STORAGE_KEY = 'asistente_jwt_token';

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

export async function syncBackendAuthLogin(params: {
  correo?: string;
  password?: string;
  google_sub?: string;
  nombres?: string;
}): Promise<string> {
  try {
    const res = await fetchWithApiFallback('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return '';
    const data = await res.json().catch(() => null);
    if (data?.token) {
      setStoredJwtToken(data.token);
      if (Capacitor.isNativePlatform()) {
        HardwareControls.syncSosNativeConfig({
          apiBaseUrl: API_BASE_URL,
          jwtToken: data.token,
        }).catch(() => {});
      }
      return data.token;
    }
    return '';
  } catch {
    return '';
  }
}

export async function syncBackendRegister(params: {
  nombres: string;
  apellidos: string;
  correo: string;
  password: string;
  telefono?: string;
}): Promise<string> {
  try {
    const regRes = await fetchWithApiFallback('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (regRes.ok || regRes.status === 409) {
      return await syncBackendAuthLogin({
        correo: params.correo,
        password: params.password,
      });
    }
    return '';
  } catch {
    return '';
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
    const listRes = await fetchWithApiFallback('/api/contacts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!listRes.ok) return;
    const listData = await listRes.json().catch(() => null);
    const existingEmails = new Set<string>(
      (listData?.contacts || []).map((c: any) => String(c.correo || '').toLowerCase().trim())
    );

    for (const c of activeLocal) {
      const emailNorm = c.email.toLowerCase().trim();
      if (existingEmails.has(emailNorm)) continue;

      await fetchWithApiFallback('/api/contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombre: c.name,
          relacion: c.relationship || 'Familiar',
          telefono: c.phone || '0000000000',
          correo: emailNorm,
          es_principal: Boolean(c.isPrimary),
          via_correo: true,
        }),
      }).catch(() => {});
    }
  } catch {
    // Offline fallback: localStorage keeps contacts safely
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
  contacts: EmergencyContact[];
}): Promise<SosDispatchResponse> {
  const token = getStoredJwtToken();
  if (!token) {
    return {
      success: false,
      error: 'Sin sesión autenticada en servidor (inicia sesión nuevamente con conexión).',
    };
  }

  try {
    const res = await fetchWithApiFallback('/api/sos/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        latitud: params.latitud,
        longitud: params.longitud,
        precision_gps_m: params.precision_gps_m,
        motivo: params.motivo,
        pico_aceleracion_g: params.pico_aceleracion_g,
        pico_giroscopio_rad_s: params.pico_giroscopio_rad_s,
        contactos_respaldo: buildContactsFallbackPayload(params.contacts),
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        error: data?.message || `Error HTTP ${res.status}`,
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
