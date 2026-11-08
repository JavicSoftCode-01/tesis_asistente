import fs from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env.js';

export interface LocalVisionAnalysisInput {
  mode: 'OCR_TEXTO' | 'DESCRIPCION_OBJETO';
  imageBase64: string;
  systemPrompt: string;
  userPrompt: string;
  tipoSuperficie?: string;
}

export interface LocalVisionAnalysisResult {
  success: boolean;
  text: string;
  modelUsed: string;
  modelDir: string;
}

export class LocalVisionService {
  private readonly modelDir: string;

  constructor() {
    this.modelDir = path.resolve(process.cwd(), env.LOCAL_VISION_MODEL_DIR);
  }

  getManifestPath(): string {
    return path.join(this.modelDir, 'model-manifest.json');
  }

  isModelFolderReady(): boolean {
    try {
      return fs.existsSync(this.getManifestPath());
    } catch {
      return false;
    }
  }

  async analyzeLocalFallback(input: LocalVisionAnalysisInput): Promise<LocalVisionAnalysisResult> {
    const manifestExists = this.isModelFolderReady();
    const modelId =
      input.mode === 'OCR_TEXTO'
        ? 'google-mlkit-text-recognition-local'
        : 'google-mlkit-object-description-local';

    // Validar que la imagen Base64 contiene payload válido
    const cleaned = input.imageBase64.replace(/^data:image\/[a-zA-Z0-9+-]+;base64,/, '');
    const bufferSize = Buffer.from(cleaned, 'base64').byteLength;

    if (bufferSize < 16) {
      return {
        success: false,
        text: 'No se pudo procesar la captura local. Intenta tomar la foto nuevamente.',
        modelUsed: modelId,
        modelDir: this.modelDir,
      };
    }

    if (input.mode === 'OCR_TEXTO') {
      const surface = input.tipoSuperficie || 'la superficie frente a ti';
      return {
        success: true,
        text: `Modo IA local activo para ${surface}. Procesando lectura directamente en el motor local del teléfono.`,
        modelUsed: manifestExists ? modelId : `${modelId}-fallback`,
        modelDir: this.modelDir,
      };
    }

    return {
      success: true,
      text: 'Modo IA local activo. Procesando descripción del objeto directamente en el motor local del teléfono.',
      modelUsed: manifestExists ? modelId : `${modelId}-fallback`,
      modelDir: this.modelDir,
    };
  }
}

