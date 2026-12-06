// D10 notes: the pure pieces (search patterns, groups by month in the viewer's zone, steppers, the save check),
// then the repo's SQL and writes against a real SQLite database (Node's built-in node:sqlite, the same engine
// family as PowerSync's): search with LIKE on the words, the kind and the numbers; the filters; a weight note is
// one measurement plus one note, in one transaction; edits, pins, deletes and their Undo.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import * as fc from 'fast-check';

import {
  calendarDate,
  FixedClock,
  instant,
  instantFromMillis,
  timeZoneId,
  type Instant,
} from '@/core/time';

import type { Measurement } from '../logic/growth';
import {
  groupNotes,
  kindsMatching,
  likeContains,
  noteError,
  NOTE_KINDS,
  pinnedForBabyTab,
  stepLength,
  stepperStart,
  stepWeight,
  weightChange,
  weightSearchText,
  type ChildNote,
  type NoteKind,
} from '../logic/notes';
import {
  childNotesQuery,
  createInfantWrites,
  parseNoteRows,
  type NoteSearch,
  type WriteDb,
} from '../repo';

const BUCHAREST = timeZoneId('Europe/Bucharest');
const LABELS: Record<NoteKind, string> = {
  weight: 'Weight and size',
  health: 'Health',
  feeding: 'Feeding',
  sleep: 'Sleep',
  other: 'Other',
};
const labelOf = (kind: NoteKind) => LABELS[kind];

function note(id: string, createdAt: string, extra: Partial<ChildNote> = {}): ChildNote {
  return {
    id,
    childId: 'ada',
    kind: 'other',
    text: id,
    pinned: false,
    measurementId: null,
    createdAt: instant(createdAt),
    createdBy: 'alina',
    editedBy: null,
    weightG: null,
    lengthMm: null,
    measuredOn: null,
    ...extra,
  };
}

const measurement = (
  id: string,
  on: string,
  weightG: number | null,
  lengthMm: number | null = null,
): Measurement => ({
  id,
  childId: 'ada',
  measuredOn: calendarDate(on),
  weightG,
  lengthMm,
  headMm: null,
});

// --- pure ------------------------------------------------------------------------------------------------------

describe('search pieces', () => {
  it('escapes LIKE wildcards and the escape character', () => {
    expect(likeContains('teat')).toBe('%teat%');
    expect(likeContains('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });

  it('matches kinds by their name in the reader language, ignoring case', () => {
    expect(kindsMatching('weight', labelOf)).toEqual(['weight']);
    expect(kindsMatching('  HEAL ', labelOf)).toEqual(['health']);
    expect(kindsMatching('e', labelOf)).toEqual(['weight', 'health', 'feeding', 'sleep', 'other']);
    expect(kindsMatching('', labelOf)).toEqual([]);
    expect(kindsMatching('nap', labelOf)).toEqual([]);
  });

  it('reads a decimal comma as the list writes weights', () => {
    expect(weightSearchText(' 4,9 kg ')).toBe('4.9 kg');
    expect(weightSearchText('Dr Lee, Tuesdays')).toBe('Dr Lee, Tuesdays');
  });
});

const JAN_2027_MS = 1_798_761_600_000; // 2027-01-01T00:00Z

describe('groups', () => {
  const notes = [
    note('dec-pinned', '2026-12-05T09:00:00Z', { pinned: true }),
    note('dec', '2026-12-04T09:00:00Z'),
    // 23:30 UTC on Nov 30 is already December 1 in Bucharest.
    note('dec-1-local', '2026-11-30T23:30:00Z'),
    note('nov', '2026-11-13T09:00:00Z'),
    note('nov-pinned', '2026-11-02T09:00:00Z', { pinned: true }),
  ];

  it('puts pinned notes first, then each month in the viewer zone, newest first', () => {
    const groups = groupNotes(notes, BUCHAREST, true);
    expect(groups.map((g) => [g.key, g.notes.map((n) => n.id)])).toEqual([
      ['pinned', ['dec-pinned', 'nov-pinned']],
      ['2026-12-01', ['dec', 'dec-1-local']],
      ['2026-11-01', ['nov']],
    ]);
  });

  it('keeps pinned notes in their month while searching or filtering', () => {
    const groups = groupNotes(notes, timeZoneId('UTC'), false);
    expect(groups.map((g) => [g.key, g.notes.map((n) => n.id)])).toEqual([
      ['2026-12-01', ['dec-pinned', 'dec']],
      ['2026-11-01', ['dec-1-local', 'nov', 'nov-pinned']],
    ]);
  });

  it('shows every note exactly once, in any zone (property)', () => {
    const zones = [
      'UTC',
      'Europe/Bucharest',
      'Pacific/Kiritimati',
      'Pacific/Pago_Pago',
      'America/New_York',
    ];
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 400 * 86_400 }), fc.boolean()), {
          maxLength: 30,
        }),
        fc.constantFrom(...zones),
        fc.boolean(),
        (items, zone, pinnedFirst) => {
          const list = items.map(([seconds, pinned], i) =>
            note(`n${i}`, '2027-01-01T00:00:00Z', {
              pinned,
              createdAt: instantFromMillis(JAN_2027_MS + seconds * 1000),
            }),
          );
          const shown = groupNotes(list, timeZoneId(zone), pinnedFirst).flatMap((g) =>
            g.notes.map((n) => n.id),
          );
          expect([...shown].sort()).toEqual(list.map((n) => n.id).sort());
        },
      ),
    );
  });

  it('shows the newest two pinned notes on the Baby tab', () => {
    expect(pinnedForBabyTab(notes).map((n) => n.id)).toEqual(['dec-pinned', 'nov-pinned']);
    expect(
      pinnedForBabyTab([...notes, note('x', '2026-12-06T09:00:00Z', { pinned: true })]).length,
    ).toBe(2);
  });
});

describe('weights', () => {
  const rows = [
    measurement('m3', '2026-12-04', 4900, 560),
    measurement('m2', '2026-11-27', null, 550),
    measurement('m1', '2026-11-13', 4400, 540),
  ];

  it('says how the weight changed since the measurement before', () => {
    const weightNote = note('w', '2026-12-04T09:00:00Z', {
      kind: 'weight',
      measurementId: 'm3',
      weightG: 4900,
      measuredOn: calendarDate('2026-12-04'),
    });
    expect(weightChange(weightNote, rows)).toEqual({
      deltaG: 500,
      since: calendarDate('2026-11-13'),
    });
    expect(weightChange({ ...weightNote, weightG: 4300 }, rows)).toEqual({
      deltaG: -100,
      since: calendarDate('2026-11-13'),
    });
    expect(
      weightChange(
        { ...weightNote, measuredOn: calendarDate('2026-11-13'), measurementId: 'm1' },
        rows,
      ),
    ).toBe(null);
    expect(weightChange(note('plain', '2026-12-04T09:00:00Z'), rows)).toBe(null);
  });

  it('starts the steppers at the last weight and the last length, or empty (never a suggested weight)', () => {
    expect(stepperStart(rows)).toEqual({ weightG: 4900, lengthMm: 560 });
    expect(stepperStart([rows[1]!, rows[2]!])).toEqual({ weightG: 4400, lengthMm: 550 });
    expect(stepperStart([])).toEqual({ weightG: null, lengthMm: null });
  });

  it('steps 0.1 kg and 1 cm within the server ranges', () => {
    expect(stepWeight(4900, 1)).toBe(5000);
    expect(stepWeight(4870, -1)).toBe(4770);
    expect(stepWeight(300, -1)).toBe(300);
    expect(stepWeight(40_000, 1)).toBe(40_000);
    expect(stepLength(560, 1)).toBe(570);
    expect(stepLength(200, -1)).toBe(200);
    expect(stepLength(1500, 1)).toBe(1500);
  });
});

describe('the save check', () => {
  it('blocks an empty note, and a weight note without numbers', () => {
    expect(noteError({ kind: 'other', text: '   ', weightG: null, lengthMm: null })).toBe('empty');
    expect(
      noteError({ kind: 'health', text: 'Check-up went well.', weightG: null, lengthMm: null }),
    ).toBe(null);
    expect(noteError({ kind: 'weight', text: '', weightG: null, lengthMm: null })).toBe(
      'noMeasurement',
    );
    expect(noteError({ kind: 'weight', text: '', weightG: 4900, lengthMm: null })).toBe(null);
    expect(noteError({ kind: 'weight', text: '', weightG: null, lengthMm: 560 })).toBe(null);
    expect(
      noteError({ kind: 'sleep', text: 'z'.repeat(2001), weightG: null, lengthMm: null }),
    ).toBe('tooLong');
    expect(
      noteError({ kind: 'sleep', text: 'z'.repeat(2000), weightG: null, lengthMm: null }),
    ).toBe(null);
  });
});

// --- SQL (a real SQLite) ---------------------------------------------------------------------------------------

function openDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE growth_measurements (id TEXT PRIMARY KEY, family_id TEXT, child_id TEXT, measured_on TEXT,
      weight_g INTEGER, length_mm INTEGER, head_mm INTEGER, created_at TEXT, updated_at TEXT, deleted_at TEXT,
      created_by TEXT);
    CREATE TABLE child_notes (id TEXT PRIMARY KEY, family_id TEXT, child_id TEXT, kind TEXT, text TEXT,
      pinned INTEGER, measurement_id TEXT, edited_by TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT,
      created_by TEXT);
  `);
  let transactions = 0;
  const run = (sql: string, params: unknown[] = []) =>
    db.prepare(sql).run(...(params as SQLInputValue[]));
  const all = <T>(sql: string, params: unknown[] = []) =>
    db.prepare(sql).all(...(params as SQLInputValue[])) as T[];
  const tx = {
    execute: async (sql: string, params?: unknown[]) => run(sql, params),
    getAll: async <T>(sql: string, params?: unknown[]) => all<T>(sql, params),
  };
  const writeDb: WriteDb = {
    execute: tx.execute,
    writeTransaction: async (callback) => {
      transactions += 1;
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
  return { db, run, all, writeDb, transactions: () => transactions };
}

const NOW = instant('2026-12-06T21:30:00Z'); // 23:30 in Bucharest

function writesFor(writeDb: WriteDb, now: Instant = NOW, userId = 'alina') {
  return createInfantWrites(writeDb, {
    userId,
    familyId: 'fam',
    timeZone: BUCHAREST,
    clock: new FixedClock(now),
    onLogged: jest.fn(),
  });
}

describe('notes in SQL', () => {
  function seeded() {
    const store = openDb();
    const m = (
      id: string,
      weight: number | null,
      length: number | null,
      deleted: string | null = null,
    ) =>
      store.run(
        `INSERT INTO growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm, deleted_at)
         VALUES (?, 'fam', 'ada', '2026-11-27', ?, ?, ?)`,
        [id, weight, length, deleted],
      );
    const n = (
      id: string,
      kind: string,
      text: string,
      createdAt: string,
      extra: { pinned?: number; measurement?: string; child?: string; deleted?: string } = {},
    ) =>
      store.run(
        `INSERT INTO child_notes (id, family_id, child_id, kind, text, pinned, measurement_id, created_at,
                                  created_by, deleted_at)
         VALUES (?, 'fam', ?, ?, ?, ?, ?, ?, 'sam', ?)`,
        [
          id,
          extra.child ?? 'ada',
          kind,
          text,
          extra.pinned ?? 0,
          extra.measurement ?? null,
          createdAt,
          extra.deleted ?? null,
        ],
      );
    m('m1', 4870, 560);
    m('m2', 4400, null, '2026-12-01T00:00:00Z');
    // Server rows come back as 'YYYY-MM-DD hh:mm:ss.sssZ', the app's own as ISO: both order by time.
    n(
      'teat',
      'feeding',
      'Slower teat on bottles: much less spitting up.',
      '2026-12-01 08:00:00.000Z',
      { pinned: 1 },
    );
    n('clinic', 'weight', 'Weighed at the clinic.', '2026-11-27T10:00:00.000Z', {
      measurement: 'm1',
    });
    n(
      'lee',
      'other',
      'Paediatrician: Dr Lee. 50% of visits on Tuesdays_mornings.',
      '2026-12-04T09:00:00.000Z',
      {
        pinned: 1,
      },
    );
    n('noise', 'sleep', 'Settles faster with white noise.', '2026-11-30T20:00:00.000Z');
    n('old-weight', 'weight', '', '2026-11-13T10:00:00.000Z', { measurement: 'm2' });
    n('ben', 'other', 'Ben wakes more easily.', '2026-12-03T09:00:00.000Z', { child: 'ben' });
    n('gone', 'health', 'Deleted', '2026-12-05T09:00:00.000Z', { deleted: '2026-12-05T10:00:00Z' });
    return store;
  }

  const find = (store: ReturnType<typeof openDb>, search: NoteSearch) => {
    const kinds = kindsMatching(search.query ?? '', labelOf);
    const { sql, params } = childNotesQuery('ada', search, kinds);
    return parseNoteRows(store.all(sql, params));
  };
  const ids = (store: ReturnType<typeof openDb>, search: NoteSearch) =>
    find(store, search).map((n) => n.id);

  it("lists the child's notes newest first, without deleted ones or the other baby's", () => {
    const store = seeded();
    expect(ids(store, {})).toEqual(['lee', 'teat', 'noise', 'clinic', 'old-weight']);
  });

  it('carries the linked measurement, and none once it is deleted', () => {
    const notes = find(seeded(), {});
    const clinic = notes.find((n) => n.id === 'clinic');
    expect(clinic).toMatchObject({
      kind: 'weight',
      weightG: 4870,
      lengthMm: 560,
      measuredOn: '2026-11-27',
    });
    expect(notes.find((n) => n.id === 'old-weight')).toMatchObject({
      weightG: null,
      measuredOn: null,
    });
    expect(notes.find((n) => n.id === 'teat')).toMatchObject({
      pinned: true,
      createdBy: 'sam',
      editedBy: null,
    });
  });

  it('searches the words, ignoring case', () => {
    const store = seeded();
    expect(ids(store, { query: 'TEAT' })).toEqual(['teat']);
    expect(ids(store, { query: 'dr lee' })).toEqual(['lee']);
    expect(ids(store, { query: 'nothing like this' })).toEqual([]);
  });

  it('searches the kind by name', () => {
    const store = seeded();
    expect(ids(store, { query: 'weight' })).toEqual(['clinic', 'old-weight']);
    expect(ids(store, { query: 'Sleep' })).toEqual(['noise']);
  });

  it('searches the weight and length as the list writes them, with a dot or a comma', () => {
    const store = seeded();
    expect(ids(store, { query: '4.87' })).toEqual(['clinic']);
    expect(ids(store, { query: '4,87 kg' })).toEqual(['clinic']);
    expect(ids(store, { query: '56 cm' })).toEqual(['clinic']);
    // A note without numbers never matches a number ("0 kg" for a missing weight).
    expect(ids(store, { query: '0 kg' })).toEqual([]);
  });

  it('takes % and _ literally', () => {
    const store = seeded();
    expect(ids(store, { query: '50%' })).toEqual(['lee']);
    expect(ids(store, { query: 'tuesdays_' })).toEqual(['lee']);
    expect(ids(store, { query: '_' })).toEqual(['lee']);
  });

  it('filters by pinned and by kind, together with a search', () => {
    const store = seeded();
    expect(ids(store, { pinnedOnly: true })).toEqual(['lee', 'teat']);
    expect(ids(store, { kind: 'weight' })).toEqual(['clinic', 'old-weight']);
    expect(ids(store, { kind: 'weight', query: 'clinic' })).toEqual(['clinic']);
    expect(ids(store, { pinnedOnly: true, query: 'bottles' })).toEqual(['teat']);
    expect(ids(store, { kind: 'health' })).toEqual([]);
  });
});

describe('note writes', () => {
  const count = (store: ReturnType<typeof openDb>, table: string) =>
    store.all<{ n: number }>(`SELECT count(*) AS n FROM ${table} WHERE deleted_at IS NULL`)[0]?.n;

  it('a weight note is one measurement (today, in this zone) plus one note linked to it, in one transaction', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    const added = await writes.addNote({
      childId: 'ada',
      kind: 'weight',
      text: '  Weighed at the clinic. ',
      pinned: true,
      measurement: { weightG: 4900, lengthMm: 560 },
    });
    expect(store.transactions()).toBe(1);
    expect(
      store.all(
        'SELECT id, family_id, child_id, measured_on, weight_g, length_mm, created_by FROM growth_measurements',
      ),
    ).toEqual([
      {
        id: added.measurementId,
        family_id: 'fam',
        child_id: 'ada',
        measured_on: '2026-12-06',
        weight_g: 4900,
        length_mm: 560,
        created_by: 'alina',
      },
    ]);
    const [saved] = find(store, {});
    expect(saved).toMatchObject({
      id: added.noteId,
      kind: 'weight',
      text: 'Weighed at the clinic.',
      pinned: true,
      measurementId: added.measurementId,
      weightG: 4900,
      createdBy: 'alina',
    });
  });

  it('measures on the local day: 01:30 in Bucharest is still the next day after 23:30 UTC', async () => {
    const store = openDb();
    await writesFor(store.writeDb, instant('2026-12-06T23:30:00Z')).addNote({
      childId: 'ada',
      kind: 'weight',
      text: '',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: null },
    });
    expect(store.all('SELECT measured_on FROM growth_measurements')).toEqual([
      { measured_on: '2026-12-07' },
    ]);
  });

  it('other kinds write no measurement', async () => {
    const store = openDb();
    const added = await writesFor(store.writeDb).addNote({
      childId: 'ada',
      kind: 'health',
      text: 'Check-up went well.',
      pinned: false,
      measurement: null,
    });
    expect(added.measurementId).toBe(null);
    expect(count(store, 'growth_measurements')).toBe(0);
    expect(count(store, 'child_notes')).toBe(1);
  });

  it('Undo of an add removes the note and its measurement', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    const added = await writes.addNote({
      childId: 'ada',
      kind: 'weight',
      text: '',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: 560 },
    });
    await writes.undoAddNote(added);
    expect(count(store, 'child_notes')).toBe(0);
    expect(count(store, 'growth_measurements')).toBe(0);
  });

  it('an edit writes only what changed, and "edited by" only for words, kind or numbers, not a pin', async () => {
    const store = openDb();
    const alina = writesFor(store.writeDb);
    await alina.addNote({
      childId: 'ada',
      kind: 'other',
      text: 'Dr Lee',
      pinned: false,
      measurement: null,
    });
    const sam = writesFor(store.writeDb, NOW, 'sam');
    let [current] = find(store, {});
    await sam.setNotePinned(current!.id, true);
    [current] = find(store, {});
    expect(current).toMatchObject({ pinned: true, editedBy: null });
    await sam.updateNote(current!, {
      kind: 'other',
      text: 'Dr Lee, Tuesdays',
      pinned: true,
      measurement: null,
    });
    [current] = find(store, {});
    expect(current).toMatchObject({
      text: 'Dr Lee, Tuesdays',
      editedBy: 'sam',
      createdBy: 'alina',
    });
  });

  it("a weight note's new numbers update its measurement, so Growth shows the same record", async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    const added = await writes.addNote({
      childId: 'ada',
      kind: 'weight',
      text: '',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: 560 },
    });
    const [before] = find(store, {});
    await writes.updateNote(before!, {
      kind: 'weight',
      text: '',
      pinned: false,
      measurement: { weightG: 5000, lengthMm: 560 },
    });
    expect(store.all('SELECT id, weight_g, length_mm FROM growth_measurements')).toEqual([
      { id: added.measurementId, weight_g: 5000, length_mm: 560 },
    ]);
    expect(find(store, {})[0]).toMatchObject({ weightG: 5000, editedBy: 'alina' });
  });

  it('a note that becomes a weight note gets a measurement; one that stops being one lets go of it', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    await writes.addNote({
      childId: 'ada',
      kind: 'other',
      text: 'Clinic',
      pinned: false,
      measurement: null,
    });
    let [current] = find(store, {});
    await writes.updateNote(current!, {
      kind: 'weight',
      text: 'Clinic',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: null },
    });
    [current] = find(store, {});
    expect(current).toMatchObject({ kind: 'weight', weightG: 4900 });
    expect(count(store, 'growth_measurements')).toBe(1);
    await writes.updateNote(current!, {
      kind: 'health',
      text: 'Clinic',
      pinned: false,
      measurement: null,
    });
    [current] = find(store, {});
    expect(current).toMatchObject({ kind: 'health', measurementId: null, weightG: null });
    expect(count(store, 'growth_measurements')).toBe(1); // still on Growth
  });

  it('deletes a weight note with its measurement, and Undo brings both back', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    await writes.addNote({
      childId: 'ada',
      kind: 'weight',
      text: 'Clinic',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: 560 },
    });
    const [saved] = find(store, {});
    await writes.deleteNote(saved!);
    expect(count(store, 'child_notes')).toBe(0);
    expect(count(store, 'growth_measurements')).toBe(0);
    await writes.restoreNote(saved!);
    expect(find(store, {})[0]).toMatchObject({ id: saved!.id, weightG: 4900 });
    expect(count(store, 'growth_measurements')).toBe(1);
  });

  it('deleting the measurement in Growth deletes its note too; Undo restores both', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    const added = await writes.addNote({
      childId: 'ada',
      kind: 'weight',
      text: '',
      pinned: false,
      measurement: { weightG: 4900, lengthMm: null },
    });
    const { noteIds } = await writes.deleteMeasurement(added.measurementId!);
    expect(noteIds).toEqual([added.noteId]);
    expect(find(store, {})).toEqual([]);
    await writes.restoreMeasurement(added.measurementId!, noteIds);
    expect(find(store, {})[0]).toMatchObject({ id: added.noteId, weightG: 4900 });
  });

  it('every kind round-trips through the parser', async () => {
    const store = openDb();
    const writes = writesFor(store.writeDb);
    for (const kind of NOTE_KINDS)
      await writes.addNote({ childId: 'ada', kind, text: kind, pinned: false, measurement: null });
    expect(
      find(store, {})
        .map((n) => n.kind)
        .sort(),
    ).toEqual([...NOTE_KINDS].sort());
  });

  function find(store: ReturnType<typeof openDb>, search: NoteSearch) {
    const { sql, params } = childNotesQuery(
      'ada',
      search,
      kindsMatching(search.query ?? '', labelOf),
    );
    return parseNoteRows(store.all(sql, params));
  }
});
