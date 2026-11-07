import { AuditoriaRepository } from '../../repositories/auditoria.repository.js';
import { GeminiService } from './gemini.service.js';
import { DescribeInput, OcrScanInput } from './vision.schema.js';

export const OCR_SYSTEM_PROMPT =
  'Eres el módulo de visión OCR de un asistente para personas con discapacidad visual. Tu función es transcribir y estructurar todo el texto visible en la imagen. Identifica qué tipo de superficie, envase o letrero es (ej. envase de leche, medicamento, cartel de calle, documento). Sé directo, claro y conciso.';

export const DESCRIBE_SYSTEM_PROMPT =
  'Eres el módulo de asistencia visual para personas con discapacidad visual. Describe de forma concisa y prioritaria: 1) qué objeto principal ves, 2) material y color, 3) atributos relevantes y advertencias de seguridad para la persona no vidente. Sé directo y útil.';

export class VisionService {
  constructor(
    private readonly geminiService: GeminiService = new GeminiService(),
    private readonly auditoriaRepo: AuditoriaRepository = new AuditoriaRepository()
  ) {}

  async scanOcr(id_usuario: bigint | null, input: OcrScanInput) {
    const userPrompt = input.tipo_superficie
      ? `Transcribe el texto visible. Superficie reportada: ${input.tipo_superficie}.`
      : 'Transcribe todo el texto visible e indica la superficie.';

    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: OCR_SYSTEM_PROMPT,
        userPrompt,
        imageBase64: input.imagen_base64,
      },
      3
    );

    return this.handleVisionResult({
      id_usuario,
      id_sesion: input.id_sesion,
      modo_escaneo: 'OCR_TEXTO',
      tipo_superficie: input.tipo_superficie,
      result,
    });
  }

  async describeScene(id_usuario: bigint | null, input: DescribeInput) {
    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: DESCRIBE_SYSTEM_PROMPT,
        userPrompt: 'Describe los objetos principales, materiales y posibles riesgos para una persona no vidente.',
        imageBase64: input.imagen_base64,
      },
      3
    );

    return this.handleVisionResult({
      id_usuario,
      id_sesion: input.id_sesion,
      modo_escaneo: 'DESCRIPCION_OBJETO',
      tipo_superficie: undefined,
      result,
    });
  }

  private async handleVisionResult(params: {
    id_usuario: bigint | null;
    id_sesion?: string | number | bigint;
    modo_escaneo: string;
    tipo_superficie?: string;
    result: { success: boolean; text?: string; attempts: number; error?: string };
  }) {
    const { id_usuario, id_sesion, modo_escaneo, tipo_superficie, result } = params;

    // Obtener versión modelo Gemini para registro
    const versionModelo = await this.auditoriaRepo.findActiveVersionModelo('Gemini');

    if (!result.success) {
      // Registrar fallo en LogAuditoria
      await this.auditoriaRepo.createLog({
        id_usuario,
        categoria: 'VISION_CLOUD',
        accion: 'FALLO_GEMINI_FALLBACK',
        detalle_contexto: {
          error: result.error,
          intentos_realizados: result.attempts,
          modo_escaneo,
          timestamp: new Date().toISOString(),
        },
      });

      // Si existe id_sesion, registrar el escaneo con fallback local requerido
      if (id_sesion && versionModelo) {
        try {
          await this.auditoriaRepo.createEscaneoVisual({
            id_sesion: BigInt(id_sesion),
            id_version_modelo: versionModelo.id_version_modelo,
            modo_escaneo,
            tipo_superficie_origen: tipo_superficie || null,
            texto_o_descripcion: 'FALLO_API_CLOUD_REINTENTOS_AGOTADOS',
            intentos_api_cloud: result.attempts,
            uso_fallback_local: true,
          });
        } catch {
          // Ignorar error de persistencia de sesión si no existe la clave foránea
        }
      }

      return {
        fallback_local_required: true,
        mensaje:
          'Servicio en la nube no disponible tras 3 intentos. Fallback local requerido en dispositivo móvil.',
        texto_o_descripcion: null,
        intentos_api_cloud: result.attempts,
        error_cloud: result.error,
      };
    }

    // Éxito con Gemini API
    if (id_sesion && versionModelo) {
      try {
        await this.auditoriaRepo.createEscaneoVisual({
          id_sesion: BigInt(id_sesion),
          id_version_modelo: versionModelo.id_version_modelo,
          modo_escaneo,
          tipo_superficie_origen: tipo_superficie || null,
          texto_o_descripcion: result.text || '',
          intentos_api_cloud: result.attempts,
          uso_fallback_local: false,
        });
      } catch {
        // En caso de que id_sesion no esté en base de datos de test
      }
    }

    return {
      fallback_local_required: false,
      tipo_superficie_origen: tipo_superficie || null,
      texto_o_descripcion: result.text,
      intentos_api_cloud: result.attempts,
    };
  }
}
