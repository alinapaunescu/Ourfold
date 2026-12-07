// Settings › Appearance and units (D12, ourfold-settings.html "look"): the look (system, light, dark), weight and
// length (kg, cm / lb, in), bottles (ml / fl oz) and the first day of the week. Units are for display only: what is
// stored stays metric, and the partner keeps their own. Language, 24-hour time and text size follow the phone.
import { useTranslation } from '@/core/i18n';
import { usePrefs, useResolvedPrefs } from '@/core/prefs';
import { GroupedList, ListRow, ModuleScreen } from '@/ui';

import { SettingChoice } from '../components';

export default function AppearanceScreen() {
  const { t } = useTranslation();
  const { setPrefs } = usePrefs();
  const prefs = useResolvedPrefs();

  return (
    <ModuleScreen title={t('settings.look.title')} isTabRoot={false} edges={['bottom']} testID="appearance-settings">
      <SettingChoice
        label={t('settings.look.look')}
        segments={(['system', 'light', 'dark'] as const).map((value) => ({
          value,
          label: t(`settings.look.theme.${value}`),
        }))}
        value={prefs.theme}
        onChange={(theme) => void setPrefs({ theme })}
        testID="look-theme"
      />
      <SettingChoice
        label={t('settings.look.weight')}
        segments={(['kg', 'lb'] as const).map((value) => ({
          value,
          label: t(`settings.look.weightUnits.${value}`),
        }))}
        value={prefs.weightUnit}
        onChange={(weightUnit) => void setPrefs({ weightUnit })}
        testID="look-weight"
      />
      <SettingChoice
        label={t('settings.look.volume')}
        hint={t('settings.look.unitsHint')}
        segments={(['ml', 'oz'] as const).map((value) => ({
          value,
          label: t(`settings.look.volumeUnits.${value}`),
        }))}
        value={prefs.volumeUnit}
        onChange={(volumeUnit) => void setPrefs({ volumeUnit })}
        testID="look-volume"
      />
      <SettingChoice
        label={t('settings.look.week')}
        segments={(['mon', 'sun'] as const).map((value) => ({
          value,
          label: t(`settings.look.weekDays.${value}`),
        }))}
        value={prefs.weekStart}
        onChange={(weekStart) => void setPrefs({ weekStart })}
        testID="look-week"
      />
      <GroupedList>
        <ListRow title={t('settings.look.language')} subtitle={t('settings.look.followsPhone')} />
        <ListRow title={t('settings.look.clock')} subtitle={t('settings.look.followsPhone')} />
        <ListRow title={t('settings.look.textSize')} subtitle={t('settings.look.followsPhone')} />
      </GroupedList>
    </ModuleScreen>
  );
}
