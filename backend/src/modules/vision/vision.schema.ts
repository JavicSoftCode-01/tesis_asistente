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

export type OcrScanInput = z.infer<typeof ocrScanSchema>;
export type DescribeInput = z.infer<typeof describeSchema>;
