// The colour lock (D12, Settings › You): a colour another adult already wears can't be picked, so two people
// never share one on the calendar. Pure.
import type { Member } from '@/core/family/repo';

/** Colours worn by the other members, upper-cased, with the name to show under the locked swatch. */
export function takenColors(
  members: readonly Pick<Member, 'user_id' | 'display_name' | 'color'>[],
  myUserId: string,
): ReadonlyMap<string, string> {
  const taken = new Map<string, string>();
  for (const member of members) {
    if (member.user_id === myUserId || member.color === null) continue;
    const key = member.color.toUpperCase();
    if (!taken.has(key)) taken.set(key, member.display_name ?? '');
  }
  return taken;
}

/** Whether `color` can be picked: yours already, or nobody else's. */
export function canPickColor(color: string, taken: ReadonlyMap<string, string>): boolean {
  return !taken.has(color.toUpperCase());
}
