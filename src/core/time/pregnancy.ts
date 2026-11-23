// Pregnancy dating (execution_plan.md §8.4). The offsets below are the plan's formulas:
//   LMP          → LMP + 280 + (cycle length − 28), cycle length 20–45 (default 28)
//   conception   → + 266
//   IVF day 5    → transfer + 261
//   IVF day 3    → transfer + 263
//   ultrasound / manual → as entered
// Gestational age = 280 − days until the due date. Trimesters: T1 ≤ 97 days (13w6d), T2 98–195, T3 ≥ 196.
import { addDays, diffDays } from './calendarDate';
import { FULL_TERM_DAYS } from './age';
import { TimeValueError, type CalendarDate } from './types';

export const DEFAULT_CYCLE_LENGTH = 28;
export const MIN_CYCLE_LENGTH = 20;
export const MAX_CYCLE_LENGTH = 45;
export const POST_TERM_DAYS = 294; // 42w0d
export const MAX_DAYS_AHEAD = 300;
export const MAX_DAYS_PAST = 30;

export type DueDateMethod =
  'lmp' | 'conception' | 'ivf_day3' | 'ivf_day5' | 'ultrasound' | 'manual';

export function dueDateFromLmp(
  lmp: CalendarDate,
  cycleLength: number = DEFAULT_CYCLE_LENGTH,
): CalendarDate {
  if (
    !Number.isInteger(cycleLength) ||
    cycleLength < MIN_CYCLE_LENGTH ||
    cycleLength > MAX_CYCLE_LENGTH
  ) {
    throw new TimeValueError('cycle length', String(cycleLength));
  }
  return addDays(lmp, FULL_TERM_DAYS + (cycleLength - DEFAULT_CYCLE_LENGTH));
}

export function dueDateFromConception(conception: CalendarDate): CalendarDate {
  return addDays(conception, 266);
}

export function dueDateFromIvfTransfer(transfer: CalendarDate, embryoDay: 3 | 5): CalendarDate {
  return addDays(transfer, embryoDay === 5 ? 261 : 263);
}

/** One entry point for the pregnancy form. `input` is the date the method asks for. */
export function dueDateFor(
  method: DueDateMethod,
  input: CalendarDate,
  cycleLength: number = DEFAULT_CYCLE_LENGTH,
): CalendarDate {
  switch (method) {
    case 'lmp':
      return dueDateFromLmp(input, cycleLength);
    case 'conception':
      return dueDateFromConception(input);
    case 'ivf_day3':
      return dueDateFromIvfTransfer(input, 3);
    case 'ivf_day5':
      return dueDateFromIvfTransfer(input, 5);
    case 'ultrasound':
    case 'manual':
      return input;
  }
}

export function gestationalAgeDays(due: CalendarDate, on: CalendarDate): number {
  return FULL_TERM_DAYS - diffDays(on, due);
}

/** 200 → { weeks: 28, days: 4 }, shown as "28w 4d". */
export function weeksAndDays(gestationalDays: number): { weeks: number; days: number } {
  const weeks = Math.floor(gestationalDays / 7);
  return { weeks, days: gestationalDays - weeks * 7 };
}

export function trimester(gestationalDays: number): 1 | 2 | 3 {
  if (gestationalDays <= 97) return 1;
  if (gestationalDays <= 195) return 2;
  return 3;
}

export type PregnancyProgress = {
  gestationalDays: number;
  weeks: number;
  days: number;
  trimester: 1 | 2 | 3;
  /** > 0 once the due date has passed: "{n} days past due date". */
  daysPastDue: number;
  /** 42w0d or later: calm wording plus a nudge to talk to the care provider. */
  postTerm: boolean;
};

export function pregnancyProgress(due: CalendarDate, on: CalendarDate): PregnancyProgress {
  const ga = gestationalAgeDays(due, on);
  return {
    gestationalDays: ga,
    ...weeksAndDays(ga),
    trimester: trimester(ga),
    daysPastDue: Math.max(0, ga - FULL_TERM_DAYS),
    postTerm: ga >= POST_TERM_DAYS,
  };
}

export type DueDateCheck = 'ok' | 'too_far_ahead' | 'too_far_past';

/** For an active pregnancy: due dates > 300 days ahead or > 30 days ago are rejected. */
export function checkDueDate(due: CalendarDate, today: CalendarDate): DueDateCheck {
  const ahead = diffDays(today, due);
  if (ahead > MAX_DAYS_AHEAD) return 'too_far_ahead';
  if (ahead < -MAX_DAYS_PAST) return 'too_far_past';
  return 'ok';
}
