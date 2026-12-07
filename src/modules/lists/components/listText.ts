// The Lists module's words (D11, ourfold-home.html "Lists"): each kind's icon, what's left on a list ("4 to get",
// "2 of 6 packed"), the word for a ticked item ("In the basket", "Done", "Packed") and "Shared with Alex".
import { useTranslation } from '@/core/i18n';
import type { IconName } from '@/ui';

import type { FamilyList, ListKind } from '../repo';
import { useListMembers } from './members';

export const LIST_ICONS: Record<ListKind, IconName> = { shopping: 'cart', todo: 'todo', packing: 'bag' };

/** "Shared with Alex" (one other adult), "Shared with your family" (more), nothing when you're on your own. */
export function useSharedLine(): string | undefined {
  const { t } = useTranslation();
  const { others } = useListMembers();
  const [only] = others;
  if (others.length === 1 && only?.name) return t('lists.shared.with', { name: only.name });
  return others.length > 0 ? t('lists.shared.family') : undefined;
}

/** "4 to get", "3 to do", "2 of 6 packed", or "All done". */
export function useListCountLine(): (list: FamilyList) => string {
  const { t } = useTranslation();
  return (list) => {
    if (list.kind === 'packing') {
      return list.total_count === 0
        ? t('lists.lists.nothingYet')
        : t('lists.lists.packedOf', { done: list.total_count - list.open_count, count: list.total_count });
    }
    if (list.open_count === 0) return list.total_count === 0 ? t('lists.lists.nothingYet') : t('lists.lists.allDone');
    return t(`lists.left.${list.kind}`, { count: list.open_count });
  };
}
