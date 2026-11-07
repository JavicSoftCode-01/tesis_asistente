import { env } from '../../config/env.js';

export interface GeminiVisionRequest {
  systemPrompt: string;
  userPrompt: string;
  imageBase64: string;
}

export interface GeminiVisionResult {
  success: boolean;
  text?: string;
  attempts: number;
  error?: string;
}

export class GeminiService {
  private readonly apiKey: string;
  private readonly model: string;

  constructor() {
    this.apiKey = env.GEMINI_API_KEY;
    this.model = env.GEMINI_MODEL || 'gemini-2.0-flash';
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

  async generateVisionContent(
    req: GeminiVisionRequest,
    maxAttempts: number = 3
  ): Promise<GeminiVisionResult> {
    if (!this.apiKey) {
      return {
        success: false,
        attempts: maxAttempts,
        error: 'GEMINI_API_KEY no configurada en el entorno',
      };
    }

    const { mimeType, data } = this.cleanBase64(req.imageBase64);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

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
        maxOutputTokens: 1024,
      },
    };

    let lastError = '';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout per attempt

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText.substring(0, 200)}`);
        }

        const dataJson: any = await res.json();
        const generatedText =
          dataJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';

        return {
          success: true,
          text: generatedText.trim(),
          attempts: attempt,
        };
      } catch (err: any) {
        lastError = err.message || 'Error de conexión con Gemini API';
        // Breve espera antes del siguiente reintento si no es el último
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 100 * attempt));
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
