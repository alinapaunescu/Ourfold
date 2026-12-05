// When chores are due (Phase 5 acceptance: occurrence expansion weekly across DST, monthly).
import * as fc from 'fast-check';

import {
  addDays,
  calendarDate,
  fromEpochDay,
  isoWeekday,
  toEpochDay,
  type CalendarDate,
} from '@/core/time';

import {
  choreSeries,
  dueTodayRank,
  LOOKBACK_DAYS,
  occurrencesInRange,
  planChores,
  planFor,
  summarize,
  type ChoreSchedule,
} from '../logic/occurrences';
import { occurrenceKey } from '../logic/completion';

const d = calendarDate;

function chore(id: string, extra: Partial<ChoreSchedule> = {}): ChoreSchedule {
  return { id, rrule: null, startDate: d('2027-01-04'), dueDate: null, sortKey: id, ...extra };
}

const never = () => false;
const doneSet = (keys: [string, string][]) => {
  const set = new Set(keys.map(([id, date]) => occurrenceKey(id, d(date))));
  return (id: string, date: CalendarDate) => set.has(occurrenceKey(id, date));
};

describe('choreSeries', () => {
  it('maps the three kinds of chore', () => {
    expect(choreSeries(chore('a', { rrule: 'FREQ=DAILY' }))).toEqual({
      startDate: '2027-01-04',
      rrule: 'FREQ=DAILY',
    });
    expect(choreSeries(chore('b', { dueDate: d('2027-02-01') }))).toEqual({
      startDate: '2027-02-01',
      rrule: null,
    });
    expect(choreSeries(chore('c'))).toBeNull();
  });
});

describe('occurrencesInRange', () => {
  // Chores are date-only (§8.6), so a weekly chore stays on its weekday whatever the clocks do. These ranges
  // span the 2027 DST changes of New York (Mar 14, Nov 7), Bucharest (Mar 28, Oct 31) and Sydney (Apr 4,
  // Oct 3); the suite also runs under each of those zones (npm run test:tz).
  it.each([
    [
      'New York spring forward',
      '2027-03-01',
      '2027-03-29',
      ['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-29'],
    ],
    [
      'Bucharest spring forward',
      '2027-03-22',
      '2027-04-05',
      ['2027-03-22', '2027-03-29', '2027-04-05'],
    ],
    ['Sydney autumn', '2027-03-29', '2027-04-12', ['2027-03-29', '2027-04-05', '2027-04-12']],
    ['New York fall back', '2027-11-01', '2027-11-15', ['2027-11-01', '2027-11-08', '2027-11-15']],
    ['Bucharest fall back', '2027-10-25', '2027-11-08', ['2027-10-25', '2027-11-01', '2027-11-08']],
  ])('weekly on Mondays across %s', (_label, from, to, expected) => {
    const weekly = chore('w', { rrule: 'FREQ=WEEKLY;BYDAY=MO', startDate: d('2027-01-04') });
    const dates = occurrencesInRange(weekly, { from: d(from), to: d(to) });
    expect(dates).toEqual(expected);
    for (const date of dates) expect(isoWeekday(date)).toBe(1);
  });

  it('weekly on several days', () => {
    const c = chore('w', { rrule: 'FREQ=WEEKLY;BYDAY=TU,FR', startDate: d('2027-03-01') });
    expect(occurrencesInRange(c, { from: d('2027-03-01'), to: d('2027-03-14') })).toEqual([
      '2027-03-02',
      '2027-03-05',
      '2027-03-09',
      '2027-03-12',
    ]);
  });

  it('monthly on the 15th, across a year boundary', () => {
    const c = chore('m', { rrule: 'FREQ=MONTHLY', startDate: d('2027-11-15') });
    expect(occurrencesInRange(c, { from: d('2027-11-01'), to: d('2028-02-29') })).toEqual([
      '2027-11-15',
      '2027-12-15',
      '2028-01-15',
      '2028-02-15',
    ]);
  });

  it('monthly on the 31st skips months without one (RFC 5545, documented)', () => {
    const c = chore('m', { rrule: 'FREQ=MONTHLY', startDate: d('2028-01-31') });
    expect(occurrencesInRange(c, { from: d('2028-01-01'), to: d('2028-05-31') })).toEqual([
      '2028-01-31',
      '2028-03-31',
      '2028-05-31',
    ]);
  });

  it('daily across the leap day', () => {
    const c = chore('x', { rrule: 'FREQ=DAILY', startDate: d('2028-02-27') });
    expect(occurrencesInRange(c, { from: d('2028-02-28'), to: d('2028-03-01') })).toEqual([
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  it('nothing before the start, nothing for "any time", nothing for a broken rule', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(
      occurrencesInRange(chore('a', { rrule: 'FREQ=DAILY', startDate: d('2027-03-10') }), {
        from: d('2027-03-01'),
        to: d('2027-03-09'),
      }),
    ).toEqual([]);
    expect(occurrencesInRange(chore('b'), { from: d('2027-01-01'), to: d('2027-12-31') })).toEqual(
      [],
    );
    expect(
      occurrencesInRange(chore('c', { rrule: 'NOT A RULE' }), {
        from: d('2027-01-01'),
        to: d('2027-01-31'),
      }),
    ).toEqual([]);
    expect(warn).toHaveBeenCalledWith('chore schedule invalid', 'c');
    warn.mockRestore();
  });

  it('property: every occurrence is in range, on or after the start, and on a picked weekday', () => {
    const weekdays = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
    fc.assert(
      fc.property(
        fc.integer({ min: toEpochDay(d('2026-01-01')), max: toEpochDay(d('2029-12-31')) }),
        fc.integer({ min: -60, max: 60 }),
        fc.integer({ min: 0, max: 60 }),
        fc.subarray([1, 2, 3, 4, 5, 6, 7], { minLength: 1 }),
        (startDay, offset, length, days) => {
          const startDate = fromEpochDay(startDay);
          const from = addDays(startDate, offset);
          const to = addDays(from, length);
          const rrule = `FREQ=WEEKLY;BYDAY=${days.map((n) => weekdays[n - 1]).join(',')}`;
          const dates = occurrencesInRange(chore('p', { rrule, startDate }), { from, to });
          for (const date of dates) {
            expect(date >= from && date <= to && date >= startDate).toBe(true);
            expect(days).toContain(isoWeekday(date));
          }
        },
      ),
    );
  });
});

describe('planChores', () => {
  const today = d('2027-03-17'); // a Wednesday

  it('sorts each kind of chore into its section', () => {
    const chores = [
      chore('daily', { rrule: 'FREQ=DAILY', startDate: d('2027-03-01') }),
      chore('mon', { rrule: 'FREQ=WEEKLY;BYDAY=MO', startDate: d('2027-03-01') }),
      chore('fri', { rrule: 'FREQ=WEEKLY;BYDAY=FR', startDate: d('2027-03-01') }),
      chore('late', { dueDate: d('2027-01-10') }),
      chore('today', { dueDate: today }),
      chore('later', { dueDate: d('2027-06-01') }),
      chore('anytime'),
    ];
    const plan = planChores(chores, doneSet([['fri', '2027-03-12']]), today);
    expect(plan.overdue.map((e) => [e.chore.id, e.date])).toEqual([
      ['late', '2027-01-10'],
      ['mon', '2027-03-15'],
    ]);
    expect(plan.today.map((e) => [e.chore.id, e.date, e.done])).toEqual([
      ['daily', '2027-03-17', false],
      ['today', '2027-03-17', false],
    ]);
    expect(plan.upcoming.map((e) => [e.chore.id, e.date])).toEqual([
      ['fri', '2027-03-19'],
      ['later', '2027-06-01'],
    ]);
    expect(plan.anytime.map((e) => [e.chore.id, e.date])).toEqual([['anytime', '2027-01-04']]);
  });

  it('a daily chore missed yesterday is just due today, not overdue too', () => {
    const plan = planChores(
      [chore('daily', { rrule: 'FREQ=DAILY', startDate: d('2027-03-01') })],
      never,
      today,
    );
    expect(plan.overdue).toEqual([]);
    expect(plan.today).toHaveLength(1);
  });

  it('done occurrences: today stays (ticked), overdue and any-time disappear', () => {
    const chores = [
      chore('daily', { rrule: 'FREQ=DAILY', startDate: d('2027-03-01') }),
      chore('mon', { rrule: 'FREQ=WEEKLY;BYDAY=MO', startDate: d('2027-03-01') }),
      chore('anytime'),
    ];
    const plan = planChores(
      chores,
      doneSet([
        ['daily', '2027-03-17'],
        ['mon', '2027-03-15'],
        ['anytime', '2027-01-04'],
      ]),
      today,
    );
    expect(plan.today.map((e) => e.done)).toEqual([true]);
    expect(plan.overdue).toEqual([]);
    expect(plan.anytime).toEqual([]);
    expect(plan.upcoming.map((e) => [e.chore.id, e.date])).toEqual([['mon', '2027-03-22']]);
  });

  it(`a repeating chore missed more than ${LOOKBACK_DAYS} days ago is no longer overdue`, () => {
    const monthly = chore('m', { rrule: 'FREQ=MONTHLY', startDate: d('2027-03-09') });
    expect(planChores([monthly], never, d('2027-03-16')).overdue).toHaveLength(1);
    const plan = planChores([monthly], never, d('2027-03-17'));
    expect(plan.overdue).toEqual([]);
    expect(plan.upcoming.map((e) => e.date)).toEqual(['2027-04-09']);
  });

  it('a finished series (COUNT) has nothing coming up; a done one-off is gone', () => {
    const plan = planChores(
      [
        chore('twice', { rrule: 'FREQ=DAILY;COUNT=2', startDate: d('2027-03-01') }),
        chore('once', { dueDate: d('2027-03-10') }),
      ],
      doneSet([['once', '2027-03-10']]),
      today,
    );
    expect(plan).toEqual({ overdue: [], today: [], upcoming: [], anytime: [] });
  });

  it('orders a section by date, then sort key, then id', () => {
    const plan = planChores(
      [
        chore('b', { dueDate: today, sortKey: 'a1' }),
        chore('a', { dueDate: today, sortKey: 'a1' }),
        chore('c', { dueDate: today, sortKey: 'a0' }),
      ],
      never,
      today,
    );
    expect(plan.today.map((e) => e.chore.id)).toEqual(['c', 'a', 'b']);
  });

  it('property: completing everything shown leaves nothing overdue or open', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            kind: fc.constantFrom('daily', 'weekly', 'monthly', 'due', 'anytime'),
            offset: fc.integer({ min: -40, max: 40 }),
          }),
          { maxLength: 8 },
        ),
        (specs) => {
          const chores = specs.map((spec, i) => {
            const date = addDays(today, spec.offset);
            switch (spec.kind) {
              case 'daily':
                return chore(`c${i}`, { rrule: 'FREQ=DAILY', startDate: date });
              case 'weekly':
                return chore(`c${i}`, { rrule: 'FREQ=WEEKLY', startDate: date });
              case 'monthly':
                return chore(`c${i}`, { rrule: 'FREQ=MONTHLY', startDate: date });
              case 'due':
                return chore(`c${i}`, { dueDate: date });
              default:
                return chore(`c${i}`, { startDate: date });
            }
          });
          const first = planChores(chores, never, today);
          const done = new Set(
            [...first.overdue, ...first.today, ...first.anytime].map((e) =>
              occurrenceKey(e.chore.id, e.date),
            ),
          );
          const second = planChores(chores, (id, date) => done.has(occurrenceKey(id, date)), today);
          expect(second.overdue).toEqual([]);
          expect(second.anytime).toEqual([]);
          expect(summarize(second).open).toBe(0);
        },
      ),
    );
  });
});

describe('dueTodayRank', () => {
  const none = { overdue: 0, open: 0, done: 0 };
  // [summary, audience, part, tier or null]
  it.each([
    [none, 'mine', 'day', null],
    [none, 'anyone', 'day', null],
    [{ ...none, overdue: 1 }, 'mine', 'morning', 2],
    [{ ...none, overdue: 1 }, 'mine', 'evening', 2],
    [{ ...none, open: 2 }, 'mine', 'morning', 3],
    [{ ...none, open: 2 }, 'mine', 'day', 2],
    [{ ...none, open: 2 }, 'mine', 'evening', 2],
    [{ ...none, done: 3 }, 'mine', 'day', 4],
    [{ ...none, overdue: 5 }, 'anyone', 'day', 4],
    [{ ...none, open: 1 }, 'anyone', 'morning', 4],
    [{ ...none, done: 1 }, 'anyone', 'day', 4],
  ] as const)('%o %s in the %s → %p', (summary, audience, part, tier) => {
    expect(dueTodayRank(summary, audience, part)?.tier ?? null).toBe(tier);
  });

  it('your own overdue chore outranks an Anyone chore', () => {
    const mine = dueTodayRank({ ...none, overdue: 1 }, 'mine', 'day');
    const anyone = dueTodayRank({ ...none, overdue: 3 }, 'anyone', 'day');
    expect(mine!.tier).toBeLessThan(anyone!.tier);
  });
});

describe('planFor', () => {
  const owned = (id: string, assigneeUserId: string | null) => ({
    ...chore(id, { rrule: 'FREQ=DAILY' }),
    assigneeUserId,
  });

  it('splits a plan into yours and anyone’s; the partner’s own chores are on neither', () => {
    const plan = planChores(
      [owned('a', 'me'), owned('b', null), owned('c', 'sam')],
      never,
      d('2027-03-14'),
    );
    expect(planFor(plan, 'mine', 'me').today.map((e) => e.chore.id)).toEqual(['a']);
    expect(planFor(plan, 'anyone', 'me').today.map((e) => e.chore.id)).toEqual(['b']);
  });
});
