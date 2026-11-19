import { z } from 'zod';

export const TIPOS_AUDITORIA = {
  sesion_inicio: 'SESION_INICIO',
  sesion_fin: 'SESION_CIERRE',
  deteccion: 'DETECCION',
  escaner: 'ESCANER',
  practica_voz: 'PRACTICA_VOZ',
  historial: 'HISTORIAL',
  sos: 'SOS',
} as const;

export type TipoAuditoriaParam = keyof typeof TIPOS_AUDITORIA;

const id = z.string().regex(/^\d+$/, 'Identificador inválido');
const fecha = z.string().datetime({ offset: true }).optional();

/** Lista separada por comas → arreglo validado */
const lista = <T extends string>(valores: readonly [T, ...T[]]) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []))
    .pipe(z.array(z.enum(valores)));

export const paginacionSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});

export const auditoriaQuerySchema = paginacionSchema.extend({
  usuarioId: id.optional(),
  desde: fecha,
  hasta: fecha,
  tipos: lista(Object.keys(TIPOS_AUDITORIA) as [TipoAuditoriaParam, ...TipoAuditoriaParam[]]),
});

export const resumenUsuarioQuerySchema = z.object({
  mes: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Formato de mes YYYY-MM')
    .optional(),
});

export const comentariosQuerySchema = paginacionSchema.extend({
  estado: z.enum(['nuevo', 'revisado', 'todos']).default('todos'),
});

export const erroresQuerySchema = paginacionSchema.extend({
  nivel: lista(['ERROR', 'ADVERTENCIA', 'INFO'] as const),
  origen: lista(['APP', 'SERVIDOR'] as const),
  usuarioId: id.optional(),
  desde: fecha,
  hasta: fecha,
});

export const contadoresErroresQuerySchema = z.object({
  origen: lista(['APP', 'SERVIDOR'] as const),
  usuarioId: id.optional(),
  desde: fecha,
  hasta: fecha,
});

export const idParamSchema = z.object({ id });

export type AuditoriaQuery = z.infer<typeof auditoriaQuerySchema>;
export type ComentariosQuery = z.infer<typeof comentariosQuerySchema>;
export type ErroresQuery = z.infer<typeof erroresQuerySchema>;
export type ContadoresErroresQuery = z.infer<typeof contadoresErroresQuerySchema>;
