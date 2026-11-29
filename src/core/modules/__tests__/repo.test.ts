// module_settings writes: deterministic ids for new rows, field-level updates of existing ones, undelete.
import { renderHook } from '@testing-library/react-native';

import { stableId } from '@/core/sync';

import { settingRowId, useModuleWrites, writeModuleFlag } from '../repo';

// Boundary double: only the PowerSync method the repo's writes use.
const mockDb: { writeTransaction?: unknown } = {};
jest.mock('@powersync/react', () => ({
  ...jest.requireActual<object>('@powersync/react'),
  usePowerSync: () => mockDb,
  useQuery: jest.fn(() => ({ data: [], isLoading: false })),
}));

type Call = { sql: string; params: unknown[] };

function fakeTx(existing: { id: string; deleted_at: string | null } | null) {
  const calls: Call[] = [];
  return {
    calls,
    tx: {
      async execute(sql: string, params: unknown[] = []) {
        calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
        return {};
      },
      async getOptional<T>(sql: string, params: unknown[] = []): Promise<T | null> {
        calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
        // Test double for the boundary: the shape the query selects.
        return existing as T | null;
      },
    },
  };
}

describe('settingRowId', () => {
  it('is deterministic per scope and module, so two parents switching offline write the same row', () => {
    expect(settingRowId({ kind: 'family', familyId: 'f1' }, 'pregnancy')).toBe(
      stableId('module_settings', 'family', 'f1', 'pregnancy'),
    );
    expect(settingRowId({ kind: 'family', familyId: 'f1' }, 'pregnancy')).not.toBe(
      settingRowId({ kind: 'user', userId: 'f1' }, 'pregnancy'),
    );
  });
});

describe('writeModuleFlag', () => {
  it('inserts a new family row with the deterministic id', async () => {
    const { tx, calls } = fakeTx(null);
    await writeModuleFlag(tx, { kind: 'family', familyId: 'f1' }, 'pregnancy', 'enabled', true, 'u1');
    expect(calls[0]?.sql).toContain('WHERE module_id = ? AND family_id = ?');
    expect(calls[0]?.params).toEqual(['pregnancy', 'f1']);
    const insert = calls[1]!;
    expect(insert.sql).toContain(
      'INSERT INTO module_settings (id, module_id, family_id, enabled, hidden',
    );
    expect(insert.params.slice(0, 6)).toEqual([
      stableId('module_settings', 'family', 'f1', 'pregnancy'),
      'pregnancy',
      'f1',
      1,
      0,
      'u1',
    ]);
  });

  it('inserts a personal "hide for me" row with enabled = 0', async () => {
    const { tx, calls } = fakeTx(null);
    await writeModuleFlag(tx, { kind: 'user', userId: 'u1' }, 'pregnancy', 'hidden', true, 'u1');
    expect(calls[1]?.sql).toContain('(id, module_id, user_id, enabled, hidden');
    expect(calls[1]?.params.slice(2, 5)).toEqual(['u1', 0, 1]);
  });

  it('updates only the changed column of an existing row (field-level last write wins)', async () => {
    const { tx, calls } = fakeTx({ id: 'row-1', deleted_at: null });
    await writeModuleFlag(tx, { kind: 'family', familyId: 'f1' }, 'pregnancy', 'enabled', false, 'u1');
    expect(calls[1]).toEqual({
      sql: 'UPDATE module_settings SET enabled = ? WHERE id = ?',
      params: [0, 'row-1'],
    });
  });

  it('undeletes a soft-deleted row instead of creating a second one', async () => {
    const { tx, calls } = fakeTx({ id: 'row-1', deleted_at: '2027-01-01T00:00:00Z' });
    await writeModuleFlag(tx, { kind: 'user', userId: 'u1' }, 'pregnancy', 'hidden', false, 'u1');
    expect(calls[1]).toEqual({
      sql: 'UPDATE module_settings SET hidden = ?, deleted_at = NULL WHERE id = ?',
      params: [0, 'row-1'],
    });
  });
});

describe('useModuleWrites', () => {
  it('writes each change of a preset in one transaction, in the right scope', async () => {
    const { tx, calls } = fakeTx(null);
    const writeTransaction = jest.fn(async (fn: (t: typeof tx) => Promise<void>) => fn(tx));
    mockDb.writeTransaction = writeTransaction;
    const { result } = await renderHook(() => useModuleWrites('u1', 'f1'));
    await result.current.applyChanges([
      { moduleId: 'household', scope: 'family', enabled: true },
      { moduleId: 'cycle', scope: 'user', enabled: true },
    ]);
    await result.current.applyChanges([]);
    await result.current.setEnabled('pregnancy', 'family', false);
    await result.current.setHiddenForMe('pregnancy', true);
    expect(writeTransaction).toHaveBeenCalledTimes(3);
    const inserts = calls.filter((c) => c.sql.startsWith('INSERT'));
    expect(inserts.map((c) => c.params.slice(1, 5))).toEqual([
      ['household', 'f1', 1, 0],
      ['cycle', 'u1', 1, 0],
      ['pregnancy', 'f1', 0, 0],
      ['pregnancy', 'u1', 0, 1],
    ]);
  });
});
