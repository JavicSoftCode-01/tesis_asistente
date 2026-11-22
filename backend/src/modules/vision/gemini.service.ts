import { env } from '../../config/env.js';
import { registrar } from '../registros/registro.service.js';
import { logger } from '../../config/logs.js';

export interface GeminiVisionRequest {
  systemPrompt: string;
  userPrompt: string;
  imageBase64?: string;
  imagesBase64?: string[];
  jsonMode?: boolean;
  maxOutputTokens?: number;
}

export type VisionErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'AUTH_ERROR'
  | 'API_ERROR';

export interface GeminiVisionResult {
  success: boolean;
  text?: string;
  modelUsed?: string;
  usedFallbackModel?: boolean;
  attempts: number;
  latencyMs?: number;
  error?: string;
  errorCode?: VisionErrorCode;
  userFriendlyError?: string;
}

export class GeminiService {
  private readonly apiKey: string;
  private readonly primaryModel: string;
  private readonly fallbackModels: string[];
  // Cooldown en memoria para saltar en 0ms modelos con cuota 429 agotada o error transitorio
  private static readonly modelCooldowns = new Map<string, number>();

  constructor() {
    this.apiKey = env.GEMINI_API_KEY;
    this.primaryModel = env.GEMINI_MODEL;
    this.fallbackModels = env.GEMINI_FALLBACK_MODELS.split(',')
      .map((m) => m.trim())
      .filter(Boolean);
  }

  private cleanBase64(raw: string): { mimeType: string; data: string } {
    const match = raw.match(/^data:([a-zA-Z0-9\/\-+.]+);base64,(.+)$/);
    if (match) {
      return {
        mimeType: match[1],
        data: match[2],
      };
    }
    return {
      mimeType: 'image/jpeg',
      data: raw,
    };
  }

  private getModelChain(): string[] {
    const all = [
      this.primaryModel,
      ...this.fallbackModels.filter((m) => m !== this.primaryModel),
    ];
    const now = Date.now();
    // Priorizar modelos activos; si todos están en cooldown, intentar los menos expirados
    const active = all.filter((m) => {
      const until = GeminiService.modelCooldowns.get(m);
      return !until || until <= now;
    });
    return active.length > 0 ? active : all;
  }

  private markModelCooldown(model: string, status: number, errText: string) {
    // Solo aplicar cooldown ante 429 (cuota agotada); un 503 puntual no debe expulsar a Gemini 3.1/3.5 hacia Gemma 4
    if (status !== 429) return;
    const now = Date.now();
    const isDailyLimit =
      errText.includes('PerDay') ||
      errText.includes('quotaId=GenerateRequestsPerDay') ||
      errText.includes('quotaId=GenerateContentInputTokensPerModelPerDay');
    const durationMs = isDailyLimit ? 15 * 60 * 1000 : 35 * 1000;
    GeminiService.modelCooldowns.set(model, now + durationMs);
  }

  async checkCloudReachable(): Promise<{
    reachable: boolean;
    primaryModel: string;
    fallbackModelsCount: number;
  }> {
    if (!this.apiKey) {
      return {
        reachable: false,
        primaryModel: this.primaryModel,
        fallbackModelsCount: this.fallbackModels.length,
      };
    }

    if (env.NODE_ENV === 'test') {
      return {
        reachable: true,
        primaryModel: this.primaryModel,
        fallbackModelsCount: this.fallbackModels.length,
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.primaryModel}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'x-goog-api-key': this.apiKey,
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return {
        reachable: res.ok,
        primaryModel: this.primaryModel,
        fallbackModelsCount: this.fallbackModels.length,
      };
    } catch {
      return {
        reachable: false,
        primaryModel: this.primaryModel,
        fallbackModelsCount: this.fallbackModels.length,
      };
    }
  }

  private classifyError(err: any, status?: number): {
    code: VisionErrorCode;
    userMessage: string;
  } {
    const msg = String(err?.message || err || '').toLowerCase();

    if (err?.name === 'AbortError' || msg.includes('abort') || msg.includes('timeout')) {
      return {
        code: 'TIMEOUT',
        userMessage:
          'La conexión a internet está lenta y el análisis tardó demasiado. Intenta nuevamente.',
      };
    }

    if (status === 429 || msg.includes('429') || msg.includes('quota') || msg.includes('rate')) {
      return {
        code: 'QUOTA_EXCEEDED',
        userMessage:
          'El servicio de inteligencia artificial está saturado por límite de peticiones. Espera unos segundos e intenta de nuevo.',
      };
    }

    if (
      status === 503 ||
      status === 502 ||
      status === 500 ||
      msg.includes('503') ||
      msg.includes('unavailable') ||
      msg.includes('high demand')
    ) {
      return {
        code: 'SERVICE_UNAVAILABLE',
        userMessage:
          'Los servidores de inteligencia artificial presentan alta demanda o caída temporal. Intenta en unos instantes.',
      };
    }

    if (status === 401 || status === 403 || msg.includes('401') || msg.includes('403')) {
      return {
        code: 'AUTH_ERROR',
        userMessage: 'Error de autenticación con el servicio de visión en la nube.',
      };
    }

    if (
      msg.includes('fetch failed') ||
      msg.includes('enotfound') ||
      msg.includes('econnrefused') ||
      msg.includes('network') ||
      msg.includes('socket')
    ) {
      return {
        code: 'NETWORK_ERROR',
        userMessage:
          'Sin acceso a internet hacia el servidor de inteligencia artificial. Verifica tu conexión de red.',
      };
    }

    return {
      code: 'API_ERROR',
      userMessage: 'No se pudo procesar la imagen en este momento. Intenta capturar nuevamente.',
    };
  }

  async generateVisionContent(
    req: GeminiVisionRequest,
    maxAttempts: number = 3
  ): Promise<GeminiVisionResult> {
    if (!this.apiKey || env.NODE_ENV === 'test') {
      return {
        success: false,
        attempts: maxAttempts,
        error: !this.apiKey
          ? 'GEMINI_API_KEY no configurada en el entorno'
          : 'Modo test activo (sin llamada externa)',
        errorCode: 'API_ERROR',
        userFriendlyError: 'Servicio en la nube no disponible.',
      };
    }

    const rawImages =
      req.imagesBase64 && req.imagesBase64.length > 0
        ? req.imagesBase64
        : req.imageBase64
        ? [req.imageBase64]
        : [];
    const imageParts = rawImages.map((img) => {
      const { mimeType, data } = this.cleanBase64(img);
      return {
        inline_data: {
          mime_type: mimeType,
          data,
        },
      };
    });

    const modelChain = this.getModelChain();
    const requestStartedAt = Date.now();

    let lastError = '';
    let ultimoModelo = '';
    let lastErrorCode: VisionErrorCode = 'API_ERROR';
    let lastUserMessage =
      'No se pudo procesar la imagen tras probar los modelos de respaldo. Verifica tu conexión.';
    let totalAttemptsExecuted = 0;

    for (let idx = 0; idx < modelChain.length; idx++) {
      const targetModel = modelChain[idx];
      ultimoModelo = targetModel;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;
      const isGemma4 = targetModel.startsWith('gemma-4');
      const perAttemptTimeoutMs = isGemma4 ? 6000 : idx === 0 ? 12000 : 18000;
      const maxModelTries = isGemma4 ? 1 : 2;
      const disableThinking =
        !isGemma4 &&
        !targetModel.includes('lite') &&
        /^gemini-(3(\.\d+)?-flash|3-flash-preview|2\.5-flash)/.test(targetModel);

      const thinkingConfig = isGemma4
        ? { thinkingLevel: 'MINIMAL' }
        : disableThinking
        ? { thinkingBudget: 0 }
        : undefined;

      const payload = {
        system_instruction: {
          parts: [{ text: req.systemPrompt }],
        },
        contents: [
          {
            parts: [{ text: req.userPrompt }, ...imageParts],
          },
        ],
        generationConfig: {
          temperature: req.jsonMode ? 0.15 : 0.2,
          maxOutputTokens: isGemma4
            ? Math.max(req.maxOutputTokens ?? 250, 380)
            : (req.maxOutputTokens ?? 250),
          ...(req.jsonMode ? { responseMimeType: 'application/json' } : {}),
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      };

      for (let subTry = 1; subTry <= maxModelTries; subTry++) {
        totalAttemptsExecuted++;
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), perAttemptTimeoutMs);

          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': this.apiKey,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!res.ok) {
            const errText = await res.text();
            this.markModelCooldown(targetModel, res.status, errText);
            const classified = this.classifyError(errText, res.status);
            lastErrorCode = classified.code;
            lastUserMessage = classified.userMessage;
            throw new Error(`[${targetModel}] HTTP ${res.status}: ${errText.substring(0, 200)}`);
          }

          const dataJson: any = await res.json();
          const parts: any[] = dataJson?.candidates?.[0]?.content?.parts || [];
          const textParts = parts.filter((p) => typeof p?.text === 'string' && !p?.thought);
          const generatedText =
            (textParts.length > 0 ? textParts[textParts.length - 1].text : parts[0]?.text) || '';

          if (!generatedText.trim()) {
            throw new Error(`[${targetModel}] Respuesta vacía del modelo`);
          }

          if (totalAttemptsExecuted > 1) {
            // CU20: advertencia por cambio a modelo de respaldo (no bloquea la respuesta)
            registrar({
              nivel: 'ADVERTENCIA',
              origen: 'SERVIDOR',
              mensaje: `Se usó el modelo de respaldo ${targetModel} tras ${totalAttemptsExecuted - 1} intento(s) fallido(s): ${lastError}`,
              modelo: targetModel,
              codigo: lastErrorCode,
            });
          }

          return {
            success: true,
            text: generatedText.trim(),
            modelUsed: targetModel,
            usedFallbackModel: idx > 0,
            attempts: totalAttemptsExecuted,
            latencyMs: Date.now() - requestStartedAt,
          };
        } catch (err: any) {
          lastError = err.message || 'Error de conexión con Gemini API';
          if (!lastError.startsWith('[')) {
            const classified = this.classifyError(err);
            lastErrorCode = classified.code;
            lastUserMessage = classified.userMessage;
          }
          // Cada intento fallido queda en terminal/archivo; a la BD va el resumen (respaldo o fallo total)
          logger.warn(`[GeminiService] Intento ${idx + 1}.${subTry}/${modelChain.length} falló en ${targetModel}: ${lastError}`, {
            modelo: targetModel,
            codigo: lastErrorCode,
            soloArchivo: true,
          });

          const canRetrySameModel =
            subTry < maxModelTries &&
            lastErrorCode !== 'TIMEOUT' &&
            lastErrorCode !== 'QUOTA_EXCEEDED';
          if (canRetrySameModel) {
            await new Promise((resolve) => setTimeout(resolve, 350));
            continue;
          }
          break;
        }
      }
    }

    // CU20: fallaron todos los modelos en la nube (la app pasa a IA local)
    logger.error(`Fallaron los ${totalAttemptsExecuted} intentos con los modelos de Gemini: ${lastError}`, {
      modelo: ultimoModelo,
      codigo: lastErrorCode,
    });

    return {
      success: false,
      attempts: totalAttemptsExecuted,
      error: lastError,
      errorCode: lastErrorCode,
      userFriendlyError: lastUserMessage,
    };
  }
}
