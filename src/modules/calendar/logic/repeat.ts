// The event editor's repeat choices ↔ the stored RRULE (no DTSTART inside: the start is dtstart_local or
// start_date, §8.6). Like Household's (modules can't share code, R11), plus yearly.
// Rules the editor didn't write (or can't show) come back as 'custom' and are kept unchanged.
import { isoWeekday, type CalendarDate } from '@/core/time';

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export type Repeat =
  | { kind: 'none' }
  | { kind: 'daily' }
  | { kind: 'weekly'; days: readonly Weekday[] }
  | { kind: 'monthly' }
  | { kind: 'yearly' }
  | { kind: 'custom'; rrule: string };

export type RepeatKind = Repeat['kind'];

const BYDAY: Record<Weekday, string> = { 1: 'MO', 2: 'TU', 3: 'WE', 4: 'TH', 5: 'FR', 6: 'SA', 7: 'SU' };
const FROM_BYDAY = new Map<string, Weekday>(WEEKDAYS.map((day) => [BYDAY[day], day]));

function toWeekday(n: number): Weekday {
  return WEEKDAYS.find((day) => day === n) ?? 1;
}

/**
 * The RRULE for a repeat choice, or null for a one-off event. Weekly with no days picked repeats on the start
 * date's weekday. Monthly repeats on the start date's day of the month (the 29th–31st skip short months, which
 * is RFC 5545 behaviour, documented in core/time/recurrence.ts).
 */
export function repeatToRrule(repeat: Repeat, startDate: CalendarDate): string | null {
  switch (repeat.kind) {
    case 'none':
      return null;
    case 'daily':
      return 'FREQ=DAILY';
    case 'weekly': {
      const days = repeat.days.length > 0 ? repeat.days : [toWeekday(isoWeekday(startDate))];
      const sorted = [...new Set(days)].sort((a, b) => a - b);
      return `FREQ=WEEKLY;BYDAY=${sorted.map((day) => BYDAY[day]).join(',')}`;
    }
    case 'monthly':
      return 'FREQ=MONTHLY';
    case 'yearly':
      return 'FREQ=YEARLY';
    case 'custom':
      return repeat.rrule;
  }
}

function parts(rrule: string): Map<string, string> | null {
  const map = new Map<string, string>();
  for (const part of rrule.split(';')) {
    const [key, value, ...rest] = part.split('=');
    if (!key || value === undefined || rest.length > 0 || map.has(key.toUpperCase())) return null;
    map.set(key.toUpperCase(), value.toUpperCase());
  }
  return map;
}

/** The editor's choice for a stored rule. */
export function rruleToRepeat(rrule: string | null): Repeat {
  if (rrule === null) return { kind: 'none' };
  const map = parts(rrule.trim());
  const custom: Repeat = { kind: 'custom', rrule };
  if (map === null) return custom;
  const freq = map.get('FREQ');
  if (map.size === 1 && freq === 'DAILY') return { kind: 'daily' };
  if (map.size === 1 && freq === 'MONTHLY') return { kind: 'monthly' };
  if (map.size === 1 && freq === 'YEARLY') return { kind: 'yearly' };
  const byday = map.get('BYDAY');
  if (map.size === 2 && freq === 'WEEKLY' && byday !== undefined) {
    const days: Weekday[] = [];
    for (const code of byday.split(',')) {
      const day = FROM_BYDAY.get(code);
      if (day === undefined) return custom;
      days.push(day);
    }
    return { kind: 'weekly', days: [...new Set(days)].sort((a, b) => a - b) };
  }
  return custom;
}
