import { FamilyApiError, type FamilyErrorCode } from './api';

/** The i18n key for a failed family RPC. "unexpected" is almost always "no connection" for these online-only calls. */
export function familyErrorKey(error: unknown): string {
  const code: FamilyErrorCode = error instanceof FamilyApiError ? error.code : 'unexpected';
  return `family.error.${code}`;
}

/** Wrong, expired and used codes get the same words (D15), so a code can't be guessed from the answer. */
export function joinErrorKey(code: FamilyErrorCode): string {
  if (code === 'invalid_code' || code === 'invite_expired' || code === 'invite_used') {
    return 'onboarding.join.didntWork';
  }
  return `family.error.${code}`;
}

/**
 * An invite code as it's typed (D15): upper case, no spaces, at most 6 characters, and whether it holds one of the
 * look-alikes codes never use (O, 0, I, 1), so the screen can say so straight away.
 */
export function typedInviteCode(input: string): { code: string; lookalike: boolean } {
  const code = input.replace(/\s/g, '').toUpperCase().slice(0, 6);
  return { code, lookalike: /[O0I1]/.test(code) };
}
