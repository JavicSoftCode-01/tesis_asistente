import { z } from 'zod';

export function validatePasswordDiagnostics(password: string) {
  const diagnostics: string[] = [];

  if (password.length < 8) {
    diagnostics.push('La contraseña debe tener al menos 8 caracteres');
  }
  if (!/[A-Z]/.test(password)) {
    diagnostics.push('La contraseña debe contener al menos una letra mayúscula');
  }
  if (!/[a-z]/.test(password)) {
    diagnostics.push('La contraseña debe contener al menos una letra minúscula');
  }
  if (!/[0-9]/.test(password)) {
    diagnostics.push('La contraseña debe contener al menos un número');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password)) {
    diagnostics.push('La contraseña debe contener al menos un carácter especial');
  }

  return {
    isValid: diagnostics.length === 0,
    diagnostics,
  };
}

export const registerSchema = z.object({
  nombres: z.string().min(2, 'Los nombres deben tener al menos 2 caracteres').max(100),
  apellidos: z.string().min(2, 'Los apellidos deben tener al menos 2 caracteres').max(100),
  telefono: z.string().max(20).optional(),
  correo: z.string().email('Formato de correo inválido').max(150),
  fecha_nacimiento: z.coerce.date().optional(),
  edad: z.number().int().min(1).max(120).optional(),
  password: z.string().superRefine((val, ctx) => {
    const diag = validatePasswordDiagnostics(val);
    if (!diag.isValid) {
      for (const msg of diag.diagnostics) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: msg,
        });
      }
    }
  }),
});

export const loginSchema = z
  .object({
    correo: z.string().email('Formato de correo inválido').optional(),
    password: z.string().optional(),
    google_sub: z.string().min(1).optional(),
    nombres: z.string().optional(),
    apellidos: z.string().optional(),
  })
  .refine(
    (data) => (Boolean(data.correo && data.password)) || Boolean(data.google_sub),
    {
      message: 'Debe proporcionar correo y contraseña, o google_sub para autenticación OAuth',
      path: ['correo'],
    }
  );

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
