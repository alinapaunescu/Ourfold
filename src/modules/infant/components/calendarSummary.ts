// Calendar contribution "Baby's day" (D7, ourfold-calendar.html): one line per baby per day with logs, "6 feeds ·
// 5 diapers", as a baby item marked `summary` (the Day view shows it; the Month dots and the List leave it out).
// Days are the viewer's local days, up to today. Counts only: nothing here interprets the numbers (R4).
import { i18n } from '@/core/i18n';
import { useModuleContext, useNow, MINUTE_MS, type CalendarItem, type CalendarRange } from '@/core/modules';
import {
  addDays,
  compareDates,
  diffDays,
  localDateOf,
  maxDate,
  minDate,
  startOfLocalDay,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { dailyTotals } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { useCareEvents } from '../repo';
import { eligibleChildren } from './useInfantChildren';

/** Summaries reach back at most this far (the Day view's own range is a week back). */
export const SUMMARY_DAYS = 31;

export interface SummaryLine {
  childId: string;
  date: CalendarDate;
  feeds: number;
  diapers: number;
}

/** Per baby and day in [from, to], the feeds and diapers logged (days with neither are left out). Pure. */
export function daySummaries(
  events: readonly CareEvent[],
  childIds: readonly string[],
  from: CalendarDate,
  to: CalendarDate,
  tz: TimeZoneId,
  now: Instant,
): SummaryLine[] {
  if (compareDates(from, to) > 0) return [];
  const lines: SummaryLine[] = [];
  for (const childId of childIds) {
    const own = events.filter((event) => event.childId === childId);
    const diapers = new Map<CalendarDate, number>();
    for (const event of own) {
      if (event.type !== 'diaper') continue;
      const date = localDateOf(event.startedAt, tz);
      diapers.set(date, (diapers.get(date) ?? 0) + 1);
    }
    for (const day of dailyTotals(own, from, to, tz, now)) {
      const count = diapers.get(day.date) ?? 0;
      if (day.feeds + count > 0) lines.push({ childId, date: day.date, feeds: day.feeds, diapers: count });
    }
  }
  return lines;
}

export function summaryText(line: SummaryLine): string {
  return [
    line.feeds > 0 ? i18n.t('infant.calendar.feeds', { count: line.feeds }) : null,
    line.diapers > 0 ? i18n.t('infant.calendar.diapers', { count: line.diapers }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function useBabySummaryItems(range: CalendarRange): CalendarItem[] {
  const { children, clock, timeZone } = useModuleContext();
  const now = useNow(MINUTE_MS);
  const today = clock.today(timeZone);
  const from = maxDate(range.from, addDays(today, -SUMMARY_DAYS));
  const to = minDate(range.to, today);
  // The React Compiler memoises these (manual memos here can't be preserved).
  const babies = eligibleChildren(children);
  const ids = babies.map((child) => child.id);
  const { rows } = useCareEvents(diffDays(from, to) < 0 ? [] : ids, startOfLocalDay(from, timeZone));
  const names = new Map(babies.map((child) => [child.id, child.name]));
  return daySummaries(rows, ids, from, to, timeZone, now).map((line): CalendarItem => {
    const text = summaryText(line);
    return {
      id: `${line.childId}:${line.date}`,
      moduleId: 'infant',
      kind: 'baby',
      summary: true,
      // With two babies each line says whose it is.
      title: ids.length > 1 ? `${names.get(line.childId) ?? ''}: ${text}` : text,
      date: line.date,
      allDay: true,
      href: '/infant/history',
    };
  });
}
