// D7: item reminders (parsing, when each kind fires) and quiet nights (table, DST and property tests).
import * as fc from 'fast-check';

import {
  addMinutes,
  calendarDate,
  instant,
  instantFromMillis,
  instantToLocal,
  instantToMillis,
  timeZoneId,
  wallTime,
  wallTimeToMinutes,
} from '@/core/time';
import type { ModuleId } from '@/core/modules/types';

import { planNotifications, quietNightShift } from '../plan';
import {
  normalizeReminders,
  parseReminders,
  reminderFireAt,
  sameReminders,
  serializeReminders,
} from '../reminders';

const BUCHAREST = timeZoneId('Europe/Bucharest');
const NEW_YORK = timeZoneId('America/New_York');
const ZONES = [
  BUCHAREST,
  NEW_YORK,
  timeZoneId('UTC'),
  timeZoneId('Asia/Kolkata'),
  timeZoneId('Australia/Sydney'),
  timeZoneId('Pacific/Auckland'),
];

describe('parseReminders', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('reads up to two reminders', () => {
    expect(parseReminders('[{"kind":"morning"},{"kind":"time","time":"07:30"}]', 'x')).toEqual([
      { kind: 'morning' },
      { kind: 'time', time: '07:30' },
    ]);
    expect(parseReminders('[]', 'x')).toEqual([]);
    expect(parseReminders(null, 'x')).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('drops a stray time on kinds that do not use one', () => {
    expect(parseReminders('[{"kind":"at","time":"10:00"}]', 'x')).toEqual([{ kind: 'at' }]);
  });

  it.each([
    ['not JSON', '[{kind:'],
    ['not a list', '{"kind":"at"}'],
    ['three reminders', '[{"kind":"at"},{"kind":"1h"},{"kind":"morning"}]'],
    ['an unknown kind', '[{"kind":"2h"}]'],
    ['a set time without a time', '[{"kind":"time"}]'],
    ['a bad time', '[{"kind":"time","time":"25:00"}]'],
  ])('logs and skips %s', (_, text) => {
    expect(parseReminders(text, 'chore c1')).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('reminders'), 'chore c1');
  });
});

describe('normalizeReminders / serializeReminders', () => {
  it('drops duplicates and anything past two', () => {
    expect(
      normalizeReminders([{ kind: 'at' }, { kind: 'at' }, { kind: '1h' }, { kind: 'morning' }]),
    ).toEqual([{ kind: 'at' }, { kind: '1h' }]);
    expect(serializeReminders([{ kind: 'time', time: wallTime('08:00') }])).toBe(
      '[{"kind":"time","time":"08:00"}]',
    );
  });

  it('compares lists', () => {
    expect(sameReminders([{ kind: 'at' }], [{ kind: 'at' }, { kind: 'at' }])).toBe(true);
    expect(sameReminders([{ kind: 'at' }], [{ kind: '1h' }])).toBe(false);
  });
});

describe('reminderFireAt', () => {
  const date = calendarDate('2026-12-04');
  const due = instant('2026-12-04T16:00:00Z'); // 18:00 in Bucharest (UTC+2)

  it.each([
    ['morning of', { kind: 'morning' } as const, '2026-12-04T07:00:00.000Z'],
    ['1 hour before', { kind: '1h' } as const, '2026-12-04T15:00:00.000Z'],
    ['at the time', { kind: 'at' } as const, '2026-12-04T16:00:00.000Z'],
    ['a set time', { kind: 'time', time: wallTime('12:15') } as const, '2026-12-04T10:15:00.000Z'],
  ])('%s', (_, reminder, expected) => {
    const at = reminderFireAt(reminder, { date, at: due }, BUCHAREST);
    expect(at === null ? null : instantFromMillis(instantToMillis(at))).toBe(expected);
  });

  it('skips "1 hour before" and "at the time" for an item without a time', () => {
    expect(reminderFireAt({ kind: '1h' }, { date, at: null }, BUCHAREST)).toBeNull();
    expect(reminderFireAt({ kind: 'at' }, { date, at: null }, BUCHAREST)).toBeNull();
    expect(reminderFireAt({ kind: 'morning' }, { date, at: null }, BUCHAREST)).not.toBeNull();
  });

  it('keeps "morning of" at 09:00 on the day the clocks change', () => {
    // Bucharest springs forward on 28 March 2027 (03:00 → 04:00): 09:00 is UTC+3.
    const at = reminderFireAt({ kind: 'morning' }, { date: calendarDate('2027-03-28'), at: null }, BUCHAREST);
    expect(at && instantToMillis(at)).toBe(instantToMillis(instant('2027-03-28T06:00:00Z')));
  });
});

describe('quietNightShift', () => {
  const shifted = (iso: string, tz = BUCHAREST) =>
    instantFromMillis(instantToMillis(quietNightShift(instant(iso), tz)));

  it.each([
    ['21:59 stays', '2026-12-04T19:59:00Z', '2026-12-04T19:59:00.000Z'],
    ['22:00 waits for the next morning', '2026-12-04T20:00:00Z', '2026-12-05T05:00:00.000Z'],
    ['23:30 fires at 07:00', '2026-12-04T21:30:00Z', '2026-12-05T05:00:00.000Z'],
    ['02:00 fires at 07:00 the same morning', '2026-12-05T00:00:00Z', '2026-12-05T05:00:00.000Z'],
    ['06:59 fires at 07:00', '2026-12-05T04:59:00Z', '2026-12-05T05:00:00.000Z'],
    ['07:00 stays', '2026-12-05T05:00:00Z', '2026-12-05T05:00:00.000Z'],
    ['12:00 stays', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00.000Z'],
  ])('%s (Bucharest)', (_, input, expected) => {
    expect(shifted(input)).toBe(expected);
  });

  it('spring forward: 23:30 before the change fires at 07:00 summer time', () => {
    // 27 March 2027 23:30 is UTC+2; 28 March 07:00 is UTC+3.
    expect(shifted('2027-03-27T21:30:00Z')).toBe('2027-03-28T04:00:00.000Z');
  });

  it('fall back: 23:30 before the change fires at 07:00 winter time', () => {
    // 30 October 2027 23:30 is UTC+3; 31 October 07:00 is UTC+2.
    expect(shifted('2027-10-30T20:30:00Z')).toBe('2027-10-31T05:00:00.000Z');
  });

  it('New York, the night the clocks spring forward', () => {
    // 13 March 2027 23:00 EST (UTC−5) → 14 March 07:00 EDT (UTC−4).
    expect(shifted('2027-03-14T04:00:00Z', NEW_YORK)).toBe('2027-03-14T11:00:00.000Z');
  });

  it('property: never earlier, lands by day, and a shifted one lands at exactly 07:00', () => {
    const from = instantToMillis(instant('2026-01-01T00:00:00Z'));
    const to = instantToMillis(instant('2028-12-31T00:00:00Z'));
    fc.assert(
      fc.property(
        fc.integer({ min: from / 60_000, max: to / 60_000 }),
        fc.constantFrom(...ZONES),
        (minute, tz) => {
          const input = instantFromMillis(minute * 60_000);
          const output = quietNightShift(input, tz);
          const minutes = wallTimeToMinutes(instantToLocal(output, tz).time);
          expect(instantToMillis(output)).toBeGreaterThanOrEqual(instantToMillis(input));
          expect(minutes).toBeGreaterThanOrEqual(7 * 60);
          expect(minutes).toBeLessThan(22 * 60);
          if (output !== input) {
            expect(minutes).toBe(7 * 60);
            // At most a 9-hour night (plus an hour on a DST night).
            expect(instantToMillis(output) - instantToMillis(input)).toBeLessThanOrEqual(10 * 3_600_000);
          }
        },
      ),
    );
  });
});

describe('planNotifications and quiet nights', () => {
  const now = instant('2026-12-04T10:00:00Z');
  const night = instant('2026-12-04T21:30:00Z'); // 23:30 in Bucharest
  const plan = (urgent: boolean) =>
    planNotifications(
      [
        {
          moduleId: 'chores',
          sensitive: false,
          requests: [{ id: 'r', fireAt: night, title: 't', body: 'b', urgent }],
        },
      ],
      new Set<ModuleId>(['chores']),
      now,
      { title: 'x', body: 'y' },
      BUCHAREST,
    );

  it('moves a 23:30 reminder to 07:00', () => {
    expect(plan(false)[0]?.fireAt).toBe(instant('2026-12-05T05:00:00Z'));
  });

  it('leaves an urgent one at night', () => {
    expect(plan(true)[0]?.fireAt).toBe(night);
  });

  it('sorts by the shifted time', () => {
    const planned = planNotifications(
      [
        {
          moduleId: 'chores',
          sensitive: false,
          requests: [
            { id: 'night', fireAt: night, title: 't', body: 'b' },
            { id: 'six', fireAt: addMinutes(night, 6 * 60), title: 't', body: 'b' },
            { id: 'eight', fireAt: addMinutes(night, 8 * 60 + 30), title: 't', body: 'b' },
          ],
        },
      ],
      new Set<ModuleId>(['chores']),
      now,
      { title: 'x', body: 'y' },
      BUCHAREST,
    );
    // 23:30 and 05:30 both wait until 07:00 (ties by identifier); 08:00 stays.
    expect(planned.map((n) => n.identifier)).toEqual(['chores:night', 'chores:six', 'chores:eight']);
  });
});
