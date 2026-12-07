// D11: "Skip this time", the single overdue row for a missed repeat, and the Chores screen's grouping. The writes run
// against a real SQLite (Node's built-in node:sqlite, the engine family PowerSync uses) so the stable completion id
// is what keeps a tick and a skip of one occurrence from both existing.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import * as fc from 'fast-check';

import { stableId } from '@/core/sync';
import {
  addDays,
  calendarDate,
  FixedClock,
  fromEpochDay,
  instant,
  timeZoneId,
  toEpochDay,
  type CalendarDate,
  type Instant,
} from '@/core/time';

import { occurrenceKey, type ClosedOccurrence } from '../logic/completion';
import {
  canSkip,
  countForYou,
  groupChores,
  homeCounts,
  matchesWhose,
  WEEK_AHEAD,
  WHOSE_ALL,
  WHOSE_ANYONE,
} from '../logic/groups';
import { planChores, type ChoreSchedule } from '../logic/occurrences';
import { createChoreWrites, type WriteDb } from '../repo';

const d = calendarDate;
const BUCHAREST = timeZoneId('Europe/Bucharest');

// --- a real SQLite -----------------------------------------------------------------------------------------

function openDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE chore_completions (id TEXT PRIMARY KEY, family_id TEXT, chore_id TEXT, occurrence_date TEXT,
      completed_by TEXT, completed_at TEXT, skipped INTEGER, created_at TEXT, updated_at TEXT, deleted_at TEXT,
      created_by TEXT);
  `);
  const run = (sql: string, params: unknown[] = []) => db.prepare(sql).run(...(params as SQLInputValue[]));
  const all = <T>(sql: string, params: unknown[] = []) =>
    db.prepare(sql).all(...(params as SQLInputValue[])) as T[];
  const tx = {
    execute: async (sql: string, params?: unknown[]) => run(sql, params),
    getAll: async <T>(sql: string, params?: unknown[]) => all<T>(sql, params),
    getOptional: async <T>(sql: string, params?: unknown[]) => all<T>(sql, params)[0] ?? null,
  };
  const writeDb: WriteDb = {
    execute: tx.execute,
    writeTransaction: async (callback) => {
      db.exec('BEGIN');
      try {
        const result = await callback(tx);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { all, writeDb };
}

const NOW = instant('2027-03-17T10:00:00Z');

function writesFor(writeDb: WriteDb, userId = 'alex', now: Instant = NOW) {
  const onCompleted = jest.fn();
  const writes = createChoreWrites(writeDb, {
    userId,
    familyId: 'fam',
    timeZone: BUCHAREST,
    clock: new FixedClock(now),
    onCompleted,
  });
  return { writes, onCompleted };
}

interface Row {
  id: string;
  completed_by: string;
  skipped: number;
  deleted_at: string | null;
}
const rowsOf = (all: ReturnType<typeof openDb>['all']) =>
  all<Row>('SELECT id, completed_by, skipped, deleted_at FROM chore_completions ORDER BY id');

describe('Skip this time (real SQL)', () => {
  const day = d('2027-03-15');
  const id = stableId('chore', 'bins', '2027-03-15');

  it('a skip writes the occurrence’s stable completion id with skipped = 1, and no credit event', async () => {
    const { all, writeDb } = openDb();
    const { writes, onCompleted } = writesFor(writeDb);
    expect(await writes.skipOccurrence('bins', day)).toBe('insert');
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'alex', skipped: 1, deleted_at: null }]);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('ticking a skipped occurrence changes nothing: one row, still the skip (the first wins)', async () => {
    const { all, writeDb } = openDb();
    await writesFor(writeDb, 'sam').writes.skipOccurrence('bins', day);
    const { writes, onCompleted } = writesFor(writeDb, 'alex');
    expect(await writes.tickOccurrence('bins', day)).toBe('none');
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'sam', skipped: 1, deleted_at: null }]);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('skipping a ticked occurrence changes nothing: it stays a tick', async () => {
    const { all, writeDb } = openDb();
    const sam = writesFor(writeDb, 'sam');
    await sam.writes.tickOccurrence('bins', day);
    expect(sam.onCompleted).toHaveBeenCalledWith('bins', day, 'sam');
    expect(await writesFor(writeDb, 'alex').writes.skipOccurrence('bins', day)).toBe('none');
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'sam', skipped: 0, deleted_at: null }]);
  });

  it('Undo of a skip reopens it; a tick then reuses the same row as a tick, with credit', async () => {
    const { all, writeDb } = openDb();
    const { writes, onCompleted } = writesFor(writeDb);
    await writes.skipOccurrence('bins', day);
    await writes.setChoreCompleted('bins', day, false);
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'alex', skipped: 1, deleted_at: NOW }]);
    expect(await writes.tickOccurrence('bins', day)).toBe('undelete');
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'alex', skipped: 0, deleted_at: null }]);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('Undo of a tick, then a skip: the same row becomes a skip, with no event', async () => {
    const { all, writeDb } = openDb();
    const { writes, onCompleted } = writesFor(writeDb);
    await writes.tickOccurrence('bins', day);
    await writes.setChoreCompleted('bins', day, false);
    onCompleted.mockClear();
    expect(await writes.skipOccurrence('bins', day)).toBe('undelete');
    expect(rowsOf(all)).toEqual([{ id, completed_by: 'alex', skipped: 1, deleted_at: null }]);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('property: any sequence of ticks, skips and reopens leaves at most one row per occurrence', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.constantFrom('tick', 'skip', 'reopen'), fc.constantFrom('alex', 'sam'), fc.nat(2)), {
          maxLength: 12,
        }),
        async (steps) => {
          const { all, writeDb } = openDb();
          for (const [action, who, offset] of steps) {
            const { writes } = writesFor(writeDb, who);
            const date = addDays(day, offset);
            if (action === 'tick') await writes.tickOccurrence('bins', date);
            else if (action === 'skip') await writes.skipOccurrence('bins', date);
            else await writes.setChoreCompleted('bins', date, false);
          }
          const rows = all<{ n: number }>('SELECT count(*) AS n FROM chore_completions GROUP BY occurrence_date');
          return rows.every((row) => row.n === 1);
        },
      ),
    );
  });
});

// --- the plan and the screen's groups ----------------------------------------------------------------------

interface TestChore extends ChoreSchedule {
  assigneeUserId: string | null;
}

function chore(id: string, extra: Partial<TestChore> = {}): TestChore {
  return {
    id,
    rrule: null,
    startDate: d('2027-01-04'),
    dueDate: null,
    sortKey: id,
    assigneeUserId: null,
    ...extra,
  };
}

const TODAY = d('2027-03-17'); // a Wednesday

function closedMap(entries: [string, string, Partial<ClosedOccurrence>][]): Map<string, ClosedOccurrence> {
  return new Map(
    entries.map(([choreId, date, fact]) => [
      occurrenceKey(choreId, d(date)),
      { choreId, date: d(date), by: 'alex', at: '2027-03-17T08:00:00Z', skipped: false, ...fact },
    ]),
  );
}
const isIn = (closed: Map<string, ClosedOccurrence>) => (id: string, date: CalendarDate) =>
  closed.has(occurrenceKey(id, date));

describe('a missed repeating chore is one overdue row', () => {
  it('every-other-day chore missed three times: one overdue row, for the latest miss', () => {
    const plan = planChores([chore('bins', { rrule: 'FREQ=DAILY;INTERVAL=2', startDate: d('2027-03-10') })], () => false, TODAY);
    // Due Mar 10, 12, 14 and 16, all missed; today (17th) isn't a day. The 16th is the one row (the overdue row
    // stands for the chore, so it isn't also listed as coming up).
    expect(plan.overdue.map((entry) => entry.date)).toEqual(['2027-03-16']);
    expect(plan.upcoming).toEqual([]);
  });

  it('skipping the latest miss moves it on: no older miss pops up in its place, no credit', () => {
    const closed = closedMap([['bins', '2027-03-16', { skipped: true }]]);
    const plan = planChores([chore('bins', { rrule: 'FREQ=DAILY;INTERVAL=2', startDate: d('2027-03-10') })], isIn(closed), TODAY);
    expect(plan.overdue).toEqual([]);
    expect(plan.upcoming.map((entry) => entry.date)).toEqual(['2027-03-18']);
  });

  it('property: however many occurrences were missed, a repeating chore has at most one overdue row', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 0, max: 20 }), (interval, startBack) => {
        const start = fromEpochDay(toEpochDay(TODAY) - startBack);
        const plan = planChores([chore('c', { rrule: `FREQ=DAILY;INTERVAL=${interval}`, startDate: start })], () => false, TODAY);
        return plan.overdue.length + plan.today.length <= 1;
      }),
    );
  });

  it('canSkip: only a repeating chore’s open occurrence, overdue or today', () => {
    const repeating = chore('r', { rrule: 'FREQ=DAILY' });
    expect(canSkip({ chore: repeating, date: TODAY, done: false }, TODAY)).toBe(true);
    expect(canSkip({ chore: repeating, date: d('2027-03-16'), done: false }, TODAY)).toBe(true);
    expect(canSkip({ chore: repeating, date: TODAY, done: true }, TODAY)).toBe(false);
    expect(canSkip({ chore: repeating, date: d('2027-03-18'), done: false }, TODAY)).toBe(false);
    expect(canSkip({ chore: chore('one', { dueDate: d('2027-03-16') }), date: d('2027-03-16'), done: false }, TODAY)).toBe(false);
  });
});

describe('groupChores', () => {
  const chores = [
    chore('bins', { rrule: 'FREQ=WEEKLY;BYDAY=MO', assigneeUserId: 'sam' }), // overdue (Mon 15th)
    chore('dishes', { rrule: 'FREQ=DAILY', startDate: d('2027-03-01') }), // today, anyone
    chore('laundry', { dueDate: TODAY, assigneeUserId: 'alex' }), // today, Alex
    chore('bath', { dueDate: d('2027-03-20'), assigneeUserId: 'alex' }), // this week
    chore('boiler', { dueDate: addDays(TODAY, WEEK_AHEAD + 1) }), // later
    chore('shelf'), // any time
    chore('plumber', { dueDate: d('2027-03-10'), assigneeUserId: 'alex' }), // overdue one-off, ticked this morning
  ];

  it('sorts into Overdue · Today · This week · Later · Any time · Done', () => {
    const closed = closedMap([
      ['dishes', '2027-03-17', { by: 'sam', at: '2027-03-17T07:00:00Z' }],
      ['plumber', '2027-03-10', { at: '2027-03-17T08:30:00Z' }],
    ]);
    const plan = planChores(chores, isIn(closed), TODAY);
    const groups = groupChores(plan, chores, closed, WHOSE_ALL, TODAY, BUCHAREST);
    const ids = (key: keyof typeof groups) => groups[key].map((entry) => entry.chore.id);
    expect(ids('overdue')).toEqual(['bins']);
    expect(ids('today')).toEqual(['laundry']);
    expect(ids('week')).toEqual(['bath']);
    expect(ids('later')).toEqual(['boiler']);
    expect(ids('anytime')).toEqual(['shelf']);
    // Most recently closed first: the plumber (08:30 UTC) before the dishes (07:00 UTC).
    expect(ids('done')).toEqual(['plumber', 'dishes']);
  });

  it('a skip of today’s occurrence is in Done too; a skip closed yesterday isn’t', () => {
    const closed = closedMap([
      ['dishes', '2027-03-17', { skipped: true }],
      ['bins', '2027-03-15', { skipped: true, at: '2027-03-16T09:00:00Z' }],
    ]);
    const plan = planChores(chores, isIn(closed), TODAY);
    const groups = groupChores(plan, chores, closed, WHOSE_ALL, TODAY, BUCHAREST);
    expect(groups.done.map((entry) => entry.chore.id)).toEqual(['dishes']);
    // The bins moved on to next Monday; only the plumber (a one-off, never skippable) is still overdue.
    expect(groups.overdue.map((entry) => entry.chore.id)).toEqual(['plumber']);
    expect(groups.week.map((entry) => `${entry.chore.id} ${entry.date}`)).toContain('bins 2027-03-22');
  });

  it('Whose: Mine, the partner’s, Anyone', () => {
    const plan = planChores(chores, () => false, TODAY);
    const all = (whose: string) =>
      Object.values(groupChores(plan, chores, new Map(), whose, TODAY, BUCHAREST))
        .flat()
        .map((entry) => entry.chore.id)
        .sort();
    expect(all('alex')).toEqual(['bath', 'laundry', 'plumber']);
    expect(all('sam')).toEqual(['bins']);
    expect(all(WHOSE_ANYONE)).toEqual(['boiler', 'dishes', 'shelf']);
    expect(matchesWhose(chore('x', { assigneeUserId: 'sam' }), WHOSE_ALL)).toBe(true);
  });

  it('counts: "2 for you today" and the Home row', () => {
    const plan = planChores(chores, () => false, TODAY);
    expect(countForYou(plan, 'alex')).toBe(2); // laundry, plumber (overdue)
    // Overdue: plumber (Alex's) counts, bins (Sam's own) doesn't. Today: dishes + laundry.
    expect(homeCounts(plan, 'alex')).toEqual({ overdue: 1, today: 2, mine: 2 });
    expect(homeCounts(plan, 'sam')).toEqual({ overdue: 1, today: 2, mine: 1 });
  });
});
