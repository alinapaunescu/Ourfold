// Which part of the app the user may see (root layout guards, Phase 3 task 3).
import { useStatus } from '@/core/db';
import { useAuthStore, type AuthStatus } from '@/core/auth';

import { HEALTH_DATA_CONSENT, useActiveFamily, useHasConsent } from './repo';

export type RootGate = 'loading' | 'signedOut' | 'syncing' | 'onboarding' | 'app';

export interface GateFacts {
  authStatus: AuthStatus;
  /** PowerSync's hasSynced: undefined while loading, false until the first full download. */
  hasSynced: boolean | undefined;
  familyLoading: boolean;
  hasFamily: boolean;
  consentLoading: boolean;
  hasConsent: boolean;
}

/**
 * Signed out → sign-in. Signed in but nothing downloaded yet → a "getting your data" screen (we can't know
 * yet whether the user already has a family). No family or no consent → onboarding. Otherwise the app.
 */
export function decideGate(facts: GateFacts): RootGate {
  if (facts.authStatus === 'loading') return 'loading';
  if (facts.authStatus === 'signedOut') return 'signedOut';
  if (facts.hasSynced === undefined) return 'loading';
  if (!facts.hasSynced) return 'syncing';
  if (facts.familyLoading || facts.consentLoading) return 'loading';
  return facts.hasFamily && facts.hasConsent ? 'app' : 'onboarding';
}

export function useRootGate(): RootGate {
  const authStatus = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId) ?? '';
  const status = useStatus();
  const { family, isLoading: familyLoading } = useActiveFamily(userId);
  const { granted, isLoading: consentLoading } = useHasConsent(userId, HEALTH_DATA_CONSENT);
  return decideGate({
    authStatus,
    hasSynced: status.hasSynced,
    familyLoading,
    hasFamily: family !== null,
    consentLoading,
    hasConsent: granted,
  });
}
