import { z } from 'zod';

export const createContactSchema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
  parentesco: z.string().min(2, 'El parentesco debe tener al menos 2 caracteres').max(50),
  telefono: z
    .string()
    .min(7, 'El teléfono debe tener al menos 7 dígitos')
    .max(20)
    .regex(/^[+0-9\s\-()]+$/, 'Formato de teléfono no válido'),
  correo: z.string().email('Formato de correo no válido').max(150).optional().nullable(),
});

export const updateContactSchema = createContactSchema.partial();

export const contactParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'El ID debe ser un número entero'),
});

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
