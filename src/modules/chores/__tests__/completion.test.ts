// Completion idempotency (Phase 5 acceptance): the same occurrence always gets the same row, whoever completes it.
import * as fc from 'fast-check';

import { stableId } from '@/core/sync';
import { calendarDate } from '@/core/time';

import { completionId, planCompletionWrite, type CompletionWrite } from '../logic/completion';

describe('completionId', () => {
  it('is stableId("chore", choreId, occurrenceDate)', () => {
    expect(completionId('c1', calendarDate('2027-03-15'))).toBe(stableId('chore', 'c1', '2027-03-15'));
  });

  it('differs per occurrence and per chore, and is a UUID', () => {
    const a = completionId('c1', calendarDate('2027-03-15'));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(completionId('c1', calendarDate('2027-03-22'))).not.toBe(a);
    expect(completionId('c2', calendarDate('2027-03-15'))).not.toBe(a);
  });
});

describe('planCompletionWrite', () => {
  it.each<[{ deleted_at: string | null } | null, boolean, CompletionWrite]>([
    [null, true, 'insert'],
    [{ deleted_at: null }, true, 'none'],
    [{ deleted_at: '2027-03-15T08:00:00Z' }, true, 'undelete'],
    [{ deleted_at: null }, false, 'delete'],
    [{ deleted_at: '2027-03-15T08:00:00Z' }, false, 'none'],
    [null, false, 'none'],
  ])('%o, completed=%p → %p', (existing, completed, expected) => {
    expect(planCompletionWrite(existing, completed)).toBe(expected);
  });
});

// A device's local rows and the server, as plain maps keyed by id, to replay the two-parent scenario.
type Row = { deleted_at: string | null; completed_by: string };

function completeOn(rows: Map<string, Row>, choreId: string, date: string, who: string, completed = true) {
  const id = completionId(choreId, calendarDate(date));
  const existing = rows.get(id) ?? null;
  const write = planCompletionWrite(existing, completed);
  if (write === 'insert' || write === 'undelete') rows.set(id, { deleted_at: null, completed_by: who });
  if (write === 'delete' && existing) rows.set(id, { ...existing, deleted_at: 'now' });
  return { id, write };
}

/** The server's upsert merge for a live row: the first completion is kept (migration 0014). */
function upload(server: Map<string, Row>, id: string, row: Row) {
  const current = server.get(id);
  if (current && current.deleted_at === null && row.deleted_at === null) return;
  server.set(id, row);
}

describe('two parents complete the same occurrence offline', () => {
  it('both devices write the same id; after upload there is one completed row', () => {
    const phoneA = new Map<string, Row>();
    const phoneB = new Map<string, Row>();
    const server = new Map<string, Row>();
    const a = completeOn(phoneA, 'bins', '2027-03-15', 'alex');
    const b = completeOn(phoneB, 'bins', '2027-03-15', 'sam');
    expect(a.id).toBe(b.id);
    upload(server, a.id, phoneA.get(a.id)!);
    upload(server, b.id, phoneB.get(b.id)!);
    expect([...server.entries()]).toEqual([[a.id, { deleted_at: null, completed_by: 'alex' }]]);
  });

  it('property: any number of completions by anyone, in any order, leave one row per occurrence', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            who: fc.constantFrom('alex', 'sam'),
            day: fc.constantFrom('2027-03-15', '2027-03-22'),
          }),
          { minLength: 1, maxLength: 12 },
        ),
        (taps) => {
          const server = new Map<string, Row>();
          const phones = { alex: new Map<string, Row>(), sam: new Map<string, Row>() };
          for (const tap of taps) {
            const { id } = completeOn(phones[tap.who], 'bins', tap.day, tap.who);
            upload(server, id, phones[tap.who].get(id)!);
          }
          const days = new Set(taps.map((t) => t.day));
          expect(server.size).toBe(days.size);
          for (const row of server.values()) expect(row.deleted_at).toBeNull();
        },
      ),
    );
  });

  it('completing twice on one phone is a no-op', () => {
    const phone = new Map<string, Row>();
    expect(completeOn(phone, 'bins', '2027-03-15', 'alex').write).toBe('insert');
    expect(completeOn(phone, 'bins', '2027-03-15', 'alex').write).toBe('none');
    expect(phone.size).toBe(1);
  });
});
