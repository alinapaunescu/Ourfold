// Onboarding: pick a life stage before creating the family. The choice is applied once the new family has
// synced down (ModulesProvider). People joining a partner's family skip this: the family already has its modules.
import { useRouter } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { Screen, Text } from '@/ui';

import { PresetPicker } from '../components/PresetPicker';
import { usePresetStore } from '../presetStore';
import type { PresetId } from '../presets';

export default function LifeStageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const pendingPreset = usePresetStore((state) => state.pendingPreset);
  const setPendingPreset = usePresetStore((state) => state.setPendingPreset);

  const choose = (preset: PresetId) => {
    setPendingPreset(preset);
    router.push('/create-family');
  };

  return (
    <Screen>
      <Text variant="title">{t('modules.onboarding.title')}</Text>
      <Text color="textMuted">{t('modules.onboarding.intro')}</Text>
      <PresetPicker selected={pendingPreset} onSelect={choose} />
    </Screen>
  );
}
