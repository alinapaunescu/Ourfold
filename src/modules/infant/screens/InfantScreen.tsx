// The Baby screen: the pinned tab, or /infant from Home, the quick log and the Today card (one component, G13).
// D8 redesigns it.
import { useTranslation } from '@/core/i18n';
import { ModuleRootScreen } from '@/core/modules';

import { InfantPanel } from '../components/InfantPanel';

export default function InfantScreen() {
  const { t } = useTranslation();
  return (
    <ModuleRootScreen title={t('infant.name')} testID="infant-screen">
      <InfantPanel />
    </ModuleRootScreen>
  );
}
