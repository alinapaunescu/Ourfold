// The app's single Supabase client. Sessions live in the keychain/keystore (secureStore.ts), never in plain
// storage. Only the publishable key reaches the app (R5); RLS does the authorization.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getEnv } from '@/core/config/env';

import { sessionStorage } from './secureStore';

let client: SupabaseClient | undefined;

/** The Supabase client. Throws if the configuration is missing (the root layout checks that first). */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const config = getEnv();
  if (!config.ok) throw new Error(`missing configuration: ${config.missing.join(', ')}`);
  client = createClient(config.env.EXPO_PUBLIC_SUPABASE_URL, config.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
    auth: {
      storage: sessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // native app: no URL-based sessions
    },
  });
  return client;
}
