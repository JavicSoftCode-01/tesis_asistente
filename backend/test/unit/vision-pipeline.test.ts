import { describe, expect, it, vi } from 'vitest';
import { navigateSchema } from '../../src/modules/vision/vision.schema.js';
import { VisionService } from '../../src/modules/vision/vision.service.js';
import { GeminiService } from '../../src/modules/vision/gemini.service.js';

describe('Vision Pipeline & Model Routing', () => {
  it('navigateSchema acepta 1 o 2 frames y rechaza más de 2', () => {
    const validTwo = navigateSchema.safeParse({
      imagen_base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      imagenes_base64: [
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      ],
    });
    expect(validTwo.success).toBe(true);

    const invalidThree = navigateSchema.safeParse({
      imagen_base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      imagenes_base64: [
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      ],
    });
    expect(invalidThree.success).toBe(false);
  });

  it('VisionService.analyzeNavigationScene envía 2 frames y extrae JSON incluso con preámbulo de Gemma 4', async () => {
    const mockGemini = {
      generateVisionContent: vi.fn().mockResolvedValue({
        success: true,
        modelUsed: 'gemma-4-26b-a4b-it',
        usedFallbackModel: true,
        attempts: 3,
        latencyMs: 1420,
        text: `Analizando trayectoria...
{
  "sector_izquierdo": { "estado": "ocupado", "etiqueta": "Mueble", "distancia_m": 1.8, "detalle": "Mueble lateral" },
  "sector_centro": { "estado": "libre", "etiqueta": "Libre", "distancia_m": null, "detalle": "Paso despejado" },
  "sector_derecho": { "estado": "ocupado", "etiqueta": "Silla", "distancia_m": 1.6, "detalle": "Silla lateral" },
  "riesgo": "MEDIO",
  "accion_recomendada": "RECTO",
  "indicacion_hablada": "Sigue al centro, cuidado con los muebles a los costados.",
  "indicaciones_secuenciales": [
    "Sigue al centro, cuidado con los muebles a los costados.",
    "Avanza despacio por la línea central evitando los lados."
  ]
}`,
      }),
    } as unknown as GeminiService;

    const mockAuditRepo = {
      createLog: vi.fn().mockResolvedValue(undefined),
    } as any;

    const service = new VisionService(mockGemini, mockAuditRepo);
    const res = await service.analyzeNavigationScene(null, {
      imagen_base64: 'data:image/jpeg;base64,/9j/frame2_base64',
      imagenes_base64: [
        'data:image/jpeg;base64,/9j/frame1_base64',
        'data:image/jpeg;base64,/9j/frame2_base64',
      ],
    });

    expect(mockGemini.generateVisionContent).toHaveBeenCalledWith(
      expect.objectContaining({
        imagesBase64: [
          'data:image/jpeg;base64,/9j/frame1_base64',
          'data:image/jpeg;base64,/9j/frame2_base64',
        ],
        jsonMode: true,
      }),
      4
    );

    expect(res.cloud_available).toBe(true);
    expect(res.modelo_usado).toBe('gemma-4-26b-a4b-it');
    expect(res.latencia_ms).toBe(1420);
    expect(res.navigate?.indicaciones_secuenciales).toHaveLength(2);
  });

  it('VisionService completa indicaciones_secuenciales a 2 frases si el modelo solo devuelve indicacion_hablada', async () => {
    const mockGemini = {
      generateVisionContent: vi.fn().mockResolvedValue({
        success: true,
        modelUsed: 'gemini-3.1-flash-lite',
        usedFallbackModel: false,
        attempts: 1,
        latencyMs: 950,
        text: JSON.stringify({
          sector_izquierdo: { estado: 'peligro', etiqueta: 'Pared', distancia_m: 0.7, detalle: 'Muy cerca' },
          sector_centro: { estado: 'peligro', etiqueta: 'Escalón', distancia_m: 0.8, detalle: 'Desnivel' },
          sector_derecho: { estado: 'ocupado', etiqueta: 'Poste', distancia_m: 1.2, detalle: 'Obstáculo' },
          riesgo: 'ALTO',
          accion_recomendada: 'DETENERSE',
          indicacion_hablada: 'Escalón al frente. Detente.',
        }),
      }),
    } as unknown as GeminiService;

    const service = new VisionService(mockGemini, { createLog: vi.fn() } as any);
    const res = await service.analyzeNavigationScene(null, {
      imagen_base64: 'data:image/jpeg;base64,/9j/frame1_base64',
    });

    expect(res.navigate?.indicaciones_secuenciales).toEqual([
      'Escalón al frente. Detente.',
      'Permanece detenido y verifica el frente antes de moverte.',
    ]);
  });
});
