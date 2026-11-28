// Public runtime configuration (R5). Only EXPO_PUBLIC_* values belong here; they end up in the app bundle.
// Values come from .env.local (gitignored). See manual_tasks.md Part E.
import { z } from 'zod';

const googleClientId = z.string().regex(/^[\w-]+\.apps\.googleusercontent\.com$/);

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url(),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  EXPO_PUBLIC_POWERSYNC_URL: z.url(),
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: googleClientId,
  // Only needed for iPhone builds, which are paused (Android-first). Empty means "not set".
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: z
    .string()
    .optional()
    .transform((value) => (value === undefined || value.trim() === '' ? undefined : value))
    .pipe(googleClientId.optional()),
});

export type Env = z.infer<typeof envSchema>;

export type EnvResult = { ok: true; env: Env } | { ok: false; missing: string[] };

export type RawEnv = Partial<Record<keyof Env, string | undefined>>;

/** Validates raw values. Pure, so it can be tested without touching process.env. */
export function parseEnv(raw: RawEnv): EnvResult {
  const result = envSchema.safeParse(raw);
  if (result.success) return { ok: true, env: result.data };
  const missing = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
  return { ok: false, missing };
}

/**
 * Reads the app's configuration. Expo only inlines EXPO_PUBLIC_* variables that are
 * referenced literally, so each one is spelled out here.
 */
export function loadEnv(): EnvResult {
  return parseEnv({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    EXPO_PUBLIC_POWERSYNC_URL: process.env.EXPO_PUBLIC_POWERSYNC_URL,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
}

let cached: EnvResult | undefined;

/** The configuration, read once. Screens show the config error screen when it is not ok. */
export function getEnv(): EnvResult {
  cached ??= loadEnv();
  return cached;
}
