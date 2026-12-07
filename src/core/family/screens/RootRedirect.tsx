// The app's "/" route: sends the user to wherever the root guard allows them to be.
import { Redirect } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { LoadingView } from '@/ui';

import { onboardingRoute } from '../flow';
import { useOnboardingFacts, useRootGate } from '../gate';
import { useInviteStore } from '../inviteStore';

export default function RootRedirect() {
  const { t } = useTranslation();
  const gate = useRootGate();
  const facts = useOnboardingFacts();
  const linkCode = useInviteStore((state) => state.pendingCode);
  switch (gate) {
    case 'loading':
      return <LoadingView label={t('common.loading')} />;
    case 'signedOut':
      // An invite link goes straight to "Sign in to join"; otherwise the two ways in come first (D15).
      return <Redirect href={linkCode !== null ? '/sign-in?join=1' : '/welcome'} />;
    case 'syncing':
      return <Redirect href="/syncing" />;
    case 'onboarding':
      return <Redirect href={onboardingRoute(facts)} />;
    case 'app':
      return <Redirect href="/today" />;
  }
}
