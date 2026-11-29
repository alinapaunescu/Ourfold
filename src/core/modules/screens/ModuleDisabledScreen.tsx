// /module-disabled?module=x (Phase 4 task 4): where guards send deep links and notification taps into a module
// that is off. Explains why and offers the one action that helps: turn it on, show it again, or fix the
// requirement (e.g. "Add a child first").
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, EmptyState, Screen, Text } from '@/ui';

import { useModules, useModuleState } from '../context';

export default function ModuleDisabledScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { module } = useLocalSearchParams<{ module?: string }>();
  const found = useModuleState(typeof module === 'string' ? module : '');
  const { writes } = useModules();
  const [failed, setFailed] = useState(false);

  if (!found) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          title={t('notFound.title')}
          message={t('notFound.message')}
          action={{ label: t('notFound.goHome'), onPress: () => router.replace('/') }}
        />
      </Screen>
    );
  }

  const { manifest, state } = found;
  const name = t(manifest.nameKey);
  const run = (action: () => Promise<void>) => {
    setFailed(false);
    action().catch(() => setFailed(true));
  };

  let message: string;
  let action: { label: string; onPress: () => void } | null = null;
  switch (state.status) {
    case 'on':
      message = t('modules.disabled.nowOn', { name });
      action = {
        label: t('modules.disabled.open', { name }),
        onPress: () => router.replace(manifest.routeGroup as Href),
      };
      break;
    case 'off':
      message =
        manifest.scope === 'user'
          ? t('modules.disabled.offPersonal', { name })
          : t('modules.disabled.offFamily', { name });
      action = {
        label: t('modules.disabled.turnOn'),
        onPress: () =>
          run(() =>
            writes.setEnabled(manifest.id, manifest.scope === 'user' ? 'user' : 'family', true),
          ),
      };
      break;
    case 'hidden':
      message = t('modules.disabled.hidden', { name });
      action = {
        label: t('modules.disabled.showAgain'),
        onPress: () => run(() => writes.setHiddenForMe(manifest.id, false)),
      };
      break;
    case 'blocked': {
      const requirement = state.requirement;
      message = requirement.ok ? '' : t(requirement.reasonKey, { name });
      if (!requirement.ok && requirement.fixHref) {
        const href = requirement.fixHref;
        action = {
          label: t(requirement.fixLabelKey ?? 'modules.disabled.fix'),
          onPress: () => router.push(href as Href),
        };
      }
      break;
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Text variant="heading">
          {state.status === 'on' ? name : t('modules.disabled.title', { name })}
        </Text>
        <Text color="textMuted">{message}</Text>
        {action ? (
          <Button label={action.label} onPress={action.onPress} testID="module-disabled-action" />
        ) : null}
        <Button
          variant="ghost"
          label={t('modules.settings.open')}
          onPress={() => router.push('/settings/modules')}
        />
      </Card>
      {failed ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </Screen>
  );
}
