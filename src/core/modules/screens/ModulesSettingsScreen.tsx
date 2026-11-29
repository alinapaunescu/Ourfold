// Settings → Life stage & modules (Phase 4 task 7): presets, a switch per module with a one-line description,
// and "Hide for me" on family modules. Family switches change the partner's phone too, so each says so.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, Screen, Text, ToggleRow, spacing } from '@/ui';

import { PresetPicker } from '../components/PresetPicker';
import { useModules } from '../context';
import type { ModuleState } from '../enablement';
import { presetChanges, type PresetId } from '../presets';
import type { ModuleManifest } from '../types';

function ModuleRow({ manifest, state }: { manifest: ModuleManifest; state: ModuleState }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { writes } = useModules();
  const [failed, setFailed] = useState(false);
  const name = t(manifest.nameKey);
  const save = (action: Promise<void>) => {
    setFailed(false);
    action.catch(() => setFailed(true));
  };

  if (manifest.scope === 'always-on') {
    return (
      <View testID={`module-row-${manifest.id}`}>
        <Text variant="label">{name}</Text>
        <Text variant="caption" color="textMuted">
          {t(manifest.descriptionKey)} {t('modules.settings.alwaysOn')}
        </Text>
      </View>
    );
  }

  const scopeNote =
    manifest.scope === 'family'
      ? t('modules.settings.familyScope')
      : t('modules.settings.userScope');
  const requirement = state.requirement;
  return (
    <View style={styles.row} testID={`module-row-${manifest.id}`}>
      <ToggleRow
        label={name}
        description={`${t(manifest.descriptionKey)} ${scopeNote}`}
        value={state.switchedOn}
        onValueChange={(on) =>
          save(writes.setEnabled(manifest.id, manifest.scope === 'user' ? 'user' : 'family', on))
        }
        testID={`module-toggle-${manifest.id}`}
      />
      {manifest.scope === 'family' && state.switchedOn ? (
        <ToggleRow
          label={t('modules.settings.hideForMe', { name })}
          value={state.hiddenForMe}
          onValueChange={(hidden) => save(writes.setHiddenForMe(manifest.id, hidden))}
          testID={`module-hide-${manifest.id}`}
        />
      ) : null}
      {state.switchedOn && !requirement.ok ? (
        <>
          <Text variant="caption" color="textMuted">
            {t(requirement.reasonKey, { name })}
          </Text>
          {requirement.fixHref ? (
            <Button
              variant="secondary"
              label={t(requirement.fixLabelKey ?? 'modules.disabled.fix')}
              onPress={() => router.push(requirement.fixHref as Href)}
            />
          ) : null}
        </>
      ) : null}
      {failed ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </View>
  );
}

export default function ModulesSettingsScreen() {
  const { t } = useTranslation();
  const { registry, states, writes } = useModules();
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [notice, setNotice] = useState<'applied' | 'failed' | null>(null);

  const choose = (next: PresetId) => {
    setPreset(next);
    setNotice(null);
    writes
      .applyChanges(presetChanges(next, registry))
      .then(() => setNotice(next === 'custom' ? null : 'applied'))
      .catch(() => setNotice('failed'));
  };

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Text variant="heading">{t('modules.settings.presetTitle')}</Text>
        <Text color="textMuted">{t('modules.settings.presetIntro')}</Text>
        <PresetPicker selected={preset} onSelect={choose} />
        {notice === 'applied' ? <Banner message={t('modules.settings.presetApplied')} /> : null}
        {notice === 'failed' ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
      </Card>
      <Card>
        <Text variant="heading">{t('modules.settings.modulesTitle')}</Text>
        {registry.map((manifest, index) => {
          const state = states[index];
          return state ? <ModuleRow key={manifest.id} manifest={manifest} state={state} /> : null;
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
});
