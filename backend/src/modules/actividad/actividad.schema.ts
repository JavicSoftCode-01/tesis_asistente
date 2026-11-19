import { z } from 'zod';

export const TIPOS_SECCION = ['DETECCION', 'ESCANER', 'PRACTICA_VOZ', 'HISTORIAL'] as const;

const entero = (max: number) => z.coerce.number().int().min(0).max(max);

export const inicioSesionSchema = z.object({
  dispositivo: z.string().trim().min(1).max(50).default('Navegador · PC'),
});

export const finSesionSchema = z.object({
  id_sesion_app: z.union([z.string().regex(/^\d+$/), z.number().int()]).optional(),
});

export const eventoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.enum(TIPOS_SECCION),
    /** Momento en que se abrió la sección (ISO). Por defecto, ahora. */
    inicio: z.string().datetime({ offset: true }).optional(),
    duracion_s: entero(24 * 3600).optional(),
    documentos: entero(10_000).optional(),
    comandos: entero(10_000).optional(),
    sesiones: entero(10_000).optional(),
  }),
  z.object({
    tipo: z.literal('SOS'),
    gps_compartido: z.boolean().default(false),
    contactos_notificados: entero(100).default(0),
  }),
]);

export type EventoInput = z.infer<typeof eventoSchema>;
