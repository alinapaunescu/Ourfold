// The signed-in app: module enablement, the person's prefs (pinned tab, Home order), the stack with one guard per module route group (Phase 4 task 4),
// the Quick-Log sheet, and the notification scheduler. src/app/(app)/_layout.tsx passes the registry in.
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { useNotificationRouting, useNotificationScheduler } from '@/core/notifications';
import { PrefsProvider } from '@/core/prefs';

import { useModules } from '../context';
import { ModulesProvider } from '../ModulesProvider';
import type { ModuleRegistry } from '../types';
import { QuickLogSheet } from './QuickLogSheet';

function AppStack() {
  const { t } = useTranslation();
  const { registry, enabled, isLoading } = useModules();
  useNotificationScheduler();
  useNotificationRouting();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="children/add" options={{ title: t('children.addTitle') }} />
      <Stack.Screen name="children/[id]" options={{ title: t('children.editTitle') }} />
      <Stack.Screen name="settings/account" options={{ title: t('account.title') }} />
      <Stack.Screen name="settings/modules" options={{ title: t('modules.settings.title') }} />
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
        <BottomSheetModalProvider>
          <AppStack />
          <QuickLogSheet />
        </BottomSheetModalProvider>
      </PrefsProvider>
    </ModulesProvider>
  );
}
