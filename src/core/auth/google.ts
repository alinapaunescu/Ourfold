// Native Google sign-in on Android and iPhone: the Google SDK returns an ID token, Supabase verifies it
// (signInWithIdToken). The Web client ID is the audience Supabase checks (manual_tasks.md H2).
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { getEnv } from '@/core/config/env';

import { classifyAuthError, type AuthErrorCode, type AuthResult } from './errors';
import { getSupabase } from './supabase';

/** Google Play services status code for a client-ID / SHA-1 mismatch (manual_tasks.md H3). */
const DEVELOPER_ERROR = '10';

let configured = false;

function configure(): void {
  if (configured) return;
  const config = getEnv();
  if (!config.ok) throw new Error('missing configuration');
  const ios = config.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  GoogleSignin.configure({
    webClientId: config.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    ...(ios ? { iosClientId: ios } : {}),
  });
  configured = true;
}

type IdTokenResult = { ok: true; idToken: string } | { ok: false; error: AuthErrorCode };

function classifyGoogleError(error: unknown): AuthErrorCode {
  if (!isErrorWithCode(error)) return 'unknown';
  switch (error.code) {
    case statusCodes.SIGN_IN_CANCELLED:
    case statusCodes.IN_PROGRESS:
      return 'cancelled';
    case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
      return 'playServices';
    case DEVELOPER_ERROR:
      return 'googleConfig';
    default:
      return 'unknown';
  }
}

async function getGoogleIdToken(): Promise<IdTokenResult> {
  try {
    configure();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') return { ok: false, error: 'cancelled' };
    const idToken = response.data.idToken;
    return idToken ? { ok: true, idToken } : { ok: false, error: 'googleConfig' };
  } catch (error) {
    const code = classifyGoogleError(error);
    if (code === 'unknown' && isErrorWithCode(error)) console.warn('google sign-in failed', error.code);
    return { ok: false, error: code };
  }
}

/** Signs in (or signs up) with Google. */
export async function signInWithGoogle(): Promise<AuthResult> {
  const token = await getGoogleIdToken();
  if (!token.ok) return token;
  const { error } = await getSupabase().auth.signInWithIdToken({ provider: 'google', token: token.idToken });
  return error ? { ok: false, error: classifyAuthError(error) } : { ok: true };
}

/** Adds Google as a sign-in method to the current account (manual identity linking). */
export async function linkGoogle(): Promise<AuthResult> {
  const token = await getGoogleIdToken();
  if (!token.ok) return token;
  const { error } = await getSupabase().auth.linkIdentity({ provider: 'google', token: token.idToken });
  return error ? { ok: false, error: classifyAuthError(error) } : { ok: true };
}

/** Forgets the Google account on this device, so the next sign-in shows the account picker. */
export async function signOutOfGoogle(): Promise<void> {
  try {
    configure();
    await GoogleSignin.signOut();
  } catch {
    // Not signed in with Google on this device: nothing to do.
  }
}
