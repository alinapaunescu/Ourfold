import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider } from '@/core/auth';
import { ConfigErrorScreen } from '@/core/config/ConfigErrorScreen';
import { getEnv } from '@/core/config/env';
import { buildAppSchema, DbProvider } from '@/core/db';
import { useRootGate } from '@/core/family/gate';
// Importing @/core/i18n also initialises i18next before any screen renders.
import { useTranslation } from '@/core/i18n';
import { moduleTables } from '@/modules/registry';
import { LoadingView, useTheme } from '@/ui';

const schema = buildAppSchema(moduleTables);

function RootStack() {
  const gate = useRootGate();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={gate === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'syncing'}>
        <Stack.Screen name="syncing" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'onboarding'}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'app'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Screen name="join/[code]" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  const { t } = useTranslation();
  const { scheme, colors } = useTheme();
  const base = scheme === 'light' ? DefaultTheme : DarkTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };
  const config = getEnv();

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
        {config.ok ? (
          <AuthProvider>
            <DbProvider schema={schema} fallback={<LoadingView label={t('common.loading')} />}>
              <RootStack />
            </DbProvider>
          </AuthProvider>
        ) : (
          <ConfigErrorScreen missing={config.missing} />
        )}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
