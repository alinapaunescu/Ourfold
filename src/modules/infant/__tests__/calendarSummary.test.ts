// D7: the baby's daily summary line in the calendar's Day view ("6 feeds · 5 diapers"), per baby and local day.
import { calendarDate, instant, timeZoneId } from '@/core/time';

import { daySummaries, summaryText } from '../components/calendarSummary';
import { bottle, CHILD, diaper, sleep, TWIN } from './fixtures';

const BUCHAREST = timeZoneId('Europe/Bucharest');
const NOW = instant('2026-12-05T20:00:00Z');

describe('daySummaries', () => {
  it('counts feeds and diapers per local day, leaving out days with neither', () => {
    const events = [
      bottle('2026-12-04T06:00:00Z', 90),
      bottle('2026-12-04T21:30:00Z', 90), // 23:30 in Bucharest: still the 4th
      bottle('2026-12-04T22:30:00Z', 90), // 00:30 on the 5th
      diaper('2026-12-04T08:00:00Z', 'both'),
      diaper('2026-12-04T12:00:00Z', 'wet'),
      sleep('2026-12-03T10:00:00Z', '2026-12-03T11:00:00Z'), // a sleep alone makes no line
      bottle('2026-12-04T09:00:00Z', 60, { childId: TWIN }),
    ];
    expect(
      daySummaries(events, [CHILD, TWIN], calendarDate('2026-12-03'), calendarDate('2026-12-05'), BUCHAREST, NOW),
    ).toEqual([
      { childId: CHILD, date: '2026-12-04', feeds: 2, diapers: 2 },
      { childId: CHILD, date: '2026-12-05', feeds: 1, diapers: 0 },
      { childId: TWIN, date: '2026-12-04', feeds: 1, diapers: 0 },
    ]);
  });

  it('an empty or reversed range has none', () => {
    expect(daySummaries([bottle('2026-12-04T06:00:00Z', 90)], [CHILD], calendarDate('2026-12-05'), calendarDate('2026-12-04'), BUCHAREST, NOW)).toEqual([]);
  });

  it('reads as one line', () => {
    expect(summaryText({ childId: CHILD, date: calendarDate('2026-12-04'), feeds: 6, diapers: 5 })).toBe('6 feeds · 5 diapers');
    expect(summaryText({ childId: CHILD, date: calendarDate('2026-12-04'), feeds: 1, diapers: 0 })).toBe('1 feed');
  });
});
