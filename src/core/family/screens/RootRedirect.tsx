// The app's "/" route: sends the user to wherever the root guard allows them to be.
import { Redirect } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { LoadingView } from '@/ui';

import { useRootGate } from '../gate';

export default function RootRedirect() {
  const { t } = useTranslation();
  const gate = useRootGate();
  switch (gate) {
    case 'loading':
      return <LoadingView label={t('common.loading')} />;
    case 'signedOut':
      return <Redirect href="/sign-in" />;
    case 'syncing':
      return <Redirect href="/syncing" />;
    case 'onboarding':
      return <Redirect href="/welcome" />;
    case 'app':
      return <Redirect href="/family" />;
  }
}
