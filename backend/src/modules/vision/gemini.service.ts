import { env } from '../../config/env.js';

export interface GeminiVisionRequest {
  systemPrompt: string;
  userPrompt: string;
  imageBase64: string;
}

export interface GeminiVisionResult {
  success: boolean;
  text?: string;
  modelUsed?: string;
  attempts: number;
  error?: string;
}

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
];

export class GeminiService {
  private readonly apiKey: string;
  private readonly primaryModel: string;

  constructor() {
    this.apiKey = env.GEMINI_API_KEY;
    this.primaryModel = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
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
    const unique = [
      this.primaryModel,
      ...FALLBACK_MODELS.filter((m) => m !== this.primaryModel),
    ];
    return unique;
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
      };
    }

    const { mimeType, data } = this.cleanBase64(req.imageBase64);
    const modelChain = this.getModelChain();

    const payload = {
      system_instruction: {
        parts: [{ text: req.systemPrompt }],
      },
      contents: [
        {
          parts: [
            { text: req.userPrompt },
            {
              inline_data: {
                mime_type: mimeType,
                data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 250,
      },
    };

    let lastError = '';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const targetModel = modelChain[(attempt - 1) % modelChain.length];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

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
          throw new Error(`[${targetModel}] HTTP ${res.status}: ${errText.substring(0, 200)}`);
        }

        const dataJson: any = await res.json();
        const parts: any[] = dataJson?.candidates?.[0]?.content?.parts || [];
        // Tomar la parte de texto final (ignorando partes intermedias de pensamiento si existen)
        const textParts = parts.filter((p) => typeof p?.text === 'string' && !p?.thought);
        const generatedText =
          (textParts.length > 0 ? textParts[textParts.length - 1].text : parts[0]?.text) || '';

        if (!generatedText.trim()) {
          throw new Error(`[${targetModel}] Respuesta vacía del modelo`);
        }

        return {
          success: true,
          text: generatedText.trim(),
          modelUsed: targetModel,
          attempts: attempt,
        };
      } catch (err: any) {
        lastError = err.message || 'Error de conexión con Gemini API';
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
        }
      }
    }

    return {
      success: false,
      attempts: maxAttempts,
      error: lastError,
    };
  }
}
