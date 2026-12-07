// Chores' live line on Home (D11 wording, ourfold-home.html): "1 overdue · 3 today", "3 today · 1 yours", "3 today"
// or "Nothing due today". Overdue counts yours and anyone's, not the partner's own. A fact, never a badge.
import { useTranslation } from '@/core/i18n';
import { useModuleContext, useToday } from '@/core/modules';

import { homeCounts } from '../logic/groups';
import { useChoresForDate } from '../repo';

export function useChoresHomeLine(): string | null {
  const { t } = useTranslation();
  const { userId } = useModuleContext();
  const today = useToday();
  const plan = useChoresForDate(today);
  if (plan.isLoading) return null;
  const { overdue, today: open, mine } = homeCounts(plan, userId);
  if (overdue > 0) return t('chores.home.overdue', { overdue, today: open });
  if (open > 0 && mine > 0) return t('chores.home.todayMine', { count: open, mine });
  if (open > 0) return t('chores.home.today', { count: open });
  return t('chores.home.nothing');
}
