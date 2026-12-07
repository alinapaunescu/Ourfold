// Settings › Privacy and security (D12, D13; ourfold-settings.html "privacy"): the promise card, then This phone:
// "Lock with Face ID" (iPhone) / "Lock with fingerprint or face" (Android), and once it's on, "Lock after" and
// "Night look opens without the lock". These live on this phone only (SecureStore), not in the synced prefs.
// Turning the lock on asks for a face or fingerprint first, so nobody locks themselves out with a sensor that
// doesn't work. Without one enrolled the switch is off and says why. What Ourfold stores, permissions, download and
// delete come with Phase 14, so their rows stay hidden (G10).
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { authenticate, LOCK_AFTER_MINUTES, lockSupport, useLockStore, type LockSupport } from '@/core/lock';
import { Card, GroupedList, Icon, ModuleScreen, Text } from '@/ui';

import { SettingChoice, SettingToggle } from '../components';

export default function PrivacyScreen() {
  const { t } = useTranslation();
  const settings = useLockStore((state) => state.settings);
  const setSettings = useLockStore((state) => state.setSettings);
  const [support, setSupport] = useState<LockSupport | null>(null);

  useEffect(() => {
    let active = true;
    void lockSupport().then((found) => {
      if (active) setSupport(found);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleLock = async (on: boolean) => {
    if (!on) {
      await setSettings({ enabled: false });
      return;
    }
    const { setAuthenticating } = useLockStore.getState();
    setAuthenticating(true);
    try {
      const result = await authenticate({ promptMessage: t('lock.prompt'), cancelLabel: t('common.cancel') });
      if (result === 'ok') await setSettings({ enabled: true });
    } finally {
      setAuthenticating(false);
    }
  };

  const ready = support === 'ready';
  const why = support !== null && support !== 'ready' ? t(`settings.privacy.why.${support}`) : null;

  return (
    <ModuleScreen title={t('settings.privacy.title')} isTabRoot={false} edges={['bottom']} testID="privacy-settings">
      <Card variant="quiet">
        <Icon name="shield" colorToken="primary" />
        <Text>{t('settings.privacy.promise')}</Text>
      </Card>
      <GroupedList label={t('settings.privacy.thisPhone')} testID="privacy-this-phone">
        <SettingToggle
          label={Platform.OS === 'ios' ? t('settings.privacy.lockIos') : t('settings.privacy.lockAndroid')}
          description={why ?? t('settings.privacy.lockHint')}
          value={settings.enabled}
          onValueChange={(on) => void toggleLock(on)}
          disabled={!ready && !settings.enabled}
          testID="lock-enabled"
        />
      </GroupedList>
      {settings.enabled ? (
        <SettingChoice
          label={t('settings.privacy.lockAfter')}
          segments={LOCK_AFTER_MINUTES.map((minutes) => ({
            value: String(minutes),
            label: t(`settings.privacy.after.${minutes}`),
          }))}
          value={String(settings.afterMinutes)}
          onChange={(value) => void setSettings({ afterMinutes: Number(value) as (typeof LOCK_AFTER_MINUTES)[number] })}
          testID="lock-after"
        />
      ) : null}
      {settings.enabled ? (
        <GroupedList>
          <SettingToggle
            label={t('settings.privacy.nightOpen')}
            description={t('settings.privacy.nightOpenHint')}
            value={settings.nightOpen}
            onValueChange={(nightOpen) => void setSettings({ nightOpen })}
            testID="lock-night-open"
          />
        </GroupedList>
      ) : null}
      <Text variant="caption" color="textMuted">
        {t('settings.privacy.onlyThisPhone')}
      </Text>
    </ModuleScreen>
  );
}
