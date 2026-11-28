// Email one-time code sign-in. Supabase emails a code; the user types it in. Works on both platforms.
// Note: the hosted project's default email template sends a link, not a code, until custom SMTP is set up
// (docs/progress.md, open questions).
import { z } from 'zod';

import { classifyAuthError, type AuthResult } from './errors';
import { getSupabase } from './supabase';

const emailSchema = z.email();

/** Trims and lower-cases an address; null if it isn't a plausible email. */
export function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return emailSchema.safeParse(email).success ? email : null;
}

/** Supabase codes are 6 digits by default (configurable up to 10). */
export function normalizeCode(input: string): string | null {
  const code = input.replace(/\s+/g, '');
  return /^\d{6,10}$/.test(code) ? code : null;
}

export async function sendEmailCode(email: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  return error ? { ok: false, error: classifyAuthError(error) } : { ok: true };
}

export async function verifyEmailCode(email: string, code: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.verifyOtp({ email, token: code, type: 'email' });
  return error ? { ok: false, error: classifyAuthError(error) } : { ok: true };
}

/**
 * Adds an email address to the current account. Supabase sends a confirmation to it; once confirmed, the
 * user can sign in with an email code on any phone.
 */
export async function linkEmail(email: string): Promise<AuthResult> {
  const { error } = await getSupabase().auth.updateUser({ email });
  return error ? { ok: false, error: classifyAuthError(error) } : { ok: true };
}
