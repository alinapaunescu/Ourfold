// Onboarding step 3: start a new family or join one with a code.
import { Redirect, useRouter } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { Button, Card, Screen, Text } from '@/ui';

import { useInviteStore } from '../inviteStore';

export default function StartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const pendingCode = useInviteStore((state) => state.pendingCode);

  // Arrived through an invite link: go straight to joining.
  if (pendingCode !== null) return <Redirect href="/join" />;

  return (
    <Screen>
      <Text variant="title">{t('onboarding.start.title')}</Text>
      <Card>
        <Text variant="heading">{t('onboarding.start.createTitle')}</Text>
        <Text color="textMuted">{t('onboarding.start.createBody')}</Text>
        <Button label={t('onboarding.start.create')} onPress={() => router.push('/create-family')} />
      </Card>
      <Card>
        <Text variant="heading">{t('onboarding.start.joinTitle')}</Text>
        <Text color="textMuted">{t('onboarding.start.joinBody')}</Text>
        <Button label={t('onboarding.start.join')} variant="secondary" onPress={() => router.push('/join')} />
      </Card>
    </Screen>
  );
}
