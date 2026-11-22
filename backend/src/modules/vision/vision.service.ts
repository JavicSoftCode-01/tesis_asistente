import { AuditoriaRepository } from '../../repositories/auditoria.repository.js';
import { GeminiService } from './gemini.service.js';
import { LocalVisionService } from './local-vision.service.js';
import {
  DescribeInput,
  NavigateInput,
  NavigationAnalysis,
  navigationAnalysisSchema,
  OcrScanInput,
} from './vision.schema.js';

export const OCR_SYSTEM_PROMPT =
  'Asistente visual para personas ciegas. Analiza la imagen en máximo 40 palabras: indica primero de dónde proviene el texto (ej. "El texto proviene de una hoja y dice:", "El texto proviene de una botella de agua y dice:") y enseguida lee textualmente lo que dice en voz natural sin símbolos raros ni markdown. Si no hay texto visible, responde exactamente: "No se detectó ningún texto frente a la cámara."';

export const DESCRIBE_SYSTEM_PROMPT =
  'Asistente visual para personas ciegas. Describe en máximo 35 palabras el objeto principal frente a la cámara: qué es, marca si se ve, de qué material o envase está hecho (ej. vidrio retornable, plástico, lata, papel) y su color o detalle clave. Sé directo, en español natural sin markdown ni introducciones.';

export const NAVIGATION_SYSTEM_PROMPT = `Guía peatonal para persona ciega. Divide la vista frontal en 3 sectores: izquierdo, centro, derecho.
Reglas de seguridad:
- NO indiques metros ni distancias numéricas (no hay LiDAR); usa proximidad cualitativa ("cerca", "al paso", "al fondo", "libre").
- Pared/bloqueo total o escalón/hueco/desnivel al frente -> riesgo "ALTO", accion_recomendada "DETENERSE".
- Obstáculo lateral con otro lado libre -> indica lado ocupado y lado libre.
- Camino despejado -> riesgo "BAJO", accion_recomendada "RECTO".
- Imagen oscura/tapada/borrosa -> riesgo "MEDIO", accion_recomendada "DETENERSE".
Responde SOLO JSON compacto en una línea (sin markdown ni saltos):
{"sector_izquierdo":{"estado":"libre"|"ocupado"|"peligro","etiqueta":"máx 2 palabras","detalle":"cerca/al fondo/libre"},"sector_centro":{"estado":"libre"|"ocupado"|"peligro","etiqueta":"máx 2 palabras","detalle":"cerca/al fondo/libre"},"sector_derecho":{"estado":"libre"|"ocupado"|"peligro","etiqueta":"máx 2 palabras","detalle":"cerca/al fondo/libre"},"riesgo":"BAJO"|"MEDIO"|"ALTO","accion_recomendada":"RECTO"|"IZQUIERDA"|"DERECHA"|"DETENERSE","indicacion_hablada":"Oración breve sin metros (máx 14 palabras).","indicaciones_secuenciales":["Oración 1: directriz inmediata clara (6-11 palabras).","Oración 2: parafraseo fluido de continuidad o precaución (6-12 palabras)."]}`;

export class VisionService {
  constructor(
    private readonly geminiService: GeminiService = new GeminiService(),
    private readonly auditoriaRepo: AuditoriaRepository = new AuditoriaRepository(),
    private readonly localVisionService: LocalVisionService = new LocalVisionService()
  ) {}

  async checkModelsAvailability() {
    const cloud = await this.geminiService.checkCloudReachable();
    const localReady = this.localVisionService.isModelFolderReady();
    return {
      cloudAvailable: cloud.reachable,
      localAvailable: localReady,
      primaryCloudModel: cloud.primaryModel,
      fallbackModelsCount: cloud.fallbackModelsCount,
      recommendedMode: cloud.reachable ? 'CLOUD_API' : 'LOCAL_ON_DEVICE',
    };
  }

  async scanOcr(id_usuario: bigint | null, input: OcrScanInput) {
    const userPrompt = input.tipo_superficie
      ? `Indica de qué superficie (${input.tipo_superficie}) proviene el texto y léelo.`
      : 'Indica de qué objeto o superficie proviene el texto y léelo.';

    if (input.force_local) {
      const localRes = await this.localVisionService.analyzeLocalFallback({
        mode: 'OCR_TEXTO',
        imageBase64: input.imagen_base64,
        systemPrompt: OCR_SYSTEM_PROMPT,
        userPrompt,
        tipoSuperficie: input.tipo_superficie,
      });
      return {
        fallback_local_required: false,
        uso_modelo_local: true,
        modelo_usado: localRes.modelUsed,
        tipo_superficie_origen: input.tipo_superficie || null,
        texto_o_descripcion: localRes.text,
        intentos_api_cloud: 0,
      };
    }

    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: OCR_SYSTEM_PROMPT,
        userPrompt,
        imageBase64: input.imagen_base64,
      },
      4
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
    const userPrompt = 'Describe el objeto principal frente a la cámara, su material, marca y color.';

    if (input.force_local) {
      const localRes = await this.localVisionService.analyzeLocalFallback({
        mode: 'DESCRIPCION_OBJETO',
        imageBase64: input.imagen_base64,
        systemPrompt: DESCRIBE_SYSTEM_PROMPT,
        userPrompt,
      });
      return {
        fallback_local_required: false,
        uso_modelo_local: true,
        modelo_usado: localRes.modelUsed,
        tipo_superficie_origen: null,
        texto_o_descripcion: localRes.text,
        intentos_api_cloud: 0,
      };
    }

    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: DESCRIBE_SYSTEM_PROMPT,
        userPrompt,
        imageBase64: input.imagen_base64,
      },
      4
    );

    return this.handleVisionResult({
      id_usuario,
      id_sesion: input.id_sesion,
      modo_escaneo: 'DESCRIPCION_OBJETO',
      tipo_superficie: undefined,
      result,
    });
  }

  private buildSequentialGuidance(nav: NavigationAnalysis): [string, string] {
    const existing = (nav.indicaciones_secuenciales || [])
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);
    const primary = existing[0] || nav.indicacion_hablada;
    if (existing.length >= 2) {
      return [primary, existing[1]];
    }

    const followUpByAction: Record<NavigationAnalysis['accion_recomendada'], string> = {
      DETENERSE: 'Permanece detenido y verifica el frente antes de moverte.',
      IZQUIERDA: 'Mantén precaución al desplazarte ligeramente hacia la izquierda.',
      DERECHA: 'Mantén precaución al desplazarte ligeramente hacia la derecha.',
      RECTO:
        nav.riesgo === 'BAJO'
          ? 'Mantén la línea central, el frente continúa despejado.'
          : 'Avanza despacio por el centro vigilando los costados.',
    };

    return [primary, followUpByAction[nav.accion_recomendada]];
  }

  private parseNavigationResponse(rawText: string): NavigationAnalysis | null {
    try {
      let cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.slice(firstBrace, lastBrace + 1);
      }

      const parsed = JSON.parse(cleaned);
      const validated = navigationAnalysisSchema.safeParse(parsed);
      if (!validated.success) return null;

      return {
        ...validated.data,
        indicaciones_secuenciales: this.buildSequentialGuidance(validated.data),
      };
    } catch {
      return null;
    }
  }

  async analyzeNavigationScene(id_usuario: bigint | null, input: NavigateInput) {
    const frames =
      input.imagenes_base64 && input.imagenes_base64.length > 0
        ? input.imagenes_base64
        : [input.imagen_base64];

    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: NAVIGATION_SYSTEM_PROMPT,
        userPrompt:
          frames.length > 1
            ? 'Analiza estos 2 frames consecutivos de trayectoria peatonal y devuelve el JSON con sectores, riesgo e indicaciones_secuenciales.'
            : 'Analiza esta imagen frontal de trayectoria peatonal y devuelve el JSON con sectores, riesgo e indicaciones_secuenciales.',
        imagesBase64: frames,
        jsonMode: true,
        maxOutputTokens: 550,
      },
      4
    );

    if (!result.success || !result.text) {
      return {
        cloud_available: false,
        codigo_error_cloud: result.errorCode || 'API_ERROR',
        mensaje_usuario:
          result.userFriendlyError ||
          'No se pudo obtener guía de trayectoria desde Gemini API en este momento.',
        intentos_api_cloud: result.attempts,
        navigate: null,
      };
    }

    const parsed = this.parseNavigationResponse(result.text);
    if (!parsed) {
      const extracted = result.text.match(/"indicacion_hablada"\s*:\s*"([^"]+)"/)?.[1]?.trim();
      const rawClean = result.text.replace(/\s+/g, ' ').trim();
      const looksLikeJson = rawClean.startsWith('{') || rawClean.includes('"sector_');
      const safeMessage =
        extracted ||
        (!looksLikeJson && rawClean.length >= 6
          ? rawClean.slice(0, 160)
          : 'Precaución al frente, avanza despacio y revisa tu entorno.');

      return {
        cloud_available: true,
        modelo_usado: result.modelUsed,
        uso_modelo_respaldo: Boolean(result.usedFallbackModel),
        intentos_api_cloud: result.attempts,
        navigate: {
          sector_izquierdo: {
            estado: 'ocupado',
            etiqueta: 'Precaución',
            distancia_m: null,
            detalle: 'Revisa entorno',
          },
          sector_centro: {
            estado: 'ocupado',
            etiqueta: 'Frente',
            distancia_m: null,
            detalle: 'Avanza despacio',
          },
          sector_derecho: {
            estado: 'ocupado',
            etiqueta: 'Precaución',
            distancia_m: null,
            detalle: 'Revisa entorno',
          },
          riesgo: 'MEDIO',
          accion_recomendada: 'DETENERSE',
          indicacion_hablada: safeMessage,
        } satisfies NavigationAnalysis,
      };
    }

    if (id_usuario) {
      void this.auditoriaRepo
        .createLog({
          id_usuario,
          categoria: 'NAVIGATION_CLOUD',
          accion: 'GUIA_PEATONAL_GEMINI',
          detalle_contexto: {
            modelo: result.modelUsed,
            riesgo: parsed.riesgo,
            accion: parsed.accion_recomendada,
            timestamp: new Date().toISOString(),
          },
        })
        .catch(() => {});
    }

    return {
      cloud_available: true,
      modelo_usado: result.modelUsed,
      uso_modelo_respaldo: Boolean(result.usedFallbackModel),
      intentos_api_cloud: result.attempts,
      latencia_ms: result.latencyMs ?? null,
      navigate: parsed,
    };
  }

  private async handleVisionResult(params: {
    id_usuario: bigint | null;
    id_sesion?: string | number | bigint;
    modo_escaneo: string;
    tipo_superficie?: string;
    result: {
      success: boolean;
      text?: string;
      modelUsed?: string;
      usedFallbackModel?: boolean;
      attempts: number;
      error?: string;
      errorCode?: string;
      userFriendlyError?: string;
    };
  }) {
    const { id_usuario, id_sesion, modo_escaneo, tipo_superficie, result } = params;

    let versionModelo: any = null;
    try {
      versionModelo = await this.auditoriaRepo.findActiveVersionModelo('Gemini');
    } catch {
      // Continuar sin bloquear la respuesta de visión si la BD de auditoría no está disponible
    }

    if (!result.success) {
      // Registrar fallo en LogAuditoria
      try {
        await this.auditoriaRepo.createLog({
          id_usuario,
          categoria: 'VISION_CLOUD',
          accion: 'FALLO_GEMINI_FALLBACK',
          detalle_contexto: {
            error: result.error,
            codigo_error: result.errorCode,
            intentos_realizados: result.attempts,
            modo_escaneo,
            timestamp: new Date().toISOString(),
          },
        });
      } catch {
        // Ignorar si la BD de auditoría no responde
      }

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
        mensaje_usuario:
          result.userFriendlyError ||
          'No se pudo procesar la imagen tras probar todos los modelos de respaldo.',
        codigo_error_cloud: result.errorCode || 'API_ERROR',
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
      modelo_usado: result.modelUsed,
      uso_modelo_respaldo: Boolean(result.usedFallbackModel),
      intentos_api_cloud: result.attempts,
    };
  }
}
