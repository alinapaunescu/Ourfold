// The Baby screen (D8): the pinned tab, or /infant from Home (one component, G13), on the shared ModuleScreen
// pattern. The header is the baby's name (both names for twins) with the age, corrected too when born early, and
// the date. From Home the app's header keeps the back button. The "Night" button joins in D9 (G10).
import { useTranslation } from '@/core/i18n';
import { useIsTabRoot, useToday } from '@/core/modules';
import { formatChildAge, formatDayHeading } from '@/core/time';
import { ModuleScreen } from '@/ui';

import { InfantPanel } from '../components/InfantPanel';
import { useInfantChildren } from '../components/useInfantChildren';

export default function InfantScreen() {
  const { t } = useTranslation();
  const isTabRoot = useIsTabRoot();
  const today = useToday();
  const { children, selected } = useInfantChildren();

  const [first, second] = children;
  const title =
    children.length === 2 && first && second
      ? t('infant.children.and', { first: first.name, second: second.name })
      : (selected?.name ?? t('infant.name'));
  const age = selected ? formatChildAge(selected, today, (key, options) => t(key, options)) : '';
  const date = formatDayHeading(today);

  return (
    <ModuleScreen
      title={title}
      subtitle={age ? t('infant.header.line', { age, date }) : date}
      isTabRoot={isTabRoot}
      edges={isTabRoot ? ['top'] : ['bottom']}
      testID="infant-screen"
    >
      <InfantPanel />
    </ModuleScreen>
  );
}
