// Phase 7 acceptance: summary logic, including a sleep across midnight and DST nights, in the viewer's zone.
import * as fc from 'fast-check';

import {
  addDays,
  calendarDate,
  instant,
  instantFromMillis,
  instantToMillis,
  localDateOf,
  timeZoneId,
} from '@/core/time';

import {
  dailyTotals,
  dayTotals,
  durationOf,
  isFeed,
  lastFeed,
  lastSide,
  medicationStatus,
  minutesSinceLastFeed,
  suggestedNextSide,
  wakeState,
} from '../logic/summaries';
import { bottle, care, diaper, sleep } from './fixtures';

const BUCHAREST = timeZoneId('Europe/Bucharest');
const NY = timeZoneId('America/New_York');
const UTC = timeZoneId('UTC');
const d = calendarDate;
const at = instant;

const breastfeed = (
  start: string,
  end: string | null,
  side: 'left' | 'right' | 'both',
  extra = {},
) => care({ type: 'breastfeed', data: { side } }, start, end, extra);

describe('last feed', () => {
  const events = [
    bottle('2026-12-01T08:00:00Z', 120),
    breastfeed('2026-12-01T10:00:00Z', '2026-12-01T10:20:00Z', 'left'),
    diaper('2026-12-01T11:00:00Z', 'wet'),
    care({ type: 'solids', data: { food: 'pear' } }, '2026-12-01T11:30:00Z'),
  ];
  const now = at('2026-12-01T12:15:00Z');

  it('is the latest breastfeed or bottle (solids and diapers are not feeds)', () => {
    expect(lastFeed(events, now)?.type).toBe('breastfeed');
    expect(events.filter(isFeed)).toHaveLength(2);
  });

  it('counts time from the start of the last feed', () => {
    expect(minutesSinceLastFeed(events, now)).toBe(135);
  });

  it('includes a running feed and ignores feeds logged in the future', () => {
    const running = breastfeed('2026-12-01T12:00:00Z', null, 'right');
    const future = bottle('2026-12-01T13:00:00Z', 90);
    expect(lastFeed([...events, running, future], now)?.id).toBe(running.id);
    expect(minutesSinceLastFeed([...events, running], now)).toBe(15);
  });

  it('is null with no feeds', () => {
    expect(lastFeed([diaper('2026-12-01T11:00:00Z', 'dirty')], now)).toBeNull();
    expect(minutesSinceLastFeed([], now)).toBeNull();
  });
});

describe('last side', () => {
  const now = at('2026-12-01T12:00:00Z');

  it('is the side of the last breastfeed and suggests the other one next', () => {
    const events = [
      breastfeed('2026-12-01T08:00:00Z', '2026-12-01T08:10:00Z', 'right'),
      bottle('2026-12-01T10:00:00Z', 90),
    ];
    expect(lastSide(events, now)).toBe('right');
    expect(suggestedNextSide(events, now)).toBe('left');
  });

  it('is the side a timer feed ended on after switching', () => {
    const feed = care(
      {
        type: 'breastfeed',
        data: {
          side: 'both',
          switches: [
            { side: 'left', at: at('2026-12-01T09:00:00Z') },
            { side: 'right', at: at('2026-12-01T09:10:00Z') },
          ],
        },
      },
      '2026-12-01T09:00:00Z',
      '2026-12-01T09:25:00Z',
    );
    expect(lastSide([feed], now)).toBe('right');
    expect(suggestedNextSide([feed], now)).toBe('left');
  });

  it('is "both" with no suggestion when the order is unknown', () => {
    const events = [breastfeed('2026-12-01T08:00:00Z', '2026-12-01T08:30:00Z', 'both')];
    expect(lastSide(events, now)).toBe('both');
    expect(suggestedNextSide(events, now)).toBeNull();
    expect(lastSide([], now)).toBeNull();
  });
});

describe('daily totals', () => {
  it('counts feeds, bottle ml and diapers per local day', () => {
    const events = [
      bottle('2026-12-01T06:00:00Z', 120),
      bottle('2026-12-01T21:30:00Z', 90), // 23:30 in Bucharest: still Dec 1
      bottle('2026-12-01T22:30:00Z', 60), // 00:30 in Bucharest: Dec 2
      breastfeed('2026-12-01T09:00:00Z', '2026-12-01T09:15:00Z', 'left'),
      diaper('2026-12-01T07:00:00Z', 'wet'),
      diaper('2026-12-01T08:00:00Z', 'dirty'),
      diaper('2026-12-01T09:30:00Z', 'both'),
    ];
    const [dec1, dec2] = dailyTotals(
      events,
      d('2026-12-01'),
      d('2026-12-02'),
      BUCHAREST,
      at('2026-12-03T00:00:00Z'),
    );
    expect(dec1).toEqual({
      date: d('2026-12-01'),
      feeds: 3,
      breastfeedMinutes: 15,
      bottleMl: 210,
      sleepMinutes: 0,
      wetDiapers: 2,
      dirtyDiapers: 2,
    });
    expect(dec2?.feeds).toBe(1);
    expect(dec2?.bottleMl).toBe(60);
  });

  it('groups by the viewer’s zone, not the zone the entry was logged in', () => {
    // Logged in Bucharest at 01:00 on Dec 2 = 18:00 on Dec 1 in New York.
    const late = bottle('2026-12-01T23:00:00Z', 100, { loggedTz: BUCHAREST });
    expect(dayTotals([late], d('2026-12-02'), BUCHAREST, at('2026-12-03T00:00:00Z')).feeds).toBe(1);
    expect(dayTotals([late], d('2026-12-01'), NY, at('2026-12-03T00:00:00Z')).feeds).toBe(1);
    expect(dayTotals([late], d('2026-12-02'), NY, at('2026-12-03T00:00:00Z')).feeds).toBe(0);
  });

  it('splits a sleep across midnight between the two days', () => {
    // 20:00 → 06:00 in Bucharest (UTC+2 in winter).
    const night = sleep('2026-12-01T18:00:00Z', '2026-12-02T04:00:00Z');
    const [dec1, dec2] = dailyTotals(
      [night],
      d('2026-12-01'),
      d('2026-12-02'),
      BUCHAREST,
      at('2026-12-03T00:00:00Z'),
    );
    expect(dec1?.sleepMinutes).toBe(240);
    expect(dec2?.sleepMinutes).toBe(360);
  });

  it('a spring-forward night (Bucharest, 2027-03-28: 03:00 → 04:00) has an hour less', () => {
    // 21:00 (UTC+2) → 07:00 (UTC+3): 9 hours of real sleep, though the wall clock says 10.
    const night = sleep('2027-03-27T19:00:00Z', '2027-03-28T04:00:00Z');
    const [sat, sun] = dailyTotals(
      [night],
      d('2027-03-27'),
      d('2027-03-28'),
      BUCHAREST,
      at('2027-03-29T00:00:00Z'),
    );
    expect(sat?.sleepMinutes).toBe(180);
    expect(sun?.sleepMinutes).toBe(360);
    expect(durationOf(night, at('2027-03-29T00:00:00Z'))).toBe(540);
  });

  it('a fall-back night (Bucharest, 2027-10-31: 04:00 → 03:00) has an hour more', () => {
    // 21:00 (UTC+3) → 07:00 (UTC+2): 11 hours.
    const night = sleep('2027-10-30T18:00:00Z', '2027-10-31T05:00:00Z');
    const [sat, sun] = dailyTotals(
      [night],
      d('2027-10-30'),
      d('2027-10-31'),
      BUCHAREST,
      at('2027-11-01T00:00:00Z'),
    );
    expect(sat?.sleepMinutes).toBe(180);
    expect(sun?.sleepMinutes).toBe(480);
  });

  it('a DST night in New York (2027-03-14) seen from New York', () => {
    // 19:00 EST (UTC−5) → 07:00 EDT (UTC−4): 11 hours.
    const night = sleep('2027-03-14T00:00:00Z', '2027-03-14T11:00:00Z');
    const [sat, sun] = dailyTotals(
      [night],
      d('2027-03-13'),
      d('2027-03-14'),
      NY,
      at('2027-03-15T00:00:00Z'),
    );
    expect(sat?.sleepMinutes).toBe(300);
    expect(sun?.sleepMinutes).toBe(360);
  });

  it('counts a running sleep up to now, and nothing past it', () => {
    const running = sleep('2026-12-01T21:00:00Z', null); // 23:00 Bucharest
    const now = at('2026-12-01T23:30:00Z'); // 01:30 Bucharest
    const [dec1, dec2, dec3] = dailyTotals(
      [running],
      d('2026-12-01'),
      d('2026-12-03'),
      BUCHAREST,
      now,
    );
    expect(dec1?.sleepMinutes).toBe(60);
    expect(dec2?.sleepMinutes).toBe(90);
    expect(dec3?.sleepMinutes).toBe(0);
  });

  it('uses per-side seconds for breastfeed minutes, and splits a feed across midnight', () => {
    const feed = care(
      { type: 'breastfeed', data: { side: 'both', leftSeconds: 600, rightSeconds: 600 } },
      '2026-12-01T21:50:00Z', // 23:50 Bucharest
      '2026-12-01T22:10:00Z', // 00:10
    );
    const [dec1, dec2] = dailyTotals(
      [feed],
      d('2026-12-01'),
      d('2026-12-02'),
      BUCHAREST,
      at('2026-12-03T00:00:00Z'),
    );
    expect([dec1?.breastfeedMinutes, dec2?.breastfeedMinutes]).toEqual([10, 10]);
    expect(dec1?.feeds).toBe(1);
    expect(dec2?.feeds).toBe(0);
  });

  it('a breastfeed logged afterwards with only per-side seconds counts on its start day', () => {
    const feed = care(
      { type: 'breastfeed', data: { side: 'left', leftSeconds: 720 } },
      '2026-12-01T10:00:00Z',
    );
    expect(
      dayTotals([feed], d('2026-12-01'), UTC, at('2026-12-02T00:00:00Z')).breastfeedMinutes,
    ).toBe(12);
  });

  it('ignores entries outside the range, and returns nothing for an empty range', () => {
    expect(
      dailyTotals(
        [bottle('2026-11-01T10:00:00Z', 90)],
        d('2026-12-01'),
        d('2026-12-01'),
        UTC,
        at('2026-12-02T00:00:00Z'),
      )[0]?.feeds,
    ).toBe(0);
    expect(
      dailyTotals([], d('2026-12-02'), d('2026-12-01'), UTC, at('2026-12-02T00:00:00Z')),
    ).toEqual([]);
  });

  it('property: the days covering a sleep add up to its duration, in any zone', () => {
    const zones = [
      BUCHAREST,
      NY,
      UTC,
      timeZoneId('Australia/Sydney'),
      timeZoneId('Pacific/Kiritimati'),
    ];
    const base = instantToMillis(at('2027-01-01T00:00:00Z'));
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 364 * 24 * 60 }),
        fc.integer({ min: 0, max: 20 * 60 }),
        fc.constantFrom(...zones),
        (startMinute, length, tz) => {
          const start = instantFromMillis(base + startMinute * 60_000);
          const end = instantFromMillis(base + (startMinute + length) * 60_000);
          const night = sleep(start, end);
          const from = localDateOf(start, tz);
          const totals = dailyTotals(
            [night],
            addDays(from, -1),
            addDays(localDateOf(end, tz), 1),
            tz,
            end,
          );
          // Day boundaries and the sleep fall on whole minutes, so nothing is lost to rounding.
          return totals.reduce((sum, day) => sum + day.sleepMinutes, 0) === length;
        },
      ),
    );
  });
});

describe('wake window', () => {
  it('is awake since the last sleep ended', () => {
    const events = [
      sleep('2026-12-01T08:00:00Z', '2026-12-01T09:30:00Z'),
      sleep('2026-12-01T05:00:00Z', '2026-12-01T06:00:00Z'),
    ];
    expect(wakeState(events, at('2026-12-01T10:15:00Z'))).toEqual({
      kind: 'awake',
      since: at('2026-12-01T09:30:00Z'),
      minutes: 45,
    });
  });

  it('is asleep while a sleep runs', () => {
    expect(wakeState([sleep('2026-12-01T09:00:00Z', null)], at('2026-12-01T10:00:00Z'))).toEqual({
      kind: 'asleep',
      since: at('2026-12-01T09:00:00Z'),
      minutes: 60,
    });
  });

  it('is unknown with no sleep logged, and ignores sleeps in the future', () => {
    expect(wakeState([], at('2026-12-01T10:00:00Z'))).toEqual({ kind: 'unknown' });
    expect(
      wakeState(
        [sleep('2026-12-01T11:00:00Z', '2026-12-01T12:00:00Z')],
        at('2026-12-01T10:00:00Z'),
      ),
    ).toEqual({
      kind: 'unknown',
    });
  });
});

describe('medication', () => {
  const dose = (start: string, name: string, minIntervalHours?: number) =>
    care({ type: 'medication', data: { name, dose: 2.5, unit: 'ml', minIntervalHours } }, start);

  it('next allowed time is the last dose plus the interval the parent entered', () => {
    const events = [
      dose('2026-12-01T06:00:00Z', 'Fever syrup', 6),
      dose('2026-12-01T12:00:00Z', 'fever syrup ', 6),
    ];
    const [status] = medicationStatus(events, at('2026-12-01T14:00:00Z'));
    expect(status).toEqual({
      eventId: events[1]?.id,
      name: 'fever syrup ',
      lastGivenAt: at('2026-12-01T12:00:00Z'),
      dose: 2.5,
      unit: 'ml',
      minIntervalHours: 6,
      nextAllowedAt: at('2026-12-01T18:00:00Z'),
      allowedNow: false,
    });
    expect(medicationStatus(events, at('2026-12-01T18:00:00Z'))[0]?.allowedNow).toBe(true);
  });

  it('lists each medication once, most recent first, and has no next time without an interval', () => {
    const events = [
      dose('2026-12-01T06:00:00Z', 'Vitamin D'),
      dose('2026-12-01T08:00:00Z', 'Drops', 4),
    ];
    const statuses = medicationStatus(events, at('2026-12-01T09:00:00Z'));
    expect(statuses.map((s) => s.name)).toEqual(['Drops', 'Vitamin D']);
    expect(statuses[1]).toMatchObject({
      nextAllowedAt: null,
      allowedNow: true,
      minIntervalHours: null,
    });
  });

  it('ignores doses logged in the future', () => {
    expect(
      medicationStatus([dose('2026-12-01T20:00:00Z', 'Drops', 4)], at('2026-12-01T09:00:00Z')),
    ).toEqual([]);
  });
});
