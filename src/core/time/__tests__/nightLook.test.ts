// The night look's rule (D9): the wall-clock night window in the family's zone, across zones and DST nights, and
// the duty override Phase 12 will use.
import * as fc from 'fast-check';

import {
  DEFAULT_NIGHT_LOOK,
  inNightWindow,
  instant,
  instantFromMillis,
  shouldShowNightLook,
  timeZoneId,
  wallTime,
  type NightLookPrefs,
} from '../index';

const show = (iso: string, zone: string, prefs: NightLookPrefs = DEFAULT_NIGHT_LOOK, onDuty: boolean | null = null) =>
  shouldShowNightLook({ now: instant(iso), tz: timeZoneId(zone), prefs, onDuty });

describe('shouldShowNightLook (default 22:00–06:00)', () => {
  const cases: [string, string, boolean][] = [
    // Bucharest in winter (UTC+2): the edges, 03:00, noon
    ['Europe/Bucharest', '2026-12-01T19:59:00Z', false], // 21:59
    ['Europe/Bucharest', '2026-12-01T20:00:00Z', true], // 22:00
    ['Europe/Bucharest', '2026-12-01T22:00:00Z', true], // 00:00
    ['Europe/Bucharest', '2026-12-02T01:00:00Z', true], // 03:00
    ['Europe/Bucharest', '2026-12-02T03:59:00Z', true], // 05:59
    ['Europe/Bucharest', '2026-12-02T04:00:00Z', false], // 06:00
    ['Europe/Bucharest', '2026-12-02T10:00:00Z', false], // 12:00
    // UTC
    ['UTC', '2026-12-01T22:00:00Z', true],
    ['UTC', '2026-12-01T06:00:00Z', false],
    // Kolkata, half-hour offset (UTC+5:30)
    ['Asia/Kolkata', '2026-12-01T16:29:00Z', false], // 21:59
    ['Asia/Kolkata', '2026-12-01T16:30:00Z', true], // 22:00
    ['Asia/Kolkata', '2026-12-02T00:29:00Z', true], // 05:59
    ['Asia/Kolkata', '2026-12-02T00:30:00Z', false], // 06:00
    // Auckland in summer (UTC+13): the night spans two UTC dates differently
    ['Pacific/Auckland', '2026-12-01T09:00:00Z', true], // 22:00
    ['Pacific/Auckland', '2026-12-01T16:59:00Z', true], // 05:59
    ['Pacific/Auckland', '2026-12-01T17:00:00Z', false], // 06:00
    // New York, spring forward 2027-03-14 (02:00 → 03:00): still night on both sides of the jump
    ['America/New_York', '2027-03-14T06:59:00Z', true], // 01:59 EST
    ['America/New_York', '2027-03-14T07:00:00Z', true], // 03:00 EDT
    ['America/New_York', '2027-03-14T09:59:00Z', true], // 05:59 EDT
    ['America/New_York', '2027-03-14T10:00:00Z', false], // 06:00 EDT
    // New York, fall back 2026-11-01 (01:30 happens twice), and 06:00 by the new offset
    ['America/New_York', '2026-11-01T05:30:00Z', true], // 01:30 EDT
    ['America/New_York', '2026-11-01T06:30:00Z', true], // 01:30 EST
    ['America/New_York', '2026-11-01T10:59:00Z', true], // 05:59 EST
    ['America/New_York', '2026-11-01T11:00:00Z', false], // 06:00 EST
    // London, BST ends 2026-10-25 (01:00 → 01:00 again)
    ['Europe/London', '2026-10-25T00:30:00Z', true], // 01:30 BST
    ['Europe/London', '2026-10-25T01:30:00Z', true], // 01:30 GMT
    ['Europe/London', '2026-10-25T06:00:00Z', false], // 06:00 GMT
    ['Europe/London', '2026-10-24T21:00:00Z', true], // 22:00 BST
  ];
  it.each(cases)('%s at %s → %s', (zone, iso, expected) => {
    expect(show(iso, zone)).toBe(expected);
  });
});

describe('shouldShowNightLook options', () => {
  it('follows the duty rule when Night shifts plan tonight (Phase 12)', () => {
    expect(show('2026-12-02T10:00:00Z', 'Europe/Bucharest', DEFAULT_NIGHT_LOOK, true)).toBe(true); // noon, on duty
    expect(show('2026-12-02T01:00:00Z', 'Europe/Bucharest', DEFAULT_NIGHT_LOOK, false)).toBe(false); // 03:00, off
  });

  it('never opens by itself when the window is off', () => {
    expect(show('2026-12-02T01:00:00Z', 'Europe/Bucharest', { window: null })).toBe(false);
  });

  it('takes a window that does not cross midnight, and treats from = to as empty', () => {
    const afternoon = { window: { from: wallTime('13:00'), to: wallTime('15:00') } };
    expect(show('2026-12-02T11:00:00Z', 'Europe/Bucharest', afternoon)).toBe(true); // 13:00
    expect(show('2026-12-02T13:00:00Z', 'Europe/Bucharest', afternoon)).toBe(false); // 15:00
    const empty = { window: { from: wallTime('22:00'), to: wallTime('22:00') } };
    expect(show('2026-12-01T20:00:00Z', 'Europe/Bucharest', empty)).toBe(false);
  });

  it('a crossing window is the complement of the same window turned round', () => {
    const night = { from: wallTime('22:00'), to: wallTime('06:00') };
    const day = { from: wallTime('06:00'), to: wallTime('22:00') };
    const zones = ['UTC', 'Europe/Bucharest', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland'];
    fc.assert(
      fc.property(
        fc.integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2028, 0, 1) }),
        fc.constantFrom(...zones),
        (ms, zone) => {
          const now = instantFromMillis(ms);
          const tz = timeZoneId(zone);
          return inNightWindow(now, tz, night) !== inNightWindow(now, tz, day);
        },
      ),
    );
  });
});
