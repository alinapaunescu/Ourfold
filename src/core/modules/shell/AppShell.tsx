// The signed-in app: module enablement, the person's prefs (pinned tab, Home order, look), the stack with one guard per module route group (Phase 4 task 4),
// the Quick-Log sheet, and the notification scheduler. src/app/(app)/_layout.tsx passes the registry in.
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { useTranslation } from '@/core/i18n';
import { useNotificationRouting, useNotificationScheduler } from '@/core/notifications';
import { PrefsProvider, useResolvedPrefs } from '@/core/prefs';
import { useThemePreference } from '@/ui';

import { useModules } from '../context';
import { ModulesProvider } from '../ModulesProvider';
import type { ModuleRegistry } from '../types';
import { QuickLogSheet } from './QuickLogSheet';

/** Settings › Appearance (D12): the stored look drives the theme on this phone. */
/** Settings sub-screens and the title of the screen back goes to (each draws its own big title, like D10). */
const SETTINGS_SCREENS: readonly (readonly [string, string])[] = [
  ['profile', 'tabs.settings'],
  ['family', 'tabs.settings'],
  ['invite', 'settings.family.title'],
  ['leave', 'settings.family.title'],
  ['notifications', 'tabs.settings'],
  ['night', 'tabs.settings'],
  ['privacy', 'tabs.settings'],
  ['appearance', 'tabs.settings'],
  ['about', 'tabs.settings'],
  ['sign-out', 'tabs.settings'],
];

function ThemeFromPrefs() {
  const { theme } = useResolvedPrefs();
  const setPreference = useThemePreference((state) => state.setPreference);
  useEffect(() => setPreference(theme), [theme, setPreference]);
  return null;
}

function AppStack() {
  const { t } = useTranslation();
  const { registry, enabled, isLoading } = useModules();
  useNotificationScheduler();
  useNotificationRouting();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="children/add" options={{ title: t('children.addTitle') }} />
      <Stack.Screen name="children/[id]" options={{ title: t('settings.family.title') }} />
      <Stack.Screen name="settings/account" options={{ title: t('settings.you.title') }} />
      <Stack.Screen name="settings/modules" options={{ title: t('modules.settings.title') }} />
      {SETTINGS_SCREENS.map(([name, back]) => (
        <Stack.Screen key={name} name={`settings/${name}`} options={{ title: t(back) }} />
      ))}
      <Stack.Screen name="module-disabled" options={{ title: t('modules.disabled.header') }} />
      {registry
        .filter((manifest) => manifest.scope === 'always-on')
        .map((manifest) => (
          <Stack.Screen
            key={manifest.id}
            name={manifest.routeGroup.slice(1)}
            options={{ title: t(manifest.nameKey) }}
          />
        ))}
      {registry
        .filter((manifest) => manifest.scope !== 'always-on')
        .map((manifest) => (
          // While settings load, keep guards open so a launch deep link isn't bounced before we know.
          <Stack.Protected
            key={manifest.id}
            guard={isLoading || enabled.has(manifest.id)}
            redirectTo={{ pathname: '/module-disabled', params: { module: manifest.id } }}
          >
            <Stack.Screen
              name={manifest.routeGroup.slice(1)}
              options={{ title: t(manifest.nameKey) }}
            />
          </Stack.Protected>
        ))}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="debug" options={{ title: t('debug.title') }} />
      </Stack.Protected>
    </Stack>
  );
}

export interface AppShellProps {
  registry: ModuleRegistry;
}

export function AppShell({ registry }: AppShellProps) {
  return (
    <ModulesProvider registry={registry}>
      <PrefsProvider>
        <ThemeFromPrefs />
        <BottomSheetModalProvider>
          <AppStack />
          <QuickLogSheet />
        </BottomSheetModalProvider>
      </PrefsProvider>
    </ModulesProvider>
  );
}
