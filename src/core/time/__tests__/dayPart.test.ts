// Today's time bands (D5): edges of every band in the 6 test zones, DST nights, and Sunday evening.
import {
  calendarDate,
  dayPart,
  formatDayHeading,
  formatMonthHeading,
  instant,
  isSundayEvening,
  timeZoneId,
  type DayPart,
} from '../index';

const at = (iso: string) => instant(iso);

describe('dayPart', () => {
  const cases: [string, string, DayPart][] = [
    // UTC: every edge (a band includes its start, excludes its end)
    ['UTC', '2027-03-14T05:59:00Z', 'night'],
    ['UTC', '2027-03-14T06:00:00Z', 'morning'],
    ['UTC', '2027-03-14T10:59:00Z', 'morning'],
    ['UTC', '2027-03-14T11:00:00Z', 'day'],
    ['UTC', '2027-03-14T17:59:00Z', 'day'],
    ['UTC', '2027-03-14T18:00:00Z', 'evening'],
    ['UTC', '2027-03-14T21:59:00Z', 'evening'],
    ['UTC', '2027-03-14T22:00:00Z', 'night'],
    ['UTC', '2027-03-15T00:00:00Z', 'night'],
    // Bucharest springs forward on 28 March 2027 at 03:00 → 04:00
    ['Europe/Bucharest', '2027-03-28T00:30:00Z', 'night'], // 02:30 EET
    ['Europe/Bucharest', '2027-03-28T01:30:00Z', 'night'], // 04:30 EEST
    ['Europe/Bucharest', '2027-03-28T02:59:00Z', 'night'], // 05:59
    ['Europe/Bucharest', '2027-03-28T03:00:00Z', 'morning'], // 06:00
    // New York falls back on 7 November 2027: 01:30 happens twice
    ['America/New_York', '2027-11-07T05:30:00Z', 'night'], // 01:30 EDT
    ['America/New_York', '2027-11-07T06:30:00Z', 'night'], // 01:30 EST
    ['America/New_York', '2027-11-07T10:59:00Z', 'night'], // 05:59 EST
    ['America/New_York', '2027-11-07T11:00:00Z', 'morning'], // 06:00 EST
    // Far from UTC, the band follows the local wall clock
    ['Australia/Sydney', '2027-03-14T21:00:00Z', 'morning'], // 15 March 08:00 AEDT
    ['Pacific/Kiritimati', '2027-03-14T07:59:00Z', 'evening'], // 21:59
    ['Pacific/Kiritimati', '2027-03-14T08:00:00Z', 'night'], // 22:00
    ['Pacific/Pago_Pago', '2027-03-14T22:00:00Z', 'day'], // 11:00
  ];

  it.each(cases)('%s at %s → %s', (zone, iso, expected) => {
    expect(dayPart(at(iso), timeZoneId(zone))).toBe(expected);
  });
});

describe('isSundayEvening', () => {
  const cases: [string, string, boolean][] = [
    ['UTC', '2027-03-14T16:59:00Z', false], // Sunday 16:59
    ['UTC', '2027-03-14T17:00:00Z', true],
    ['UTC', '2027-03-14T20:59:00Z', true],
    ['UTC', '2027-03-14T21:00:00Z', false],
    ['UTC', '2027-03-13T18:00:00Z', false], // Saturday
    ['Pacific/Kiritimati', '2027-03-14T03:00:00Z', true], // Sunday 17:00 there
    ['Pacific/Kiritimati', '2027-03-13T03:00:00Z', false], // Saturday 17:00 there
    ['Pacific/Pago_Pago', '2027-03-15T05:00:00Z', true], // still Sunday, 18:00 there
    ['Europe/Bucharest', '2027-03-28T15:00:00Z', true], // Sunday 18:00 EEST, after the jump
  ];

  it.each(cases)('%s at %s → %s', (zone, iso, expected) => {
    expect(isSundayEvening(at(iso), timeZoneId(zone))).toBe(expected);
  });
});

it('formatDayHeading names the weekday and the month in full', () => {
  expect(formatDayHeading(calendarDate('2026-12-04'), 'en-US')).toBe('Friday, December 4');
  expect(formatDayHeading(calendarDate('2026-12-04'), 'en-GB')).toBe('Friday 4 December');
});

it('formatMonthHeading names the month, with the year when asked, whatever the device zone', () => {
  expect(formatMonthHeading(calendarDate('2026-12-01'), false, 'en-US')).toBe('December');
  expect(formatMonthHeading(calendarDate('2025-01-01'), true, 'en-US')).toBe('January 2025');
  expect(formatMonthHeading(calendarDate('2028-02-29'), true, 'en-GB')).toBe('February 2028');
});
