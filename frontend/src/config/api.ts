/**
 * Configuración centralizada de endpoints de API para el frontend móvil y web.
 * Permite cambiar la URL entre local y túnel global HTTPS en un solo lugar.
 */

// Por defecto usamos la URL activa del túnel de Cloudflare o variable VITE_API_URL
const FALLBACK_GLOBAL_URL = 'http://10.39.207.111:3000';

export const API_BASE_URL: string =
  (import.meta as any).env?.VITE_API_URL || FALLBACK_GLOBAL_URL;

export const ENDPOINTS = {
  health: `${API_BASE_URL}/health`,
  latestVersion: `${API_BASE_URL}/api/app/latest-version`,
  visionStatus: `${API_BASE_URL}/api/vision/status`,
  localModelInfo: `${API_BASE_URL}/api/vision/local-model-info`,
  ocrScan: `${API_BASE_URL}/api/vision/ocr-scan`,
  describe: `${API_BASE_URL}/api/vision/describe`,
  auth: {
    login: `${API_BASE_URL}/api/auth/login`,
    register: `${API_BASE_URL}/api/auth/register`,
    me: `${API_BASE_URL}/api/auth/me`,
  },
  contacts: `${API_BASE_URL}/api/contacts`,
  sos: {
    dispatch: `${API_BASE_URL}/api/sos/dispatch`,
    cancel: `${API_BASE_URL}/api/sos/cancel`,
  },
};

