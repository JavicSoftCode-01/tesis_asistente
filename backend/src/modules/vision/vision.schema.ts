import { z } from 'zod';

export const ocrScanSchema = z.object({
  imagen_base64: z.string().min(10, 'La imagen base64 es requerida'),
  tipo_superficie: z.string().max(50).optional(),
  id_sesion: z.union([z.string().regex(/^\d+$/), z.number(), z.bigint()]).optional(),
  force_local: z.boolean().optional(),
});

export const describeSchema = z.object({
  imagen_base64: z.string().min(10, 'La imagen base64 es requerida'),
  id_sesion: z.union([z.string().regex(/^\d+$/), z.number(), z.bigint()]).optional(),
  force_local: z.boolean().optional(),
});

export const navigateSchema = z.object({
  imagen_base64: z.string().min(10, 'La imagen base64 es requerida'),
  imagenes_base64: z.array(z.string().min(10)).min(1).max(2).optional(),
  id_sesion: z.union([z.string().regex(/^\d+$/), z.number(), z.bigint()]).optional(),
});

export const navigationSectorSchema = z.object({
  estado: z.enum(['libre', 'ocupado', 'peligro']),
  etiqueta: z.string().min(1).max(40),
  distancia_m: z.number().min(0.2).max(30).nullable().optional(),
  detalle: z.string().min(1).max(50),
});

export const navigationAnalysisSchema = z.object({
  sector_izquierdo: navigationSectorSchema,
  sector_centro: navigationSectorSchema,
  sector_derecho: navigationSectorSchema,
  riesgo: z.enum(['BAJO', 'MEDIO', 'ALTO']),
  accion_recomendada: z.enum(['RECTO', 'IZQUIERDA', 'DERECHA', 'DETENERSE']),
  indicacion_hablada: z.string().min(3).max(200),
  indicaciones_secuenciales: z.array(z.string().min(3).max(160)).min(1).max(2).optional(),
});

export type OcrScanInput = z.infer<typeof ocrScanSchema>;
export type DescribeInput = z.infer<typeof describeSchema>;
export type NavigateInput = z.infer<typeof navigateSchema>;
export type NavigationAnalysis = z.infer<typeof navigationAnalysisSchema>;
