// Human-readable time text. Every string comes from en.json through `t` (R15); this file only decides
// which key and numbers to use. Pass the `t` from useTranslation() (or i18n.t).
import { ageFromDueDateDays, milestoneAge, type ChildDates } from './age';
import { diffDays, wholeMonthsBetween } from './calendarDate';
import { weeksAndDays } from './pregnancy';
import type { CalendarDate, Instant } from './types';
import { durationMinutes } from './zones';

/** Matches i18next's `t` (pass `t` from useTranslation() or `i18n.t` directly). Options are always sent. */
export type Translate = (key: string, options: Record<string, unknown>) => string;

/** "just now", "5 min ago", "3 h ago", "2 days ago", or "in 10 min" etc. for future instants. */
export function formatRelative(value: Instant, now: Instant, t: Translate): string {
  const minutes = durationMinutes(value, now); // positive = in the past
  const abs = Math.abs(minutes);
  if (abs < 1) return t('time.relative.justNow', {});
  const past = minutes > 0;
  if (abs < 60)
    return t(past ? 'time.relative.minutesAgo' : 'time.relative.inMinutes', { count: abs });
  if (abs < 1440) {
    return t(past ? 'time.relative.hoursAgo' : 'time.relative.inHours', {
      count: Math.floor(abs / 60),
    });
  }
  return t(past ? 'time.relative.daysAgo' : 'time.relative.inDays', {
    count: Math.floor(abs / 1440),
  });
}

/** 45 → "45 min", 90 → "1 h 30 min", 120 → "2 h". Negative values are treated as 0. */
export function formatDuration(minutes: number, t: Translate): string {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return t('time.duration.minutes', { minutes: rest });
  if (rest === 0) return t('time.duration.hours', { hours });
  return t('time.duration.hoursMinutes', { hours, minutes: rest });
}

/**
 * Age counted from `start` (birth date, or the due date for corrected age) to `on`:
 * days under 2 weeks, weeks under 13 weeks, months under 2 years, then years and months.
 * These thresholds are a display convention only.
 */
export function formatAge(start: CalendarDate, on: CalendarDate, t: Translate, old = true): string {
  const group = old ? 'time.age' : 'time.ageShort';
  const days = diffDays(start, on);
  if (days < 14) return t(`${group}.days`, { count: Math.max(0, days) });
  if (days < 91) return t(`${group}.weeks`, { count: Math.floor(days / 7) });
  const months = wholeMonthsBetween(start, on);
  if (months < 24) return t(`${group}.months`, { count: months });
  const years = Math.floor(months / 12);
  const extraMonths = months - years * 12;
  if (extraMonths === 0) return t(`${group}.years`, { count: years });
  return t(`${group}.yearsMonths`, {
    years: t('time.unit.years', { count: years }),
    months: t('time.unit.months', { count: extraMonths }),
  });
}

/**
 * A baby's age for a header. Born early (more than 3 weeks before the due date, the age.ts rule) and under two:
 * both ages, "10 weeks · 6 weeks corrected", or "3 weeks · 2 weeks until due date" before the due date.
 * Otherwise "10 weeks old". Empty before the birth.
 */
export function formatChildAge(child: ChildDates, on: CalendarDate, t: Translate): string {
  const age = milestoneAge(child, on);
  if (age.kind === 'notBorn' || child.birthDate === null) return '';
  if (!age.corrected || child.dueDate === null) return formatAge(child.birthDate, on, t);
  const chronological = formatAge(child.birthDate, on, t, false);
  const sinceDue = ageFromDueDateDays(child.dueDate, on);
  if (sinceDue < 0) {
    return t('time.ageShort.beforeDue', { age: chronological, due: formatUntilDue(-sinceDue, t) });
  }
  return t('time.ageShort.corrected', {
    age: chronological,
    corrected: formatAge(child.dueDate, on, t, false),
  });
}

/** Before the due date: "5 days until due date" under a week, otherwise "3 weeks until due date". */
export function formatUntilDue(daysUntilDue: number, t: Translate): string {
  if (daysUntilDue < 7) return t('time.due.daysUntil', { count: daysUntilDue });
  return t('time.due.weeksUntil', { count: Math.floor(daysUntilDue / 7) });
}

/** Gestational age as "28w 4d". */
export function formatGestationalAge(gestationalDays: number, t: Translate): string {
  return t('time.pregnancy.weeksDays', weeksAndDays(gestationalDays));
}

/** "3 days past due date". */
export function formatDaysPastDue(days: number, t: Translate): string {
  return t('time.pregnancy.daysPastDue', { count: days });
}
