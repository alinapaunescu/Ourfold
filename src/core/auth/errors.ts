// Stable, user-facing error codes for sign-in. Screens map them to i18n keys (`auth.error.<code>`).
// Logs carry only these codes, never emails or tokens (R31).

export type AuthErrorCode =
  | 'cancelled'
  | 'network'
  | 'rateLimited'
  | 'emailInvalid'
  | 'codeInvalid'
  | 'playServices'
  | 'googleConfig'
  | 'alreadyLinked'
  | 'linkingDisabled'
  | 'emailSignInUnavailable'
  | 'unknown';

export type AuthResult = { ok: true } | { ok: false; error: AuthErrorCode };

/** The fields of a Supabase AuthError this looks at. */
export interface AuthErrorLike {
  name?: string;
  code?: string | undefined;
  status?: number | undefined;
}

/** Maps a Supabase Auth error to an app error code. */
export function classifyAuthError(error: AuthErrorLike): AuthErrorCode {
  const code = error.code ?? '';
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'network';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429) {
    return 'rateLimited';
  }
  if (code === 'otp_expired') return 'codeInvalid'; // Supabase uses this for wrong and expired codes
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'emailInvalid';
  if (code === 'identity_already_exists') return 'alreadyLinked';
  if (code === 'manual_linking_disabled') return 'linkingDisabled';
  if (code === 'email_provider_disabled' || code === 'signup_disabled' || code === 'email_address_not_authorized') {
    return 'emailSignInUnavailable';
  }
  if (code === 'bad_jwt' || code === 'provider_disabled') return 'googleConfig';
  return 'unknown';
}
