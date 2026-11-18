import { z } from 'zod';

export const dispatchSosSchema = z.object({
  latitud: z.number().min(-90).max(90),
  longitud: z.number().min(-180).max(180),
  precision_gps_m: z.number().min(0).max(10000).default(5.0),
  motivo: z.enum(['CAIDA_GIROSCOPIO', 'SOS_BOTON_VOLUMEN', 'SOS_VOZ', 'SOS_UI']),
  pico_aceleracion_g: z.number().optional(),
  pico_giroscopio_rad_s: z.number().optional(),
  id_sesion: z.union([z.string().regex(/^\d+$/), z.number(), z.bigint()]).optional(),
  correo_usuario: z.string().email().max(150).optional(),
  nombre_usuario: z.string().max(150).optional(),
  contactos_respaldo: z
    .array(
      z.object({
        nombre: z.string().min(1).max(120),
        correo: z.string().email().max(150),
        telefono: z.string().max(30).optional().default(''),
        relacion: z.string().max(60).optional().default('Familiar'),
        es_principal: z.boolean().optional().default(false),
      })
    )
    .max(10)
    .optional(),
});

export const cancelSosSchema = z.object({
  id_alerta: z.union([z.string().regex(/^\d+$/), z.number(), z.bigint()]),
  motivo_cancelacion: z.string().max(50).optional().default('USUARIO'),
});

export type DispatchSosInput = z.infer<typeof dispatchSosSchema>;
export type CancelSosInput = z.infer<typeof cancelSosSchema>;
