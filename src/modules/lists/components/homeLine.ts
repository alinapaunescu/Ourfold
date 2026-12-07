// Lists' live line on Home: the shopping list first (else the first list) and what's left on it, e.g.
// "Shopping · 4 to get", or "Shopping · all done". A fact, never a badge.
import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';

import { useLists } from '../repo';

export function useListsHomeLine(): string | null {
  const { t } = useTranslation();
  const { familyId } = useModuleContext();
  const { rows, isLoading } = useLists(familyId);
  if (isLoading) return null;
  const list = rows.find((l) => l.kind === 'shopping') ?? rows[0];
  if (!list) return t('lists.home.none');
  if (list.open_count === 0) return t('lists.home.allDone', { name: list.name });
  return t(`lists.home.${list.kind}`, { name: list.name, count: list.open_count });
}
