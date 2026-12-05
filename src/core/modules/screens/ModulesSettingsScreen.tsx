// Settings → Life stage & modules (Phase 4 task 7, restyled in D4 after ourfold-navigation.html): presets, then per
// module "On" (the family's choice, or yours for a personal module) and, for pinnable modules, "In the tab bar"
// (yours only). There is one tab slot, so pinning another module swaps it in with "Lists replaced Baby in the tab
// bar · Undo". "Hide for me" on family modules stays. Modules whose phase isn't built aren't registered, so they
// don't show (G10).
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Banner, Card, GroupedList, ListRow, Screen, Switch, Text, useUndo } from '@/ui';

import { PresetPicker } from '../components/PresetPicker';
import { useModules } from '../context';
import type { ModuleState } from '../enablement';
import { usePinning } from '../pinning';
import { presetChanges, type PresetId } from '../presets';
import type { ModuleId, ModuleManifest } from '../types';

function moduleRows({
  manifest,
  state,
  pinned,
  t,
  onSwitch,
  onHide,
  onPin,
  onFix,
}: {
  manifest: ModuleManifest;
  state: ModuleState;
  pinned: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
  onSwitch: (on: boolean) => void;
  onHide: (hidden: boolean) => void;
  onPin: (on: boolean) => void;
  onFix: (href: string) => void;
}): ReactElement[] {
  const name = t(manifest.nameKey);
  if (manifest.scope === 'always-on') {
    return [
      <ListRow
        key={manifest.id}
        title={name}
        subtitle={`${t(manifest.descriptionKey)} ${t('modules.settings.alwaysOn')}`}
        icon={manifest.icon}
        testID={`module-row-${manifest.id}`}
      />,
    ];
  }

  const scopeNote =
    manifest.scope === 'family' ? t('modules.settings.familyScope') : t('modules.settings.userScope');
  const rows: ReactElement[] = [
    <ListRow
      key={manifest.id}
      title={name}
      subtitle={`${t(manifest.descriptionKey)} ${scopeNote}`}
      icon={manifest.icon}
      trailing={
        <Switch
          value={state.switchedOn}
          onValueChange={onSwitch}
          accessibilityLabel={t('modules.settings.onA11y', { name })}
          testID={`module-toggle-${manifest.id}`}
        />
      }
      testID={`module-row-${manifest.id}`}
    />,
  ];
  if (!state.switchedOn) return rows;

  rows.push(
    manifest.tab ? (
      <ListRow
        key={`${manifest.id}-pin`}
        title={t('modules.settings.inTabBar')}
        trailing={
          <Switch
            value={pinned}
            onValueChange={onPin}
            accessibilityLabel={t('modules.settings.pinA11y', { name })}
            testID={`module-pin-${manifest.id}`}
          />
        }
        testID={`module-pin-row-${manifest.id}`}
      />
    ) : (
      <ListRow
        key={`${manifest.id}-where`}
        title={t('modules.settings.onHomeAndToday')}
        testID={`module-where-${manifest.id}`}
      />
    ),
  );
  if (manifest.scope === 'family') {
    rows.push(
      <ListRow
        key={`${manifest.id}-hide`}
        title={t('modules.settings.hideForMe', { name })}
        trailing={
          <Switch
            value={state.hiddenForMe}
            onValueChange={onHide}
            accessibilityLabel={t('modules.settings.hideForMe', { name })}
            testID={`module-hide-${manifest.id}`}
          />
        }
      />,
    );
  }
  const requirement = state.requirement;
  if (!requirement.ok) {
    rows.push(
      <ListRow
        key={`${manifest.id}-blocked`}
        title={t(requirement.reasonKey, { name })}
        {...(requirement.fixHref
          ? {
              subtitle: t(requirement.fixLabelKey ?? 'modules.disabled.fix'),
              onPress: () => onFix(requirement.fixHref ?? '/'),
            }
          : {})}
        testID={`module-blocked-${manifest.id}`}
      />,
    );
  }
  return rows;
}

export default function ModulesSettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { registry, states, writes } = useModules();
  const { pinned, setPinned, restorePin } = usePinning();
  const undo = useUndo(t('common.undo'));
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [notice, setNotice] = useState<'applied' | 'failed' | null>(null);
  const [failed, setFailed] = useState(false);

  const save = (action: Promise<unknown>) => {
    setFailed(false);
    action.catch(() => setFailed(true));
  };
  const nameOf = (id: ModuleId) => {
    const manifest = registry.find((m) => m.id === id);
    return manifest ? t(manifest.nameKey) : id;
  };

  const pin = (manifest: ModuleManifest, on: boolean) => {
    const before = pinned;
    save(
      setPinned(manifest.id, on).then((change) => {
        const name = t(manifest.nameKey);
        const message = !on
          ? t('modules.settings.unpinned', { name })
          : change.replaced
            ? t('modules.settings.replaced', { name, old: nameOf(change.replaced) })
            : t('modules.settings.pinned', { name });
        undo.show(message, () => restorePin(before));
      }),
    );
  };

  const choose = (next: PresetId) => {
    setPreset(next);
    setNotice(null);
    writes
      .applyChanges(presetChanges(next, registry))
      .then(() => setNotice(next === 'custom' ? null : 'applied'))
      .catch(() => setNotice('failed'));
  };

  const rows = registry.flatMap((manifest, index) => {
    const state = states[index];
    if (!state) return [];
    return moduleRows({
      manifest,
      state,
      pinned: pinned === manifest.id,
      t: (key, options) => t(key, options ?? {}),
      onSwitch: (on) =>
        save(writes.setEnabled(manifest.id, manifest.scope === 'user' ? 'user' : 'family', on)),
      onHide: (hidden) => save(writes.setHiddenForMe(manifest.id, hidden)),
      onPin: (on) => pin(manifest, on),
      onFix: (href) => router.push(href as Href),
    });
  });

  return (
    <View style={styles.fill}>
      <Screen edges={['bottom']} testID="modules-settings">
        <Card>
          <Text variant="heading">{t('modules.settings.presetTitle')}</Text>
          <Text color="textMuted">{t('modules.settings.presetIntro')}</Text>
          <PresetPicker selected={preset} onSelect={choose} />
          {notice === 'applied' ? <Banner message={t('modules.settings.presetApplied')} /> : null}
          {notice === 'failed' ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
        </Card>
        <GroupedList label={t('modules.settings.modulesTitle')} testID="modules-list">
          {rows}
        </GroupedList>
        {failed ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
      </Screen>
      {undo.element}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
