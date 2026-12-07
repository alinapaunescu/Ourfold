// The partner messages of D7 (ourfold-calendar.html "Notification wording") as Today cards. Since D16 the server
// also pushes them to the other phone (supabase/functions/notify-family, same wording); the cards stay as the
// in-app record. Never local notifications: those can't reach the other phone (G10). Pure and tested.
//   * "Sam asked you: Buy nappies · today by 18:00": for the doer, a task someone else gave them that nobody has
//     ticked yet (a one-off until it's done, a repeating task until its first tick).
//   * "Alex finished Buy nappies": for the creator who asked to be told, when someone else ticks it today.
//   * "Buy nappies isn't done yet. It's Alex's.": for the creator who set "If it's not done by …", once that time
//     has passed today (or the task is overdue) and it's still open.
import type { TodayRank } from '@/core/modules';
import {
  combineLocal,
  compareInstants,
  instantToLocal,
  localDateOf,
  localToInstant,
  parseInstant,
  wallTimeToMinutes,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
  type WallTime,
} from '@/core/time';

import type { ChorePlan, ChoreSchedule, DueChore } from './occurrences';

export interface AskedChore extends ChoreSchedule {
  title: string;
  assigneeUserId: string | null;
  assignedBy: string | null;
  createdBy: string | null;
  notifyWhenDone: boolean;
  notifyIfNotDoneBy: WallTime | null;
  dueTime: WallTime | null;
}

function entriesOf<C extends ChoreSchedule>(plan: ChorePlan<C>): DueChore<C>[] {
  return [...plan.overdue, ...plan.today, ...plan.upcoming, ...plan.anytime];
}

/** Whether someone else gave this user the task. */
export function isAskedOf(chore: AskedChore, userId: string): boolean {
  return chore.assigneeUserId === userId && chore.assignedBy !== null && chore.assignedBy !== userId;
}

/** Tasks others gave this user that nobody has ticked yet, soonest first (one entry per task). */
export function askedOfMe<C extends AskedChore>(
  plan: ChorePlan<C>,
  everDone: ReadonlySet<string>,
  userId: string,
): DueChore<C>[] {
  const seen = new Set<string>();
  const out: DueChore<C>[] = [];
  for (const entry of entriesOf(plan)) {
    if (entry.done || seen.has(entry.chore.id)) continue;
    if (!isAskedOf(entry.chore, userId) || everDone.has(entry.chore.id)) continue;
    seen.add(entry.chore.id);
    out.push(entry);
  }
  return out;
}

/** When a task is due: its day at its due time, or null without a time. */
export function dueInstant(chore: Pick<AskedChore, 'dueTime'>, date: CalendarDate, tz: TimeZoneId): Instant | null {
  return chore.dueTime === null ? null : localToInstant(combineLocal(date, chore.dueTime), tz);
}

/** "Sam asked you" is something that needs you (tier 2), soonest due first. */
export function askedRank<C extends AskedChore>(
  asked: readonly DueChore<C>[],
  tz: TimeZoneId,
): TodayRank | null {
  if (asked.length === 0) return null;
  let soonest: Instant | undefined;
  for (const entry of asked) {
    const due = dueInstant(entry.chore, entry.date, tz);
    if (due !== null && (soonest === undefined || compareInstants(due, soonest) < 0)) soonest = due;
  }
  return soonest === undefined ? { tier: 2 } : { tier: 2, soonest };
}

export interface CompletionFact {
  chore_id: string;
  completed_by: string;
  completed_at: string;
}

export type AskLine<C> =
  | { kind: 'finished'; chore: C; by: string }
  | { kind: 'late'; chore: C; doer: string | null };

/** The creator's lines: finished today by someone else, or still open past "not done by". */
export function creatorLines<C extends AskedChore>(
  chores: readonly C[],
  plan: ChorePlan<C>,
  completions: readonly CompletionFact[],
  userId: string,
  now: Instant,
  tz: TimeZoneId,
): AskLine<C>[] {
  const today = localDateOf(now, tz);
  const minutesNow = wallTimeToMinutes(instantToLocal(now, tz).time);
  const byId = new Map(chores.map((chore) => [chore.id, chore]));
  const lines: AskLine<C>[] = [];
  const finished = new Set<string>();

  for (const completion of completions) {
    const chore = byId.get(completion.chore_id);
    if (!chore || chore.createdBy !== userId || !chore.notifyWhenDone) continue;
    if (completion.completed_by === userId || finished.has(chore.id)) continue;
    const at = parseInstant(completion.completed_at);
    if (at === null || localDateOf(at, tz) !== today) continue;
    finished.add(chore.id);
    lines.push({ kind: 'finished', chore, by: completion.completed_by });
  }

  const late = new Set<string>();
  for (const entry of [...plan.overdue, ...plan.today]) {
    const { chore } = entry;
    if (entry.done || late.has(chore.id) || chore.createdBy !== userId) continue;
    if (chore.notifyIfNotDoneBy === null || chore.assigneeUserId === userId) continue;
    const overdue = entry.date < today;
    if (!overdue && minutesNow < wallTimeToMinutes(chore.notifyIfNotDoneBy)) continue;
    late.add(chore.id);
    lines.push({ kind: 'late', chore, doer: chore.assigneeUserId });
  }
  return lines;
}
