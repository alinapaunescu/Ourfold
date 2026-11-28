import { Stack } from 'expo-router';

import { useTranslation } from '@/core/i18n';

export default function AppLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="children/add" options={{ title: t('children.addTitle') }} />
      <Stack.Screen name="children/[id]" options={{ title: t('children.editTitle') }} />
      <Stack.Screen name="settings/account" options={{ title: t('account.title') }} />
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="debug" options={{ title: t('debug.title') }} />
      </Stack.Protected>
    </Stack>
  );
}
