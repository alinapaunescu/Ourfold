// "Your data, in plain words" (D15): what happens to what you log, and the medical disclaimer, then "I agree",
// recorded in `consents` (Phase 3 task 7). The policy and terms links are placeholders (links.ts).
// Starting a family moves on to the life stage; joining needs nothing more, so the root guard opens Today.
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { useUserId } from '@/core/auth';
import { PRIVACY_POLICY_URL, PRIVACY_POLICY_VERSION, TERMS_URL } from '@/core/config/links';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, QuietCard, Text, spacing } from '@/ui';

import { OnboardingFrame } from '../components/OnboardingFrame';
import { useGoWhen } from '../components/useGoWhen';
import { onboardingGuards } from '../flow';
import { useOnboardingFacts } from '../gate';
import { useOnboardingStore } from '../onboardingStore';
import { HEALTH_DATA_CONSENT, useFamilyWrites } from '../repo';

const POINTS = ['encrypted', 'shared', 'control'] as const;

export default function ConsentScreen() {
  const { t } = useTranslation();
  const writes = useFamilyWrites(useUserId());
  const facts = useOnboardingFacts();
  const joining = facts.hasFamily && !facts.justCreated;
  const resetFlow = useOnboardingStore((state) => state.reset);
  const goStage = useGoWhen(onboardingGuards(facts)['life-stage'], '/life-stage');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const agree = async () => {
    setBusy(true);
    setError(false);
    try {
      if (!facts.hasConsent) await writes.grantConsent(HEALTH_DATA_CONSENT, PRIVACY_POLICY_VERSION);
      // Joining ends here: the root guard opens the app once the consent is saved.
      if (joining) resetFlow();
      else goStage();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingFrame
      step="consent"
      title={t('onboarding.consent.title')}
      footer={
        <Button label={t('onboarding.consent.agree')} onPress={agree} disabled={busy} testID="consent-agree" />
      }
      testID="consent-screen"
    >
      <QuietCard title={t('onboarding.consent.noAdsTitle')}>{t('onboarding.consent.noAdsBody')}</QuietCard>
      <Card>
        {POINTS.map((point) => (
          <View key={point} style={styles.point}>
            <Text>{'•'}</Text>
            <Text style={styles.pointText}>{t(`onboarding.consent.${point}`)}</Text>
          </View>
        ))}
      </Card>
      <QuietCard title={t('onboarding.consent.notAdviceTitle')}>{t('onboarding.consent.notAdviceBody')}</QuietCard>
      <View style={styles.links}>
        <Button
          label={t('onboarding.consent.privacy')}
          variant="ghost"
          accessibilityHint={t('onboarding.consent.opensInBrowser')}
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
        />
        <Button
          label={t('onboarding.consent.terms')}
          variant="ghost"
          accessibilityHint={t('onboarding.consent.opensInBrowser')}
          onPress={() => void Linking.openURL(TERMS_URL)}
        />
      </View>
      {error ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  point: { flexDirection: 'row', gap: spacing.sm },
  pointText: { flex: 1 },
  links: { flexDirection: 'row', gap: spacing.sm },
});
