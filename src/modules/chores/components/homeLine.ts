// Chores' live line on Home: "1 overdue · 3 today", "3 today" or "Nothing due today". A fact, never a badge.
import { useTranslation } from '@/core/i18n';
import { useToday } from '@/core/modules';

import { summarize } from '../logic/occurrences';
import { useChoresForDate } from '../repo';

export function useChoresHomeLine(): string | null {
  const { t } = useTranslation();
  const today = useToday();
  const plan = useChoresForDate(today);
  if (plan.isLoading) return null;
  const { overdue, open } = summarize(plan);
  if (overdue > 0) return t('chores.home.overdue', { overdue, today: open });
  if (open > 0) return t('chores.home.today', { count: open });
  return t('chores.home.nothing');
}
