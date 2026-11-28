import { FamilyApiError, type FamilyErrorCode } from './api';

/** The i18n key for a failed family RPC. "unexpected" is almost always "no connection" for these online-only calls. */
export function familyErrorKey(error: unknown): string {
  const code: FamilyErrorCode = error instanceof FamilyApiError ? error.code : 'unexpected';
  return `family.error.${code}`;
}
