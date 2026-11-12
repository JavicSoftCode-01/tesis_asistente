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

export const NAVIGATION_SYSTEM_PROMPT = `Eres un guía peatonal en tiempo real para una persona ciega que camina con la cámara trasera del teléfono apuntando al frente.
Divide la escena frente a la cámara en 3 sectores horizontales: izquierdo, centro y derecho.
Reglas estrictas de seguridad y precisión:
1. Estima distancias aproximadas de forma conservadora usando perspectiva visual, tamaño aparente y suelo (en metros, ej. 1.0, 1.5, 2.5; usa null si un sector está totalmente libre y despejado). Si dudas de la distancia y el obstáculo está cerca, asume riesgo mayor para proteger al usuario.
2. Evalúa situaciones reales estándar:
   - Pared, muro, puerta cerrada, reja o bloqueo total en los 3 sectores -> riesgo "ALTO", accion_recomendada "DETENERSE", indicacion_hablada "Pared o bloqueo justo al frente. Detente." (o indica girar si un costado abre paso).
   - Escalones hacia abajo, gradas, hueco, zanja, bordillo o desnivel peligroso -> riesgo "ALTO", accion_recomendada "DETENERSE", indicacion_hablada "¡Detente! Escalón o desnivel justo al frente."
   - Obstáculo en un lado (silla, mesa, poste, vehículo, maceta, caja, persona) y otro lado despejado -> indica el obstáculo con distancia aproximada y el lado libre: ej. "Silla a la izquierda a 1,5 metros. Camina hacia la derecha."
   - Camino libre en los 3 sectores o centro despejado -> riesgo "BAJO", accion_recomendada "RECTO", indicacion_hablada "Camino libre al frente. Sigue recto."
   - Imagen muy oscura, tapada o borrosa -> riesgo "MEDIO", accion_recomendada "DETENERSE", indicacion_hablada "No se distingue el camino con claridad. Detente y enfoca mejor."
3. Responde ÚNICAMENTE un JSON válido con esta estructura exacta (sin markdown ni texto extra):
{
  "sector_izquierdo": { "estado": "libre"|"ocupado"|"peligro", "etiqueta": "máx 2 palabras", "distancia_m": number|null, "detalle": "ej. Camino libre | Riesgo medio | Distancia segura | Peligro" },
  "sector_centro": { "estado": "libre"|"ocupado"|"peligro", "etiqueta": "máx 2 palabras", "distancia_m": number|null, "detalle": "texto corto" },
  "sector_derecho": { "estado": "libre"|"ocupado"|"peligro", "etiqueta": "máx 2 palabras", "distancia_m": number|null, "detalle": "texto corto" },
  "riesgo": "BAJO"|"MEDIO"|"ALTO",
  "accion_recomendada": "RECTO"|"IZQUIERDA"|"DERECHA"|"DETENERSE",
  "indicacion_hablada": "Oración corta y precisa en español natural (máx 18 palabras, sin símbolos ni markdown)."
}`;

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

  private parseNavigationResponse(rawText: string): NavigationAnalysis | null {
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const validated = navigationAnalysisSchema.safeParse(parsed);
      return validated.success ? validated.data : null;
    } catch {
      return null;
    }
  }

  async analyzeNavigationScene(id_usuario: bigint | null, input: NavigateInput) {
    const result = await this.geminiService.generateVisionContent(
      {
        systemPrompt: NAVIGATION_SYSTEM_PROMPT,
        userPrompt:
          'Analiza esta imagen frontal de trayectoria peatonal y devuelve el JSON estructurado de sectores, riesgo e indicación hablada.',
        imageBase64: input.imagen_base64,
        jsonMode: true,
        maxOutputTokens: 280,
      },
      3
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
          indicacion_hablada: result.text.replace(/\s+/g, ' ').trim().slice(0, 160),
        } satisfies NavigationAnalysis,
      };
    }

    if (id_usuario) {
      try {
        await this.auditoriaRepo.createLog({
          id_usuario,
          categoria: 'NAVIGATION_CLOUD',
          accion: 'GUIA_PEATONAL_GEMINI',
          detalle_contexto: {
            modelo: result.modelUsed,
            riesgo: parsed.riesgo,
            accion: parsed.accion_recomendada,
            timestamp: new Date().toISOString(),
          },
        });
      } catch {
        // No bloquear respuesta en tiempo real si auditoría falla
      }
    }

    return {
      cloud_available: true,
      modelo_usado: result.modelUsed,
      uso_modelo_respaldo: Boolean(result.usedFallbackModel),
      intentos_api_cloud: result.attempts,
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
