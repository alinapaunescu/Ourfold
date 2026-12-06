// Infant writes: moments and timers per child, one running timer per child and type, stop data, Undo, field-level
// edits (edited_at only when times change), merge, growth, and the infant.careEventLogged callback.
import { calendarDate, FixedClock, instant, timeZoneId } from '@/core/time';

import { startBreastfeedData } from '../logic/timers';
import { createInfantWrites, type WriteDb } from '../repo';
import { care, sleep } from './fixtures';

type Call = { sql: string; params: unknown[] };

function fakeDb(running: Record<string, string | undefined> = {}) {
  const calls: Call[] = [];
  const record = async (sql: string, params: unknown[] = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return {};
  };
  const tx = {
    execute: record,
    async getAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      await record(sql, params);
      const id = running[`${String(params[0])}|${String(params[1])}`];
      // Test double at the PowerSync boundary: the row shape the query selects.
      return (id ? [{ id }] : []) as T[];
    },
  };
  const db: WriteDb = { execute: record, writeTransaction: async (callback) => callback(tx) };
  return { db, calls };
}

const NOW = instant('2026-12-01T10:00:00Z');
const onLogged = jest.fn();
const make = (db: WriteDb) =>
  createInfantWrites(db, {
    userId: 'alina',
    familyId: 'fam',
    timeZone: timeZoneId('Europe/Bucharest'),
    clock: new FixedClock(NOW),
    onLogged,
  });

beforeEach(() => onLogged.mockClear());

const inserts = (calls: Call[]) => calls.filter((c) => c.sql.startsWith('INSERT INTO care_events'));

describe('logging', () => {
  it('logs a moment once per child, ending when it starts, in the device zone, and announces each', async () => {
    const { db, calls } = fakeDb();
    const ids = await make(db).logMoment(['ada', 'ben'], { type: 'diaper', data: { kind: 'wet' } });
    expect(ids).toHaveLength(2);
    const rows = inserts(calls);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.params).toEqual([
      ids[0],
      'fam',
      'ada',
      'diaper',
      NOW,
      NOW,
      'Europe/Bucharest',
      '{"kind":"wet"}',
      'alina',
      'alina',
      NOW,
    ]);
    expect(onLogged.mock.calls).toEqual([
      [ids[0], 'ada', 'diaper'],
      [ids[1], 'ben', 'diaper'],
    ]);
  });

  it('starts a timer (no end) unless one of that type already runs for the child', async () => {
    const { db, calls } = fakeDb({ 'ben|sleep': 'running-sleep' });
    const result = await make(db).startTimer(['ada', 'ben'], { type: 'sleep', data: {} });
    expect(result.existing).toEqual(['running-sleep']);
    expect(result.started).toHaveLength(1);
    const [row] = inserts(calls);
    expect(row?.params.slice(2, 6)).toEqual(['ada', 'sleep', NOW, null]);
    expect(onLogged).toHaveBeenCalledTimes(1);
  });

  it('logs a past entry for each child; a moment ends when it starts', async () => {
    const { db, calls } = fakeDb();
    const at = instant('2026-12-01T08:00:00Z');
    await make(db).createEntries(['ada'], {
      value: { type: 'bottle', data: { ml: 120, content: 'formula' } },
      startedAt: at,
      endedAt: null,
    });
    expect(inserts(calls)[0]?.params.slice(3, 6)).toEqual(['bottle', at, at]);
  });
});

describe('timers', () => {
  const start = instant('2026-12-01T09:40:00Z');
  const feed = care(
    { type: 'breastfeed', data: startBreastfeedData('left', start) },
    '2026-12-01T09:40:00Z',
    null,
    { id: 'feed' },
  );

  it('stops with ended_at and the per-side seconds; Undo resumes with the old data', async () => {
    const { db, calls } = fakeDb();
    const writes = make(db);
    await writes.stopTimer(feed);
    expect(calls[0]?.sql).toBe('UPDATE care_events SET ended_at = ?, data = ?, stopped_by = ? WHERE id = ?');
    expect(calls[0]?.params[0]).toBe(NOW);
    expect(calls[0]?.params[2]).toBe('alina');
    expect(JSON.parse(String(calls[0]?.params[1]))).toMatchObject({
      side: 'left',
      leftSeconds: 1200,
      rightSeconds: 0,
    });
    await writes.resumeTimer(feed);
    expect(calls[1]?.params).toEqual([null, JSON.stringify(feed.data), null, 'feed']);
  });

  it('switches the side of a running feed now', async () => {
    const { db, calls } = fakeDb();
    await make(db).switchSide(feed, 'right');
    const data = JSON.parse(String(calls[0]?.params[0])) as { switches: { side: string; at: string }[] };
    expect(data.switches.map((s) => s.side)).toEqual(['left', 'right']);
    expect(data.switches[1]?.at).toBe(NOW);
    await make(db).switchSide(sleep('2026-12-01T09:00:00Z', null), 'right');
    expect(calls).toHaveLength(1);
  });

  it('a start ends the other running timer in the same transaction; one Undo restores both', async () => {
    const { db, calls } = fakeDb();
    let transactions = 0;
    const counted: WriteDb = {
      ...db,
      writeTransaction: (callback) => {
        transactions += 1;
        return db.writeTransaction(callback);
      },
    };
    const writes = make(counted);
    const nap = sleep('2026-12-01T09:00:00Z', null, { id: 'nap' });
    const otherBaby = sleep('2026-12-01T09:00:00Z', null, { id: 'ben-nap', childId: 'ben' });
    const result = await writes.startTimer(
      [nap.childId],
      { type: 'breastfeed', data: startBreastfeedData('left', NOW) },
      NOW,
      [nap, otherBaby],
    );
    expect(transactions).toBe(1);
    expect(result.started).toHaveLength(1);
    expect(result.stopped).toEqual([nap]);
    const [stop] = calls.filter((c) => c.sql.startsWith('UPDATE care_events SET ended_at'));
    expect(stop?.params).toEqual([NOW, '{}', 'alina', 'nap']);

    calls.length = 0;
    await writes.undoStart(result.started, result.stopped);
    expect(transactions).toBe(2);
    expect(calls).toEqual([
      { sql: 'UPDATE care_events SET deleted_at = ? WHERE id = ?', params: [NOW, result.started[0]] },
      { sql: 'UPDATE care_events SET ended_at = ?, data = ?, stopped_by = ? WHERE id = ?', params: [null, '{}', null, 'nap'] },
    ]);
  });

  it('stops nothing when the timer was already running (nothing new started)', async () => {
    const { db, calls } = fakeDb({ [`${sleep('2026-12-01T09:00:00Z', null).childId}|breastfeed`]: 'feed-running' });
    const nap = sleep('2026-12-01T09:00:00Z', null, { id: 'nap' });
    const result = await make(db).startTimer(
      [nap.childId],
      { type: 'breastfeed', data: startBreastfeedData('left', NOW) },
      NOW,
      [nap],
    );
    expect(result).toEqual({ started: [], existing: ['feed-running'], stopped: [] });
    expect(calls.filter((c) => c.sql.startsWith('UPDATE'))).toHaveLength(0);
  });

  it('merge soft-deletes the later timers in one transaction', async () => {
    const { db, calls } = fakeDb();
    const keep = sleep('2026-12-01T09:00:00Z', null, { id: 'a' });
    const other = sleep('2026-12-01T09:01:00Z', null, { id: 'b' });
    await make(db).mergeTimers({ childId: keep.childId, type: 'sleep', keep, remove: [other] });
    expect(calls).toEqual([{ sql: 'UPDATE care_events SET deleted_at = ? WHERE id = ?', params: [NOW, 'b'] }]);
  });
});

describe('editing', () => {
  const entry = care({ type: 'bottle', data: { ml: 90, content: 'formula' } }, '2026-12-01T08:00:00Z', undefined, {
    id: 'e1',
  });

  it('writes only changed columns; data alone does not set edited_at', async () => {
    const { db, calls } = fakeDb();
    await make(db).updateEntry(entry, {
      childId: entry.childId,
      value: { type: 'bottle', data: { ml: 120, content: 'formula' } },
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
    });
    expect(calls).toEqual([
      { sql: 'UPDATE care_events SET data = ? WHERE id = ?', params: ['{"ml":120,"content":"formula"}', 'e1'] },
    ]);
  });

  it('changing the times sets edited_at (not a second timer stop)', async () => {
    const { db, calls } = fakeDb();
    const later = instant('2026-12-01T08:30:00Z');
    await make(db).updateEntry(entry, { childId: 'ben', value: entry, startedAt: later, endedAt: later });
    expect(calls[0]?.sql).toBe(
      'UPDATE care_events SET child_id = ?, started_at = ?, ended_at = ?, edited_at = ? WHERE id = ?',
    );
    expect(calls[0]?.params).toEqual(['ben', later, later, NOW, 'e1']);
  });

  it('turning "Still running" off in the editor is a stop by this parent; on again clears the stopper', async () => {
    const { db, calls } = fakeDb();
    const writes = make(db);
    const nap = sleep('2026-12-01T09:00:00Z', null, { id: 'nap' });
    const end = instant('2026-12-01T09:45:00Z');
    await writes.updateEntry(nap, { childId: nap.childId, value: nap, startedAt: nap.startedAt, endedAt: end });
    expect(calls[0]?.sql).toBe('UPDATE care_events SET ended_at = ?, stopped_by = ?, edited_at = ? WHERE id = ?');
    expect(calls[0]?.params).toEqual([end, 'alina', NOW, 'nap']);
    const stopped = { ...nap, endedAt: end, stoppedBy: 'alina' };
    await writes.updateEntry(stopped, { childId: nap.childId, value: nap, startedAt: nap.startedAt, endedAt: null });
    expect(calls[1]?.params).toEqual([null, null, NOW, 'nap']);
  });

  it('an unchanged form writes nothing; delete and restore are soft', async () => {
    const { db, calls } = fakeDb();
    const writes = make(db);
    await writes.updateEntry(entry, { childId: entry.childId, value: entry, startedAt: entry.startedAt, endedAt: null });
    expect(calls).toEqual([]); // a moment's end is its start
    await writes.deleteEntry('e1');
    await writes.restoreEntry('e1');
    expect(calls.map((c) => c.params)).toEqual([
      [NOW, 'e1'],
      [null, 'e1'],
    ]);
  });
});

describe('growth', () => {
  it('adds, edits only changed values, and soft-deletes', async () => {
    const { db, calls } = fakeDb();
    const writes = make(db);
    const input = {
      childId: 'ada',
      measuredOn: calendarDate('2026-11-30'),
      weightG: 4870,
      lengthMm: 560,
      headMm: null,
    };
    const id = await writes.addMeasurement(input);
    expect(calls[0]?.params).toEqual([id, 'fam', 'ada', '2026-11-30', 4870, 560, null, 'alina', NOW]);
    await writes.updateMeasurement({ id, ...input }, { ...input, headMm: 380 });
    expect(calls[1]).toEqual({ sql: 'UPDATE growth_measurements SET head_mm = ? WHERE id = ?', params: [380, id] });
    expect(await writes.deleteMeasurement(id)).toEqual({ noteIds: [] });
    await writes.restoreMeasurement(id);
    expect(calls.slice(2).map((c) => c.params)).toEqual([
      [id], // D10: the weight notes linked to it
      [NOW, id],
      [null, id],
    ]);
  });

  it('deletes the weight notes that are the same record, and Undo brings them back (D10)', async () => {
    const { db, calls } = fakeDb({ 'm1|undefined': 'n1' });
    const writes = make(db);
    const { noteIds } = await writes.deleteMeasurement('m1');
    expect(noteIds).toEqual(['n1']);
    await writes.restoreMeasurement('m1', noteIds);
    expect(calls.slice(1).map((c) => [c.sql, c.params])).toEqual([
      ['UPDATE growth_measurements SET deleted_at = ? WHERE id = ?', [NOW, 'm1']],
      ['UPDATE child_notes SET deleted_at = ? WHERE id = ?', [NOW, 'n1']],
      ['UPDATE growth_measurements SET deleted_at = ? WHERE id = ?', [null, 'm1']],
      ['UPDATE child_notes SET deleted_at = ? WHERE id = ?', [null, 'n1']],
    ]);
  });
});
