import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.string().default('3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BASE_URL: z.string().url().default('https://bhubharati.telangana.gov.in'),
  ENCRYPTION_KEY: z.string().default('u/Gu5posvwDsXUnV5Zaq4g=='),
  ENCRYPTION_IV: z.string().default('5D9r9ZVzEYYgha93/aUK2w=='),
  HEADLESS_MODE: z.enum(['true', 'false']).default('false').transform((val) => val === 'true'),
  FRESHNESS_WINDOW_MS: z.string().default('300000').transform((val) => parseInt(val, 10)),
  HTTP_TIMEOUT_MS: z.string().default('30000').transform((val) => parseInt(val, 10)),
  MAX_RETRIES: z.string().default('3').transform((val) => parseInt(val, 10)),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  process.exit(1);
}

export const config = _env.data;
