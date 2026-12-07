// D7: task reminders on the doer's own phone, the Anyone close-out, baby tasks at night, and the "asked" logic.
import * as fc from 'fast-check';

import type { Reminder } from '@/core/notifications/reminders';
import {
  addMinutes,
  calendarDate,
  formatWallTime,
  instant,
  instantToMillis,
  timeZoneId,
  wallTime,
  type CalendarDate,
  type WallTime,
} from '@/core/time';

import { askedOfMe, askedRank, creatorLines, type AskedChore } from '../logic/asks';
import { occurrenceKey } from '../logic/completion';
import { planChores } from '../logic/occurrences';
import { TASK_REMINDER_HORIZON_DAYS, isDoer, taskReminderRequests } from '../logic/reminders';

const TZ = timeZoneId('Europe/Bucharest');
const TODAY = calendarDate('2026-12-04');
const NOW = instant('2026-12-04T06:00:00Z'); // 08:00 in Bucharest
const text = { dueBy: (time: string) => `Due by ${time}`, today: () => 'Due today' };

type TestChore = AskedChore & { reminders: Reminder[]; childId: string | null };

function chore(fields: Partial<TestChore> = {}): TestChore {
  return {
    id: 'nappies',
    title: 'Buy nappies',
    rrule: null,
    startDate: TODAY,
    dueDate: TODAY,
    sortKey: 'a0',
    assigneeUserId: 'alex',
    assignedBy: 'sam',
    createdBy: 'sam',
    notifyWhenDone: false,
    notifyIfNotDoneBy: null,
    dueTime: wallTime('18:00'),
    reminders: [{ kind: '1h' }],
    childId: null,
    ...fields,
  };
}

const none = () => false;
const plan = (chores: TestChore[], userId: string, done: (id: string, d: CalendarDate) => boolean = none) =>
  taskReminderRequests(chores, done, userId, TODAY, NOW, TZ, text);

describe('taskReminderRequests: the doer’s phone only', () => {
  it('a task Sam gives Alex with "1 hour before" fires on Alex’s phone only, at 17:00', () => {
    const forAlex = plan([chore()], 'alex');
    expect(forAlex).toEqual([
      {
        id: `task:nappies:${TODAY}:0`,
        fireAt: instant('2026-12-04T15:00:00.000Z'),
        title: 'Buy nappies',
        body: `Due by ${formatWallTime(wallTime('18:00'))}`,
        url: '/chore/nappies',
        kind: 'task',
      },
    ]);
    expect(plan([chore()], 'sam')).toEqual([]);
  });

  it('D12: a task someone else gave you is a "task"; your own and Anyone tasks are "reminders"', () => {
    expect(plan([chore()], 'alex')[0]?.kind).toBe('task');
    expect(plan([chore({ assignedBy: 'alex' })], 'alex')[0]?.kind).toBe('reminder');
    expect(plan([chore({ assigneeUserId: null, assignedBy: null })], 'alex')[0]?.kind).toBe('reminder');
  });

  it('an Anyone task reminds both phones', () => {
    const anyone = chore({ assigneeUserId: null, assignedBy: null });
    expect(plan([anyone], 'alex')).toHaveLength(1);
    expect(plan([anyone], 'sam')).toHaveLength(1);
    expect(isDoer(anyone, 'robin-the-baby')).toBe(true);
  });

  it('the Anyone close-out: once either phone ticks it, the next re-plan drops it on both', () => {
    const anyone = chore({ assigneeUserId: null, assignedBy: null });
    const ticked = new Set([occurrenceKey('nappies', TODAY)]);
    const done = (id: string, d: CalendarDate) => ticked.has(occurrenceKey(id, d));
    expect(plan([anyone], 'alex', done)).toEqual([]);
    expect(plan([anyone], 'sam', done)).toEqual([]);
  });

  it.each<[string, Reminder, WallTime | null, string | null]>([
    ['morning of', { kind: 'morning' }, wallTime('18:00'), '2026-12-04T07:00:00.000Z'],
    ['1 hour before', { kind: '1h' }, wallTime('18:00'), '2026-12-04T15:00:00.000Z'],
    ['at the time', { kind: 'at' }, wallTime('18:00'), '2026-12-04T16:00:00.000Z'],
    ['a set time', { kind: 'time', time: wallTime('12:30') }, null, '2026-12-04T10:30:00.000Z'],
    ['1 hour before, no due time', { kind: '1h' }, null, null],
    ['already past (07:00)', { kind: 'time', time: wallTime('07:00') }, null, null],
  ])('%s', (_, reminder, dueTime, expected) => {
    const [request] = plan([chore({ reminders: [reminder], dueTime })], 'alex');
    expect(request ? instantToMillis(request.fireAt) : null).toBe(expected ? instantToMillis(instant(expected)) : null);
  });

  it('says "Due today" for a task without a time', () => {
    expect(plan([chore({ dueTime: null, reminders: [{ kind: 'morning' }] })], 'alex')[0]?.body).toBe('Due today');
  });

  it('a daily task gets its reminders each day of the horizon, skipping done days', () => {
    const daily = chore({ rrule: 'FREQ=DAILY', dueDate: null, startDate: calendarDate('2026-12-01'), reminders: [{ kind: 'morning' }] });
    const tomorrow = calendarDate('2026-12-05');
    const requests = plan([daily], 'alex', (id, d) => d === tomorrow);
    // Today's 09:00 is still ahead (now is 08:00): today + 14 days, minus tomorrow.
    expect(requests).toHaveLength(TASK_REMINDER_HORIZON_DAYS + 1 - 1);
    expect(requests.some((r) => r.id.includes(tomorrow))).toBe(false);
  });

  it('baby tasks are urgent (they still fire at night); other tasks are not', () => {
    const dose = chore({ childId: 'robin', dueTime: wallTime('02:00'), dueDate: calendarDate('2026-12-05'), reminders: [{ kind: 'at' }] });
    expect(plan([dose], 'alex')[0]?.urgent).toBe(true);
    expect(plan([chore()], 'alex')[0]?.urgent).toBeUndefined();
  });

  it('property: only the doer, never in the past, at most two per open occurrence', () => {
    const arbChore = fc.record({
      assignee: fc.constantFrom<string | null>('alex', 'sam', null),
      reminders: fc.subarray<Reminder>([{ kind: 'morning' }, { kind: '1h' }, { kind: 'at' }, { kind: 'time', time: wallTime('21:15') }], { maxLength: 2 }),
      due: fc.constantFrom<WallTime | null>(null, wallTime('06:30'), wallTime('18:00'), wallTime('23:45')),
      daily: fc.boolean(),
    });
    fc.assert(
      fc.property(fc.array(arbChore, { maxLength: 6 }), fc.constantFrom('alex', 'sam'), fc.integer({ min: 0, max: 3 }), (specs, me, doneEvery) => {
        const chores = specs.map((spec, i) =>
          chore({
            id: `c${i}`,
            assigneeUserId: spec.assignee,
            reminders: spec.reminders,
            dueTime: spec.due,
            rrule: spec.daily ? 'FREQ=DAILY' : null,
            dueDate: spec.daily ? null : TODAY,
          }),
        );
        const done = (id: string, d: CalendarDate) => doneEvery > 0 && Number(d.slice(8)) % (doneEvery + 1) === 0;
        const requests = plan(chores, me, done);
        const perOccurrence = new Map<string, number>();
        for (const request of requests) {
          const [, id, date] = request.id.split(':');
          const owner = chores.find((c) => c.id === id)!;
          expect(owner.assigneeUserId === null || owner.assigneeUserId === me).toBe(true);
          expect(done(id!, date as CalendarDate)).toBe(false);
          expect(instantToMillis(request.fireAt)).toBeGreaterThan(instantToMillis(NOW));
          perOccurrence.set(`${id}:${date}`, (perOccurrence.get(`${id}:${date}`) ?? 0) + 1);
        }
        for (const count of perOccurrence.values()) expect(count).toBeLessThanOrEqual(2);
      }),
    );
  });
});

describe('asks (the partner messages as Today cards)', () => {
  const completed = (keys: string[]) => (id: string, d: CalendarDate) => keys.includes(occurrenceKey(id, d));

  it('"Sam asked you" lists a task someone else gave you until its first tick', () => {
    const given = chore();
    const mine = chore({ id: 'own', assignedBy: null });
    const p = planChores([given, mine], none, TODAY);
    expect(askedOfMe(p, new Set(), 'alex').map((e) => e.chore.id)).toEqual(['nappies']);
    expect(askedOfMe(p, new Set(), 'sam')).toEqual([]);
    expect(askedOfMe(p, new Set(['nappies']), 'alex')).toEqual([]);
    expect(askedRank(askedOfMe(p, new Set(), 'alex'), TZ)).toEqual({ tier: 2, soonest: instant('2026-12-04T16:00:00.000Z') });
    expect(askedRank([], TZ)).toBeNull();
  });

  it('"Alex finished…" for the creator who asked, when someone else ticked it today', () => {
    const watched = chore({ notifyWhenDone: true });
    const p = planChores([watched], completed([occurrenceKey('nappies', TODAY)]), TODAY);
    const today = [{ chore_id: 'nappies', completed_by: 'alex', completed_at: '2026-12-04 05:30:00+00' }];
    expect(creatorLines([watched], p, today, 'sam', NOW, TZ)).toEqual([{ kind: 'finished', chore: watched, by: 'alex' }]);
    // Not for the doer, not when the creator ticked it, not for yesterday's tick, not when switched off.
    expect(creatorLines([watched], p, today, 'alex', NOW, TZ)).toEqual([]);
    expect(creatorLines([watched], p, [{ ...today[0]!, completed_by: 'sam' }], 'sam', NOW, TZ)).toEqual([]);
    expect(creatorLines([watched], p, [{ ...today[0]!, completed_at: '2026-12-03T10:00:00Z' }], 'sam', NOW, TZ)).toEqual([]);
    expect(creatorLines([chore()], p, today, 'sam', NOW, TZ)).toEqual([]);
  });

  it('"…isn’t done yet" once the set time has passed and it is still open', () => {
    const watched = chore({ notifyIfNotDoneBy: wallTime('17:00') });
    const p = planChores([watched], none, TODAY);
    expect(creatorLines([watched], p, [], 'sam', NOW, TZ)).toEqual([]); // 08:00
    const evening = addMinutes(NOW, 9 * 60 + 5); // 17:05
    expect(creatorLines([watched], p, [], 'sam', evening, TZ)).toEqual([{ kind: 'late', chore: watched, doer: 'alex' }]);
    const done = planChores([watched], completed([occurrenceKey('nappies', TODAY)]), TODAY);
    expect(creatorLines([watched], done, [], 'sam', evening, TZ)).toEqual([]);
    // Anyone's task: "It's for anyone."
    const anyone = chore({ assigneeUserId: null, assignedBy: null, notifyIfNotDoneBy: wallTime('17:00') });
    expect(creatorLines([anyone], planChores([anyone], none, TODAY), [], 'sam', evening, TZ)).toEqual([
      { kind: 'late', chore: anyone, doer: null },
    ]);
  });
});
