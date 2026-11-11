/**
 * Configuración centralizada de endpoints de API para el frontend móvil y web.
 * Permite cambiar la URL entre local y túnel global HTTPS en un solo lugar.
 */

// Por defecto usamos la URL activa del túnel de Cloudflare o variable VITE_API_URL
const FALLBACK_GLOBAL_URL = 'https://matching-buck-spreading-nicole.trycloudflare.com';
export const FALLBACK_LAN_URL = 'http://192.168.1.5:3000';

export const API_BASE_URL: string =
  (import.meta as any).env?.VITE_API_URL || FALLBACK_GLOBAL_URL;

/**
 * Realiza una petición HTTP probando primero el túnel global HTTPS (API_BASE_URL)
 * y, si falla por red/túnel caído, reintenta automáticamente contra la IP LAN local (FALLBACK_LAN_URL).
 */
export async function fetchWithApiFallback(
  pathOrUrl: string,
  options?: RequestInit
): Promise<Response> {
  const relativePath = pathOrUrl.startsWith('http')
    ? pathOrUrl.replace(API_BASE_URL, '').replace(FALLBACK_LAN_URL, '')
    : pathOrUrl;

  const primaryUrl = `${API_BASE_URL}${relativePath}`;
  try {
    const res = await fetch(primaryUrl, options);
    // Si Cloudflare devuelve 530 / 502 (túnel reiniciado), probar IP LAN
    if (res.status === 530 || res.status === 502) {
      throw new Error(`Tunnel HTTP ${res.status}`);
    }
    return res;
  } catch (primaryErr) {
    if (API_BASE_URL !== FALLBACK_LAN_URL) {
      return fetch(`${FALLBACK_LAN_URL}${relativePath}`, options);
    }
    throw primaryErr;
  }
}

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

export const LOCAL_GEMMA4_MODEL_CONFIG = {
  modelId: 'gemma-4-26b-a4b-it-iq2',
  version: '2.0.0',
  fileName: 'gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
  mmprojFileName: 'gemma-4-26B-mmproj-BF16.gguf',
  // Prioridad de espejos globales (funciona en Guayaquil, datos móviles o Wi-Fi) + respaldo LAN
  downloadUrls: [
    `${API_BASE_URL}/public/models/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf`,
    'https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/resolve/main/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
    `${FALLBACK_LAN_URL}/public/models/gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf`,
  ],
  mmprojUrls: [
    `${API_BASE_URL}/public/models/gemma-4-26B-mmproj-BF16.gguf`,
    'https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/resolve/main/mmproj-BF16.gguf',
    `${FALLBACK_LAN_URL}/public/models/gemma-4-26B-mmproj-BF16.gguf`,
  ],
};

