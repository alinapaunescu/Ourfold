import { FixedClock, instant } from '@/core/time';

import {
  createConnector,
  uploadNextTransaction,
  type ConnectorDeps,
  type SupabaseLike,
  type UploadDatabase,
} from '../connector';
import { JSON_TEXT_COLUMNS, UPLOADABLE_TABLES } from '../tables';
import { syncIndicator, type SyncFacts } from '../syncStatus';
import { classifyUploadError, decodeJsonColumns, planWrite, type UploadOp } from '../uploadPolicy';

const uploadable = new Set(['children', 'profiles']);

describe('planWrite', () => {
  it.each<[string, UploadOp, unknown]>([
    [
      'PUT → upsert with the id',
      { op: 'PUT', table: 'children', id: 'c1', opData: { name: 'Robin' } },
      { kind: 'upsert', table: 'children', values: { name: 'Robin', id: 'c1' } },
    ],
    [
      'PATCH → update of the changed columns only',
      { op: 'PATCH', table: 'children', id: 'c1', opData: { name: 'Rob' } },
      { kind: 'update', table: 'children', id: 'c1', values: { name: 'Rob' } },
    ],
    ['empty PATCH → skip', { op: 'PATCH', table: 'children', id: 'c1', opData: {} }, { kind: 'skip' }],
    [
      'DELETE → rejected (soft deletes only)',
      { op: 'DELETE', table: 'children', id: 'c1' },
      { kind: 'reject', code: 'delete_not_allowed' },
    ],
    [
      'unknown table → rejected',
      { op: 'PUT', table: 'sync_errors', id: 'e1', opData: {} },
      { kind: 'reject', code: 'table_not_uploadable' },
    ],
    [
      'unknown op → rejected',
      { op: 'MERGE', table: 'children', id: 'c1' },
      { kind: 'reject', code: 'unknown_op' },
    ],
  ])('%s', (_name, op, expected) => {
    expect(planWrite(op, uploadable)).toEqual(expected);
  });

  it('sends JSON-text columns as JSON (config "{}" must reach jsonb as an object, not a string)', () => {
    const put = { op: 'PUT', table: 'module_settings', id: 'm1', opData: { module_id: 'pregnancy', enabled: 1, config: '{}' } };
    expect(planWrite(put, UPLOADABLE_TABLES)).toEqual({
      kind: 'upsert',
      table: 'module_settings',
      values: { module_id: 'pregnancy', enabled: 1, config: {}, id: 'm1' },
    });
    const patch = { op: 'PATCH', table: 'module_settings', id: 'm1', opData: { config: '{"luteal":12}' } };
    expect(planWrite(patch, UPLOADABLE_TABLES)).toEqual({
      kind: 'update',
      table: 'module_settings',
      id: 'm1',
      values: { config: { luteal: 12 } },
    });
  });

  it('leaves non-JSON text, nulls and other tables alone', () => {
    expect(decodeJsonColumns('module_settings', { config: 'not json' }, JSON_TEXT_COLUMNS)).toEqual({ config: 'not json' });
    expect(decodeJsonColumns('module_settings', { config: null, enabled: 0 }, JSON_TEXT_COLUMNS)).toEqual({
      config: null,
      enabled: 0,
    });
    expect(decodeJsonColumns('children', { name: '{}' }, JSON_TEXT_COLUMNS)).toEqual({ name: '{}' });
    expect(decodeJsonColumns('care_events', { data: '[1]' }, { care_events: ['data'] })).toEqual({ data: [1] });
  });

  it('never lets a PATCH change the id', () => {
    expect(planWrite({ op: 'PATCH', table: 'children', id: 'c1', opData: { id: 'x', name: 'A' } }, uploadable)).toEqual({
      kind: 'update',
      table: 'children',
      id: 'c1',
      values: { name: 'A' },
    });
  });
});

describe('classifyUploadError', () => {
  it.each<[unknown, 'permanent' | 'transient']>([
    [{ code: '23505' }, 'permanent'], // unique violation
    [{ code: '23514' }, 'permanent'], // check violation
    [{ code: '22P02' }, 'permanent'], // invalid text representation
    [{ code: '22001' }, 'permanent'], // value too long
    [{ code: '42501' }, 'permanent'], // RLS / privilege
    [{ code: '42703' }, 'permanent'], // unknown column
    [{ code: 'PGRST204' }, 'permanent'], // column not in schema cache
    [{ code: '42P01' }, 'permanent'],
    [{ code: '40001' }, 'transient'], // serialization failure
    [{ code: '57014' }, 'transient'], // statement timeout
    [{ code: 'PGRST301' }, 'transient'], // JWT expired: refresh and retry
    [{ code: '' }, 'transient'],
    [{ message: 'Network request failed' }, 'transient'],
    [new TypeError('fetch failed'), 'transient'],
    [null, 'transient'],
    ['boom', 'transient'],
  ])('%j → %s', (error, expected) => {
    expect(classifyUploadError(error)).toBe(expected);
  });
});

type Call = { table: string; kind: 'upsert' | 'update'; values: Record<string, unknown>; id?: string };

function fakeSupabase(results: ({ error: unknown } | Error)[]): SupabaseLike & { calls: Call[] } {
  const calls: Call[] = [];
  const next = () => {
    const result = results.shift() ?? { error: null };
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
  };
  return {
    calls,
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'jwt-token' } }, error: null }),
    },
    from: (table) => ({
      upsert: (values) => {
        calls.push({ table, kind: 'upsert', values });
        return next();
      },
      update: (values) => ({
        eq: (_column, id) => {
          calls.push({ table, kind: 'update', values, id });
          return next();
        },
      }),
    }),
  };
}

function fakeDb(crud: UploadOp[] | null) {
  const executed: unknown[][] = [];
  let completed = 0;
  const db: UploadDatabase = {
    getNextCrudTransaction: async () =>
      crud === null
        ? null
        : {
            crud,
            complete: async () => {
              completed += 1;
            },
          },
    execute: async (_sql, params) => {
      executed.push(params ?? []);
    },
  };
  return { db, executed, completed: () => completed };
}

const clock = new FixedClock(instant('2027-03-28T03:02:00.000Z'));

function deps(supabase: SupabaseLike): ConnectorDeps {
  return { supabase, powersyncUrl: 'https://ps.example', uploadable, clock };
}

const ops: UploadOp[] = [
  { op: 'PUT', table: 'children', id: 'c1', opData: { family_id: 'f1', name: 'Robin' } },
  { op: 'PATCH', table: 'children', id: 'c1', opData: { name: 'Rob' } },
  { op: 'PATCH', table: 'profiles', id: 'u1', opData: { display_name: 'Alex' } },
];

describe('uploadNextTransaction', () => {
  it('does nothing when the queue is empty', async () => {
    const supabase = fakeSupabase([]);
    const { db, completed } = fakeDb(null);
    await uploadNextTransaction(db, deps(supabase));
    expect(supabase.calls).toEqual([]);
    expect(completed()).toBe(0);
  });

  it('uploads every op in order and completes the transaction', async () => {
    const supabase = fakeSupabase([]);
    const { db, completed, executed } = fakeDb(ops);
    await uploadNextTransaction(db, deps(supabase));
    expect(supabase.calls).toEqual([
      { table: 'children', kind: 'upsert', values: { family_id: 'f1', name: 'Robin', id: 'c1' } },
      { table: 'children', kind: 'update', values: { name: 'Rob' }, id: 'c1' },
      { table: 'profiles', kind: 'update', values: { display_name: 'Alex' }, id: 'u1' },
    ]);
    expect(completed()).toBe(1);
    expect(executed).toEqual([]);
  });

  it('records a permanent rejection, keeps going, and completes (the queue never blocks)', async () => {
    const supabase = fakeSupabase([{ error: { code: '42501', message: 'new row violates row-level security' } }]);
    const { db, completed, executed } = fakeDb(ops);
    await uploadNextTransaction(db, deps(supabase));
    expect(supabase.calls).toHaveLength(3);
    expect(completed()).toBe(1);
    expect(executed).toEqual([
      [
        'children',
        'c1',
        'PUT',
        '42501',
        'new row violates row-level security',
        JSON.stringify({ family_id: 'f1', name: 'Robin' }),
        '2027-03-28T03:02:00.000Z',
      ],
    ]);
  });

  it('records a DELETE without sending it', async () => {
    const supabase = fakeSupabase([]);
    const { db, completed, executed } = fakeDb([{ op: 'DELETE', table: 'children', id: 'c9' }]);
    await uploadNextTransaction(db, deps(supabase));
    expect(supabase.calls).toEqual([]);
    expect(executed[0]?.slice(0, 4)).toEqual(['children', 'c9', 'DELETE', 'delete_not_allowed']);
    expect(completed()).toBe(1);
  });

  it('throws on a transient error without completing, so PowerSync retries', async () => {
    const supabase = fakeSupabase([{ error: null }, { error: { code: '57014', message: 'timeout' } }]);
    const { db, completed, executed } = fakeDb(ops);
    await expect(uploadNextTransaction(db, deps(supabase))).rejects.toEqual({ code: '57014', message: 'timeout' });
    expect(supabase.calls).toHaveLength(2);
    expect(completed()).toBe(0);
    expect(executed).toEqual([]);
  });

  it('throws when the network request itself fails', async () => {
    const supabase = fakeSupabase([new TypeError('Network request failed')]);
    const { db, completed } = fakeDb(ops);
    await expect(uploadNextTransaction(db, deps(supabase))).rejects.toThrow('Network request failed');
    expect(completed()).toBe(0);
  });
});

describe('fetchCredentials', () => {
  it('returns the PowerSync URL and the Supabase access token', async () => {
    const connector = createConnector(deps(fakeSupabase([])));
    await expect(connector.fetchCredentials()).resolves.toEqual({ endpoint: 'https://ps.example', token: 'jwt-token' });
  });

  it('returns null when signed out and throws when the session can’t be read', async () => {
    const signedOut = fakeSupabase([]);
    signedOut.auth.getSession = async () => ({ data: { session: null }, error: null });
    await expect(createConnector(deps(signedOut)).fetchCredentials()).resolves.toBeNull();

    const broken = fakeSupabase([]);
    broken.auth.getSession = async () => ({ data: { session: null }, error: new Error('storage') });
    await expect(createConnector(deps(broken)).fetchCredentials()).rejects.toThrow('storage');
  });
});

describe('syncIndicator', () => {
  const idle: SyncFacts = {
    connected: true,
    connecting: false,
    uploading: false,
    downloading: false,
    hasSynced: true,
    hasUploadError: false,
    hasDownloadError: false,
    pendingUploads: 0,
    recordedErrors: 0,
  };

  it.each<[string, Partial<SyncFacts>, string]>([
    ['all caught up', {}, 'synced'],
    ['uploading', { uploading: true }, 'syncing'],
    ['changes waiting', { pendingUploads: 2 }, 'syncing'],
    ['first sync not done', { hasSynced: false }, 'syncing'],
    ['retrying after an error', { hasUploadError: true }, 'syncing'],
    ['offline with changes waiting', { connected: false, pendingUploads: 3 }, 'offline'],
    ['reconnecting', { connected: false, connecting: true }, 'syncing'],
    ['rejected uploads outrank all', { connected: false, recordedErrors: 1 }, 'errors'],
  ])('%s', (_name, change, expected) => {
    expect(syncIndicator({ ...idle, ...change })).toBe(expected);
  });
});

describe('UPLOADABLE_TABLES', () => {
  it('excludes the device-only sync_errors table', () => {
    expect(UPLOADABLE_TABLES.has('sync_errors')).toBe(false);
  });
});
