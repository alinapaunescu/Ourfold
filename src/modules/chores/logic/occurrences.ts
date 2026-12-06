// When chores are due (pure; dates via @/core/time, recurrence via its expandDates, §8.6). Chores have calendar-
// date occurrences only. Three kinds:
//   * repeating: rrule + a start date (the date part of dtstart_local);
//   * one-off with a due date: a single occurrence on that date;
//   * "any time": a one-off without a due date. Its completion is keyed by its start date, so two parents
//     completing it still write the same row.
// Overdue rules (calm, never a pile-up): a one-off is overdue from the day after its due date until done. A
// repeating chore is overdue only when its latest occurrence in the last LOOKBACK_DAYS wasn't done and it isn't
// due again today (a daily chore missed yesterday just shows as due today).
import type { TodayRank } from '@/core/modules';
import {
  addDays,
  compareDates,
  expandDates,
  nextDateOccurrence,
  type CalendarDate,
  type DateSeries,
  type DayPart,
} from '@/core/time';

export const LOOKBACK_DAYS = 7;

export interface ChoreSchedule {
  id: string;
  rrule: string | null;
  /** Date part of dtstart_local. */
  startDate: CalendarDate;
  dueDate: CalendarDate | null;
  sortKey: string;
}

export type IsCompleted = (choreId: string, date: CalendarDate) => boolean;

export interface DueChore<C extends ChoreSchedule> {
  chore: C;
  /** The occurrence this entry stands for (the completion's occurrence_date). */
  date: CalendarDate;
  done: boolean;
}

export interface ChorePlan<C extends ChoreSchedule> {
  overdue: DueChore<C>[];
  today: DueChore<C>[];
  /** Each remaining chore's next occurrence after today. */
  upcoming: DueChore<C>[];
  /** Undone chores without a date. */
  anytime: DueChore<C>[];
}

/** The chore's recurrence series, or null for an "any time" chore. */
export function choreSeries(chore: ChoreSchedule): DateSeries | null {
  if (chore.rrule !== null) return { startDate: chore.startDate, rrule: chore.rrule };
  if (chore.dueDate !== null) return { startDate: chore.dueDate, rrule: null };
  return null;
}

function safely<T>(chore: ChoreSchedule, fallback: T, run: () => T): T {
  try {
    return run();
  } catch {
    console.warn('chore schedule invalid', chore.id);
    return fallback;
  }
}

/** Occurrence dates in [from, to] (inclusive). "Any time" chores have none. A broken rule yields none. */
export function occurrencesInRange(
  chore: ChoreSchedule,
  range: { from: CalendarDate; to: CalendarDate },
): CalendarDate[] {
  const series = choreSeries(chore);
  if (series === null) return [];
  return safely(chore, [], () => expandDates(series, range).map((occurrence) => occurrence.date));
}

function byDateThenOrder<C extends ChoreSchedule>(a: DueChore<C>, b: DueChore<C>): number {
  const byDate = compareDates(a.date, b.date);
  if (byDate !== 0) return byDate;
  if (a.chore.sortKey !== b.chore.sortKey) return a.chore.sortKey < b.chore.sortKey ? -1 : 1;
  return a.chore.id < b.chore.id ? -1 : a.chore.id > b.chore.id ? 1 : 0;
}

/** Sorts every chore into overdue / today / upcoming / any time for the given day. */
export function planChores<C extends ChoreSchedule>(
  chores: readonly C[],
  isCompleted: IsCompleted,
  today: CalendarDate,
): ChorePlan<C> {
  const plan: ChorePlan<C> = { overdue: [], today: [], upcoming: [], anytime: [] };
  const lookbackFrom = addDays(today, -LOOKBACK_DAYS);
  const yesterday = addDays(today, -1);

  for (const chore of chores) {
    const series = choreSeries(chore);
    if (series === null) {
      if (!isCompleted(chore.id, chore.startDate)) {
        plan.anytime.push({ chore, date: chore.startDate, done: false });
      }
      continue;
    }

    const entry = (date: CalendarDate): DueChore<C> => ({ chore, date, done: isCompleted(chore.id, date) });
    const dueToday = occurrencesInRange(chore, { from: today, to: today }).length > 0;
    if (dueToday) {
      plan.today.push(entry(today));
      continue;
    }

    const missed =
      series.rrule === null
        ? series.startDate < today
          ? series.startDate
          : undefined
        : occurrencesInRange(chore, { from: lookbackFrom, to: yesterday }).at(-1);
    if (missed !== undefined && !isCompleted(chore.id, missed)) {
      plan.overdue.push(entry(missed));
      continue;
    }

    const next = safely(chore, null, () => nextDateOccurrence(series, addDays(today, 1)));
    if (next !== null) plan.upcoming.push(entry(next));
  }

  plan.overdue.sort(byDateThenOrder);
  plan.today.sort(byDateThenOrder);
  plan.upcoming.sort(byDateThenOrder);
  plan.anytime.sort(byDateThenOrder);
  return plan;
}

export interface DueSummary {
  overdue: number;
  /** Due today and not done yet. */
  open: number;
  /** Due today and done. */
  done: number;
}

export function summarize<C extends ChoreSchedule>(plan: ChorePlan<C>): DueSummary {
  const done = plan.today.filter((entry) => entry.done).length;
  return { overdue: plan.overdue.length, open: plan.today.length - done, done };
}

/** Today has a card for your own chores and one for chores anyone can do; the partner's own chores stay off it. */
export type ChoreAudience = 'mine' | 'anyone';

/** The part of a plan that belongs on one of those cards. */
export function planFor<C extends ChoreSchedule & { assigneeUserId: string | null }>(
  plan: ChorePlan<C>,
  audience: ChoreAudience,
  userId: string,
  /** Chores shown elsewhere (D7: the "asked" card), left out. */
  except: ReadonlySet<string> = new Set(),
): ChorePlan<C> {
  const keep = (entry: DueChore<C>) =>
    !except.has(entry.chore.id) &&
    (audience === 'mine' ? entry.chore.assigneeUserId === userId : entry.chore.assigneeUserId === null);
  return {
    overdue: plan.overdue.filter(keep),
    today: plan.today.filter(keep),
    upcoming: plan.upcoming.filter(keep),
    anytime: plan.anytime.filter(keep),
  };
}

/**
 * Where a chores card stands on Today (D5 tiers). Your own: overdue needs you (2); due today needs you from 11:00
 * (2) and is coming up in the morning (3), since chores have a day but no time. Anyone's: good to know (4). A card
 * whose chores are all done stays at 4 for the day, so its Undo stays reachable; with nothing due it is hidden.
 */
export function dueTodayRank(summary: DueSummary, audience: ChoreAudience, part: DayPart): TodayRank | null {
  const open = summary.overdue + summary.open;
  if (audience === 'mine') {
    if (summary.overdue > 0) return { tier: 2 };
    if (summary.open > 0) return { tier: part === 'morning' ? 3 : 2 };
  } else if (open > 0) {
    return { tier: 4 };
  }
  return summary.done > 0 ? { tier: 4 } : null;
}
