import { Stack } from 'expo-router';

import { useTranslation } from '@/core/i18n';

export default function OnboardingLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="consent" options={{ title: t('onboarding.consent.header') }} />
      <Stack.Screen name="start" options={{ title: t('onboarding.start.header') }} />
      <Stack.Screen name="life-stage" options={{ title: t('modules.onboarding.header') }} />
      <Stack.Screen name="create-family" options={{ title: t('onboarding.create.header') }} />
      <Stack.Screen name="join" options={{ title: t('onboarding.join.header') }} />
    </Stack>
  );
}
