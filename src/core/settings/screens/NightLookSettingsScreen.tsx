// Settings › Night look (D12, ourfold-settings.html "night"): every night from–until (whole hours, on the family's
// wall clock), or off. "My shifts" comes with Night shifts (Phase 12). Only this person's phones change.
import { useTranslation } from '@/core/i18n';
import { usePrefs, useResolvedPrefs, type NightLookChoice } from '@/core/prefs';
import { ModuleScreen, Text } from '@/ui';

import { HourStepper, SettingChoice } from '../components';

export default function NightLookSettingsScreen() {
  const { t } = useTranslation();
  const { setPrefs } = usePrefs();
  const { nightLook } = useResolvedPrefs();
  const save = (patch: Partial<NightLookChoice>) => void setPrefs({ nightLook: { ...nightLook, ...patch } });
  const from = t('settings.night.from');
  const until = t('settings.night.until');

  return (
    <ModuleScreen
      title={t('settings.night.title')}
      subtitle={t('settings.night.subtitle')}
      isTabRoot={false}
      edges={['bottom']}
      testID="night-settings"
    >
      <SettingChoice
        label={t('settings.night.turnOn')}
        segments={[
          { value: 'window', label: t('settings.night.window') },
          { value: 'off', label: t('settings.night.off') },
        ]}
        value={nightLook.mode}
        onChange={(mode) => save({ mode })}
        testID="night-mode"
      />
      {nightLook.mode === 'window' ? (
        <>
          <HourStepper
            label={from}
            value={nightLook.from}
            onChange={(value) => save({ from: value })}
            lessLabel={t('settings.night.earlier', { label: from })}
            moreLabel={t('settings.night.later', { label: from })}
            testID="night-from"
          />
          <HourStepper
            label={until}
            value={nightLook.to}
            onChange={(value) => save({ to: value })}
            lessLabel={t('settings.night.earlier', { label: until })}
            moreLabel={t('settings.night.later', { label: until })}
            testID="night-to"
          />
        </>
      ) : null}
      <Text color="textMuted">
        {nightLook.mode === 'window' ? t('settings.night.windowHint') : t('settings.night.offHint')}
      </Text>
      <Text variant="caption" color="textMuted">
        {t('settings.night.shiftsLater')}
      </Text>
    </ModuleScreen>
  );
}
