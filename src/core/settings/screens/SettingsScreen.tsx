// The Settings tab (D12, ourfold-settings.html "root"): a "You" card, then Family (Family, Modules), Your day
// (Notifications, Night look; Fair Share comes with Phase 13), Privacy and security, App (Appearance and units,
// Help and about), and Sign out on its own, last. Each row says where it stands ("Every night 22:00–06:00").
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { signOut as signOutNow, useAccountEmail } from '@/core/auth';
import { usePendingUploads } from '@/core/db';
import { SyncStatusBadge } from '@/core/db/SyncStatusBadge';
import { useTranslation } from '@/core/i18n';
import { useEnabledManifests, usePinning } from '@/core/modules';
import { useLockStore } from '@/core/lock';
import { useResolvedPrefs } from '@/core/prefs';
import {
  Avatar,
  GroupedList,
  Icon,
  ListRow,
  ModuleScreen,
  Text,
  radii,
  sizes,
  spacing,
  useTheme,
} from '@/ui';

import { useSettingsFamily } from '../useSettingsFamily';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const email = useAccountEmail();
  const prefs = useResolvedPrefs();
  const pending = usePendingUploads();
  const lockOn = useLockStore((state) => state.settings.enabled);
  const { family, me, partnerJoined, children } = useSettingsFamily();
  const enabled = useEnabledManifests().filter((manifest) => manifest.scope !== 'always-on');
  const { tab } = usePinning();
  const go = (path: string) => () => router.push(path as Href);

  const name = me?.display_name || t('family.unnamed');
  const familyLine = partnerJoined
    ? t('settings.root.familyLine', {
        family: family?.name ?? '',
        children: children.map((child) => child.name).join(', '),
      }).replace(/ · $/, '')
    : t('settings.root.familyWaiting');
  const modulesLine = tab
    ? t('settings.root.modulesPinned', { count: enabled.length, name: t(tab.nameKey) })
    : t('settings.root.modulesLine', { count: enabled.length });
  const nightLine =
    prefs.nightLook.mode === 'off'
      ? t('settings.root.nightOff')
      : t('settings.root.nightWindow', { from: prefs.nightLook.from, to: prefs.nightLook.to });
  const lookLine = t('settings.root.lookLine', {
    theme: t(`settings.look.theme.${prefs.theme}`),
    weight: t(`settings.look.weightUnits.${prefs.weightUnit}`),
    volume: t(`settings.look.volumeUnits.${prefs.volumeUnit}`),
  });

  const signOut = () => {
    if (pending > 0) router.push('/settings/sign-out' as Href);
    else void signOutNow();
  };

  return (
    <ModuleScreen title={t('tabs.settings')} isTabRoot right={<SyncStatusBadge />} testID="settings-screen">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.you.cardLabel', { name })}
        onPress={go('/settings/profile')}
        style={({ pressed }) => [
          styles.you,
          { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
        ]}
        testID="settings-you"
      >
        <Avatar name={name} color={me?.color ?? null} size={sizes.avatarLarge} />
        <View style={styles.youText}>
          <Text variant="heading">{name}</Text>
          <Text variant="caption" color="textMuted">
            {email ? t('settings.you.cardLine', { email }) : t('settings.you.cardLineNoEmail')}
          </Text>
        </View>
        <Icon name="chev" size={16} colorToken="textMuted" />
      </Pressable>

      <GroupedList label={t('settings.groups.family')}>
        <ListRow
          title={t('settings.family.title')}
          subtitle={familyLine}
          icon="family"
          onPress={go('/settings/family')}
          testID="settings-family"
        />
        <ListRow
          title={t('modules.settings.title')}
          subtitle={modulesLine}
          icon="modules"
          onPress={go('/settings/modules')}
          testID="open-modules-settings"
        />
      </GroupedList>

      <GroupedList label={t('settings.groups.yourDay')}>
        <ListRow
          title={t('settings.notifications.title')}
          subtitle={
            prefs.notifications.hideDetails
              ? t('settings.root.notificationsHidden')
              : t('settings.root.notificationsLine')
          }
          icon="bell"
          onPress={go('/settings/notifications')}
          testID="settings-notifications"
        />
        <ListRow
          title={t('settings.night.title')}
          subtitle={nightLine}
          icon="onDuty"
          onPress={go('/settings/night')}
          testID="settings-night"
        />
      </GroupedList>

      <GroupedList label={t('settings.groups.privacy')}>
        <ListRow
          title={t('settings.privacy.title')}
          subtitle={lockOn ? t('settings.root.lockOn') : t('settings.root.lockOff')}
          icon="shield"
          onPress={go('/settings/privacy')}
          testID="settings-privacy"
        />
      </GroupedList>

      <GroupedList label={t('settings.groups.app')}>
        <ListRow
          title={t('settings.look.title')}
          subtitle={lookLine}
          icon="palette"
          onPress={go('/settings/appearance')}
          testID="settings-appearance"
        />
        <ListRow
          title={t('settings.about.title')}
          icon="help"
          onPress={go('/settings/about')}
          testID="settings-about"
        />
        {__DEV__ ? (
          <ListRow title={t('debug.open')} icon="settings" onPress={go('/debug')} testID="settings-debug" />
        ) : null}
      </GroupedList>

      <GroupedList>
        <ListRow
          title={t('settings.root.signOut')}
          icon="signOut"
          variant="danger"
          chevron={false}
          onPress={signOut}
          testID="settings-sign-out"
        />
      </GroupedList>
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  you: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  youText: { flex: 1, gap: spacing.xxs },
});
