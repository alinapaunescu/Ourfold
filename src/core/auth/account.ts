// Account-level actions: sign out and the list of linked sign-in methods.
import { signOutOfGoogle } from './google';
import { getSupabase } from './supabase';

export type SignInMethod = 'google' | 'email' | 'apple';

/** The sign-in methods linked to the current account. */
export async function listSignInMethods(): Promise<SignInMethod[]> {
  const { data, error } = await getSupabase().auth.getUserIdentities();
  if (error) return [];
  const methods = data.identities
    .map((identity) => identity.provider)
    .filter((p): p is SignInMethod => p === 'google' || p === 'email' || p === 'apple');
  return [...new Set(methods)];
}

/**
 * Signs out on this device. The local database is cleared by the DB provider when the status changes,
 * so callers warn first if changes are still waiting to upload.
 */
export async function signOut(): Promise<void> {
  await signOutOfGoogle();
  await getSupabase().auth.signOut({ scope: 'local' });
}
