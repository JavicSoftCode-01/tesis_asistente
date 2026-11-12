import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().url().default('postgresql://postgres:postgres@localhost:5432/tesis_asistente?schema=public'),
  JWT_SECRET: z.string().min(16).default('development-secret-key-min-16-characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('*'),
  SMTP_HOST: z.string().default('smtp.ethereal.email'),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('alerta-sos@asistente-vision.local'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.1-flash-lite'),
  GEMINI_FALLBACK_MODELS: z
    .string()
    .default(
      'gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.6-flash,gemini-3-flash-preview,gemini-flash-lite-latest'
    ),
  LOCAL_VISION_MODEL_DIR: z.string().default('src/modules/vision/models'),
});

export const env = envSchema.parse(process.env);
