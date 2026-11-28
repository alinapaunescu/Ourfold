// Onboarding step 2: plain-language health-data consent, recorded in `consents` (Phase 3 task 7).
// The wording is a draft for the owner's review (docs/progress.md); the policy link is a placeholder.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { signOut, useUserId } from '@/core/auth';
import { PRIVACY_POLICY_URL, PRIVACY_POLICY_VERSION } from '@/core/config/links';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, Screen, Text } from '@/ui';

import { HEALTH_DATA_CONSENT, useFamilyWrites } from '../repo';

const POINTS = ['stored', 'private', 'never', 'control'] as const;

export default function ConsentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const writes = useFamilyWrites(useUserId());
  const [error, setError] = useState(false);

  const agree = async () => {
    try {
      await writes.grantConsent(HEALTH_DATA_CONSENT, PRIVACY_POLICY_VERSION);
      router.push('/start');
    } catch {
      setError(true);
    }
  };

  return (
    <Screen>
      <Text variant="title">{t('onboarding.consent.title')}</Text>
      <Card>
        {POINTS.map((point) => (
          <Text key={point}>{t(`onboarding.consent.${point}`)}</Text>
        ))}
      </Card>
      <Button
        label={t('onboarding.consent.readPolicy')}
        variant="ghost"
        accessibilityHint={t('onboarding.consent.readPolicyHint')}
        onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
      />
      <Button label={t('onboarding.consent.agree')} onPress={agree} testID="consent-agree" />
      <Button label={t('family.signOut')} variant="ghost" onPress={() => void signOut()} />
      {error ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </Screen>
  );
}
