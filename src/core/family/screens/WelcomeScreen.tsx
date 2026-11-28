// Onboarding step 1: your name and colour (shown to the rest of the family).
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useUserId } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, ColorSwatches, Screen, Text, TextField, memberColors } from '@/ui';

import { HEALTH_DATA_CONSENT, useFamilyWrites, useHasConsent, useMyProfile } from '../repo';
import { useColorNames } from './useColorNames';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useUserId();
  const profile = useMyProfile(userId);
  const { granted } = useHasConsent(userId, HEALTH_DATA_CONSENT);
  const writes = useFamilyWrites(userId);
  const colorNames = useColorNames();
  const [name, setName] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const shownName = name ?? profile?.display_name ?? '';
  const shownColor = color ?? profile?.color ?? memberColors[0];
  const valid = shownName.trim().length >= 1 && shownName.trim().length <= 50;

  const next = async () => {
    if (!valid) return;
    try {
      await writes.updateProfile(shownName, shownColor);
      router.push(granted ? '/start' : '/consent');
    } catch {
      setError(true);
    }
  };

  return (
    <Screen>
      <Text variant="title">{t('onboarding.welcome.title')}</Text>
      <Text color="textMuted">{t('onboarding.welcome.intro')}</Text>
      <TextField
        label={t('onboarding.welcome.nameLabel')}
        value={shownName}
        onChangeText={setName}
        maxLength={50}
        autoComplete="name"
        textContentType="givenName"
        testID="welcome-name"
      />
      <Text variant="label">{t('onboarding.welcome.colorLabel')}</Text>
      <ColorSwatches
        label={t('onboarding.welcome.colorLabel')}
        value={shownColor}
        onChange={setColor}
        colorNames={colorNames}
      />
      <Button label={t('common.continue')} onPress={next} disabled={!valid} testID="welcome-next" />
      {error ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </Screen>
  );
}
