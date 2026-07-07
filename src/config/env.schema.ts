import { z } from 'zod';

/**
 * Esquema de variables de entorno (validado al arrancar — fail-fast).
 * Todo acceso a config pasa por aquí; nada de `process.env` disperso.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default('api'),
  APP_URL: z.string().url().default('http://localhost:3100'),
  API_URL: z.string().url().default('http://localhost:3000'),

  // Datos
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),

  // Auth / JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Cifrado por campo (AES-256-GCM) — clave maestra de 32 bytes en base64.
  // Regla innegociable #2: un solo punto de cifrado. Ver common/crypto.
  FIELD_ENCRYPTION_KEY: z
    .string()
    .min(1, 'FIELD_ENCRYPTION_KEY es obligatoria (base64 de 32 bytes)')
    .refine((v) => {
      try {
        return Buffer.from(v, 'base64').length === 32;
      } catch {
        return false;
      }
    }, 'FIELD_ENCRYPTION_KEY debe ser base64 de exactamente 32 bytes (openssl rand -base64 32)'),

  // IA (OpenRouter)
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_PRIMARY_MODEL: z.string().optional(),
  OPENROUTER_FALLBACK_MODEL: z.string().optional(),
  // Embeddings del Chat del Manual. Solo con clave + modelo se usan embeddings reales;
  // por defecto se usa el proveedor léxico offline (requiere reindexar al cambiar).
  OPENROUTER_EMBEDDING_MODEL: z.string().optional(),

  // Almacenamiento (Cloudflare R2)
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().default('docpol-dev'),

  // Pagos (Culqi)
  CULQI_PUBLIC_KEY: z.string().optional(),
  CULQI_SECRET_KEY: z.string().optional(),
  CULQI_WEBHOOK_SECRET: z.string().optional(),

  // Servicios
  GOTENBERG_URL: z.string().url().default('http://localhost:3001'),
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),

  // Observabilidad
  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Función `validate` para `ConfigModule.forRoot({ validate })`.
 * Lanza con un mensaje legible si falta o es inválida cualquier variable.
 */
export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuración de entorno inválida:\n${issues}`);
  }
  return parsed.data;
}
