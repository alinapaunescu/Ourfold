import { Stack } from 'expo-router';

import { useTranslation } from '@/core/i18n';

export default function AuthLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="verify-code" options={{ title: t('auth.verify.header') }} />
    </Stack>
  );
}
