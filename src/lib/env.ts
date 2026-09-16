import { z } from 'zod';

const envSchema = z.object({
  // Veeam PostgreSQL Database Configuration
  VEEAM_DB_HOST: z.string().default('10.10.0.7'),
  VEEAM_DB_PORT: z
    .string()
    .default('5432')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive().max(65535)),
  VEEAM_DB_NAME: z.string().default('VeeamBackup'),
  VEEAM_DB_USER: z.string().default('veeam_readonly'),
  VEEAM_DB_PASSWORD: z.string().default(''),
  VEEAM_DB_SSL: z
    .string()
    .default('false')
    .transform((val) => val.toLowerCase() === 'true'),
  VEEAM_DB_SSL_REJECT_UNAUTHORIZED: z
    .string()
    .default('true')
    .transform((val) => val.toLowerCase() === 'true'),
  VEEAM_DB_POOL_MAX: z
    .string()
    .default('5')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().min(1).max(20)),
  VEEAM_DB_TIMEOUT_MS: z
    .string()
    .default('5000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().min(500).max(60000)),
  MOCK_DATA_FALLBACK: z
    .string()
    .default('false')
    .transform((val) => val.toLowerCase() === 'true'),

  // Cache & SLA Configuration
  CACHE_TTL_SECONDS: z
    .string()
    .default('30')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().min(5).max(3600)),
  AUTO_REFRESH_DEFAULT_SECONDS: z
    .string()
    .default('30')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().min(5).max(600)),
  SLA_TARGET_PERCENT: z
    .string()
    .default('99.0')
    .transform((val) => parseFloat(val))
    .pipe(z.number().min(0).max(100)),

  // Authentication Configuration
  AUTH_ENABLED: z
    .string()
    .default('false')
    .transform((val) => val.toLowerCase() === 'true'),
  AUTH_USER: z.string().default('admin'),
  AUTH_PASSWORD: z.string().default(''),
  DISPLAY_TOKEN: z.string().default('default-wallboard-display-token'),

  // Server & Environment Configuration
  PORT: z
    .string()
    .default('3000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive().max(65535)),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  LOG_LEVEL: z
    .enum(['debug', 'info', 'warn', 'error'])
    .default('info'),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Invalid environment configuration: ${JSON.stringify(parsed.error.format())}`);
    }
    return envSchema.parse({});
  }

  return parsed.data;
}

export const env = validateEnv();
