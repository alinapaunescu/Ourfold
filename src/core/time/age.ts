// Child age (execution_plan.md §8.3). Formulas are the plan's, not invented here:
//   chronological age   = days since birth
//   GA at birth         = 280 − (days from birth to due date)
//   preterm             = GA at birth < 259 days (37w0d)
//   age from due date   = days since the due date (negative before it); drives development windows
//   corrected age       = age from due date while preterm and chronologically < 730 days, else chronological;
//                         drives milestones and growth (AAP convention)
import { diffDays } from './calendarDate';
import type { CalendarDate } from './types';

export const FULL_TERM_DAYS = 280;
export const TERM_THRESHOLD_DAYS = 259; // 37w0d
export const CORRECTION_ENDS_AT_DAYS = 730; // corrected age is used until chronological day 730

export function chronologicalAgeDays(birth: CalendarDate, on: CalendarDate): number {
  return diffDays(birth, on);
}

export function gestationalAgeAtBirthDays(birth: CalendarDate, due: CalendarDate): number {
  return FULL_TERM_DAYS - diffDays(birth, due);
}

export function isPreterm(birth: CalendarDate, due: CalendarDate): boolean {
  return gestationalAgeAtBirthDays(birth, due) < TERM_THRESHOLD_DAYS;
}

export function ageFromDueDateDays(due: CalendarDate, on: CalendarDate): number {
  return diffDays(due, on);
}

export function correctedAgeDays(birth: CalendarDate, due: CalendarDate, on: CalendarDate): number {
  const chronological = chronologicalAgeDays(birth, on);
  if (isPreterm(birth, due) && chronological < CORRECTION_ENDS_AT_DAYS) {
    return ageFromDueDateDays(due, on);
  }
  return chronological;
}

/** The dates a `children` row may have: at least one is set (enforced by the database too). */
export type ChildDates = { birthDate: CalendarDate | null; dueDate: CalendarDate | null };

export type AgeBasis = 'due' | 'birth';

/** For development windows: always due-date based; falls back to birth date with a hint to add it. */
export type DevelopmentAge =
  | { kind: 'beforeDue'; daysUntilDue: number }
  | { kind: 'age'; days: number; basis: AgeBasis; dueDateMissing: boolean }
  | { kind: 'unknown' };

export function developmentAge(child: ChildDates, on: CalendarDate): DevelopmentAge {
  if (child.dueDate !== null) {
    const days = ageFromDueDateDays(child.dueDate, on);
    return days < 0
      ? { kind: 'beforeDue', daysUntilDue: -days }
      : { kind: 'age', days, basis: 'due', dueDateMissing: false };
  }
  if (child.birthDate !== null) {
    return {
      kind: 'age',
      days: chronologicalAgeDays(child.birthDate, on),
      basis: 'birth',
      dueDateMissing: true,
    };
  }
  return { kind: 'unknown' };
}

/** For milestones and growth: corrected age when it applies, otherwise chronological. */
export type MilestoneAge =
  { kind: 'notBorn' } | { kind: 'age'; days: number; corrected: boolean; dueDateMissing: boolean };

export function milestoneAge(child: ChildDates, on: CalendarDate): MilestoneAge {
  if (child.birthDate === null || diffDays(child.birthDate, on) < 0) return { kind: 'notBorn' };
  if (child.dueDate === null) {
    return {
      kind: 'age',
      days: chronologicalAgeDays(child.birthDate, on),
      corrected: false,
      dueDateMissing: true,
    };
  }
  const days = correctedAgeDays(child.birthDate, child.dueDate, on);
  return {
    kind: 'age',
    days,
    corrected: days !== chronologicalAgeDays(child.birthDate, on),
    dueDateMissing: false,
  };
}
