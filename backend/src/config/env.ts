import { config as loadDotEnv } from 'dotenv';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';

function findRepositoryRoot(startDirectory: string): string {
  let directory = startDirectory;
  while (true) {
    try {
      const manifest = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8')) as { workspaces?: unknown };
      if (Array.isArray(manifest.workspaces) && manifest.workspaces.includes('backend')) return directory;
    } catch {
      // Continue searching parent directories. No configuration values are read here.
    }
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  throw new Error('Unable to locate repository root package.json for environment loading');
}

// Resolve from the monorepo manifest, not process.cwd(). This is stable across
// npm workspace development scripts and the compiled production output tree.
const rootEnvPath = resolve(findRepositoryRoot(__dirname), '.env');
loadDotEnv({ path: rootEnvPath });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must contain at least 32 characters').superRefine((value, context) => {
    const normalized = value.trim().toLowerCase();
    if (value.trim().length < 32) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'SESSION_SECRET must contain at least 32 non-whitespace characters' });
    }
    if (/^(replace|placeholder|change(?:[-_ ]?me)?|your|example|default|insecure)([-_ ]|$)/i.test(normalized)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'SESSION_SECRET must not use a default or placeholder value' });
    }
    if (new Set(value).size < 8) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'SESSION_SECRET is too repetitive to be secure' });
    }
  }),
  SESSION_NAME: z.string().default('cx.sid'),
  SESSION_COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  SESSION_COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_NAME: z.string().default('cx_issue_tracking'),
  DB_USER: z.string().trim().min(1, 'DB_USER must not be empty'),
  DB_PASSWORD: z.string(),
  DB_CONNECTION_LIMIT: z.coerce.number().int().positive().default(10),
  LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  PASSWORD_RESET_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  PASSWORD_RESET_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().max(120).default(30),
  SMTP_HOST: z.string().trim().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z.enum(['true','false']).default('true').transform((value)=>value==='true'),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  SMTP_FROM: z.string().email().default('cx-issue@example.invalid')
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((issue) => issue.path.join('.') + ' ' + issue.message).join('; ')}`);
  if (parsed.data.NODE_ENV === 'production' && !parsed.data.SESSION_COOKIE_SECURE) {
    throw new Error('SESSION_COOKIE_SECURE must be true in production');
  }
  if (parsed.data.NODE_ENV === 'production' && !parsed.data.SMTP_SECURE) {
    throw new Error('SMTP_SECURE must be true in production');
  }
  return parsed.data;
}
