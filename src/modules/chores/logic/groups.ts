// The Chores screen's list (D11, ourfold-home.html "Chores"), pure: the "Whose" filter, the groups Overdue ·
// Today · This week · Done, and the counts for the title line ("3 for you today") and the Home row.
//   * Overdue, Today and Any time come from the plan (logic/occurrences: a missed repeat is one row, never a pile).
//   * This week is the next WEEK_AHEAD days; anything after that is Later, so no chore is ever out of sight.
//   * Done holds today's closed occurrences (ticked or skipped) and anything else closed today, such as an overdue
//     chore ticked this morning, most recent first.
import { addDays, localDateOf, parseInstant, type CalendarDate, type TimeZoneId } from '@/core/time';

import { occurrenceKey, type ClosedOccurrence } from './completion';
import type { ChorePlan, ChoreSchedule, DueChore } from './occurrences';

/** The days after today that count as "This week". */
export const WEEK_AHEAD = 6;

/** "Whose" chip: everyone's, one member's (their user id: "Mine" is the viewer's), or the ones for anyone. */
export const WHOSE_ALL = 'all';
export const WHOSE_ANYONE = 'anyone';
export type Whose = string;

export interface AssignableChore extends ChoreSchedule {
  assigneeUserId: string | null;
}

export function matchesWhose(chore: AssignableChore, whose: Whose): boolean {
  if (whose === WHOSE_ALL) return true;
  if (whose === WHOSE_ANYONE) return chore.assigneeUserId === null;
  return chore.assigneeUserId === whose;
}

export interface ChoreGroups<C extends ChoreSchedule> {
  overdue: DueChore<C>[];
  today: DueChore<C>[];
  week: DueChore<C>[];
  later: DueChore<C>[];
  anytime: DueChore<C>[];
  done: DueChore<C>[];
}

export const GROUP_ORDER = ['overdue', 'today', 'week', 'later', 'anytime', 'done'] as const;
export type GroupKey = (typeof GROUP_ORDER)[number];

function closedOn(fact: ClosedOccurrence | undefined, tz: TimeZoneId): CalendarDate | null {
  const at = fact?.at ? parseInstant(fact.at) : null;
  return at === null ? null : localDateOf(at, tz);
}

export function groupChores<C extends AssignableChore>(
  plan: ChorePlan<C>,
  chores: readonly C[],
  closed: ReadonlyMap<string, ClosedOccurrence>,
  whose: Whose,
  today: CalendarDate,
  tz: TimeZoneId,
): ChoreGroups<C> {
  const keep = (entry: DueChore<C>) => matchesWhose(entry.chore, whose);
  const key = (entry: DueChore<C>) => occurrenceKey(entry.chore.id, entry.date);
  const closedToday = (entry: DueChore<C>) => closedOn(closed.get(key(entry)), tz) === today;
  const weekEnd = addDays(today, WEEK_AHEAD);

  const groups: ChoreGroups<C> = { overdue: [], today: [], week: [], later: [], anytime: [], done: [] };
  groups.overdue = plan.overdue.filter(keep);
  for (const entry of plan.today.filter(keep)) (entry.done ? groups.done : groups.today).push(entry);
  for (const entry of plan.upcoming.filter(keep)) {
    if (entry.done && closedToday(entry)) groups.done.push(entry);
    else (entry.date <= weekEnd ? groups.week : groups.later).push(entry);
  }
  groups.anytime = plan.anytime.filter(keep);

  // Closed today but no longer in the plan: an overdue chore just ticked, an "any time" chore, a one-off.
  const shown = new Set(GROUP_ORDER.flatMap((group) => groups[group].map(key)));
  const byId = new Map(chores.map((chore) => [chore.id, chore]));
  for (const [occurrence, fact] of closed) {
    const chore = byId.get(fact.choreId);
    if (!chore || shown.has(occurrence) || closedOn(fact, tz) !== today) continue;
    const entry: DueChore<C> = { chore, date: fact.date, done: true };
    if (keep(entry)) groups.done.push(entry);
  }
  // Most recently closed first, so what you just ticked is at the top of Done.
  const at = (entry: DueChore<C>) => closed.get(key(entry))?.at ?? '';
  groups.done.sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0));
  return groups;
}

/** Open occurrences due today or overdue. */
function openNow<C extends ChoreSchedule>(plan: ChorePlan<C>): DueChore<C>[] {
  return [...plan.overdue, ...plan.today.filter((entry) => !entry.done)];
}

/** The title line's number: open chores for this person, due today or overdue ("3 for you today"). */
export function countForYou<C extends AssignableChore>(plan: ChorePlan<C>, userId: string): number {
  return openNow(plan).filter((entry) => entry.chore.assigneeUserId === userId).length;
}

export interface HomeCounts {
  /** Overdue chores that are yours or anyone's (the partner's own aren't yours to chase). */
  overdue: number;
  /** Open chores due today, everyone's. */
  today: number;
  /** Open chores for you, due today or overdue. */
  mine: number;
}

/** The Home row's numbers: "1 overdue · 3 today", "3 today · 1 yours" or "Nothing due today". */
export function homeCounts<C extends AssignableChore>(plan: ChorePlan<C>, userId: string): HomeCounts {
  return {
    overdue: plan.overdue.filter(
      (entry) => entry.chore.assigneeUserId === null || entry.chore.assigneeUserId === userId,
    ).length,
    today: plan.today.filter((entry) => !entry.done).length,
    mine: countForYou(plan, userId),
  };
}

/** "Skip this time" (D11) is for a repeating chore's open occurrence: overdue, or due today. */
export function canSkip(entry: DueChore<ChoreSchedule>, today: CalendarDate): boolean {
  return entry.chore.rrule !== null && !entry.done && entry.date <= today;
}
