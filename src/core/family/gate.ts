// Which part of the app the user may see (root layout guards, Phase 3 task 3).
import { useStatus } from '@/core/db';
import { useAuthStore, type AuthStatus } from '@/core/auth';

import type { OnboardingFacts } from './flow';
import { useInviteStore } from './inviteStore';
import { useOnboardingStore } from './onboardingStore';
import { HEALTH_DATA_CONSENT, useActiveFamily, useHasConsent, useMyProfile } from './repo';

export type RootGate = 'loading' | 'signedOut' | 'syncing' | 'onboarding' | 'app';

export interface GateFacts {
  authStatus: AuthStatus;
  /** PowerSync's hasSynced: undefined while loading, false until the first full download. */
  hasSynced: boolean | undefined;
  familyLoading: boolean;
  hasFamily: boolean;
  consentLoading: boolean;
  hasConsent: boolean;
  /**
   * Stay in onboarding although the family is here (D15): a family was just created (for "Invite your partner"),
   * or just joined (for About you and Your data, even if both were done before, e.g. in an earlier family).
   */
  finishing?: boolean;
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
  return facts.hasFamily && facts.hasConsent && facts.finishing !== true ? 'app' : 'onboarding';
}

export function useRootGate(): RootGate {
  const finishing = useOnboardingStore((state) => state.createdFamilyId !== null || state.joined);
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
    finishing,
  });
}

/** Everything the onboarding order depends on (flow.ts), from the database and the first-run store. */
export function useOnboardingFacts(): OnboardingFacts {
  const userId = useAuthStore((state) => state.userId) ?? '';
  const { family } = useActiveFamily(userId);
  const { granted } = useHasConsent(userId, HEALTH_DATA_CONSENT);
  const profile = useMyProfile(userId);
  const storeIntent = useOnboardingStore((state) => state.intent);
  const hasPreview = useOnboardingStore((state) => state.preview !== null);
  const justCreated = useOnboardingStore((state) => state.createdFamilyId !== null);
  const justJoined = useOnboardingStore((state) => state.joined);
  const linkCode = useInviteStore((state) => state.pendingCode);
  return {
    intent: storeIntent ?? (linkCode !== null ? 'join' : null),
    hasFamily: family !== null,
    hasProfile: (profile?.display_name ?? '').trim() !== '',
    hasConsent: granted,
    hasPreview,
    justCreated,
    justJoined,
  };
}
