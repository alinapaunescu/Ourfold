// All SQL for module_settings (R13). Family-scope rows switch a module on for everyone; user-scope rows switch a
// personal module on, or hide a family module for one person. Writes are field-level PATCHes (§7: last upload
// wins), and new rows get a deterministic id so two parents switching the same module offline merge.
import { useMemo } from 'react';
import { z } from 'zod';

import { useParsedQuery, usePowerSync } from '@/core/db';
import { stableId } from '@/core/sync';
import { systemClock } from '@/core/time';

import type { ModuleSettingRow } from './enablement';
import type { ModuleChange } from './presets';
import type { ModuleId } from './types';

const flag = z
  .union([z.number(), z.boolean(), z.null()])
  .transform((value) => value === 1 || value === true);

const settingRow = z.object({
  id: z.string(),
  module_id: z.string(),
  family_id: z.string().nullable(),
  user_id: z.string().nullable(),
  enabled: flag,
  hidden: flag,
});

/** Live module_settings rows for this family and this user (the partner's personal rows never sync here). */
export function useModuleSettingRows(
  userId: string,
  familyId: string,
): {
  rows: ModuleSettingRow[];
  isLoading: boolean;
} {
  const { rows, isLoading } = useParsedQuery(
    settingRow,
    'module_settings',
    `SELECT id, module_id, family_id, user_id, enabled, hidden FROM module_settings
      WHERE deleted_at IS NULL AND (family_id = ? OR user_id = ?)
      ORDER BY module_id, id`,
    [familyId, userId],
  );
  return { rows, isLoading };
}

export type SettingScope = { kind: 'family'; familyId: string } | { kind: 'user'; userId: string };

export function settingRowId(scope: SettingScope, moduleId: ModuleId): string {
  return scope.kind === 'family'
    ? stableId('module_settings', 'family', scope.familyId, moduleId)
    : stableId('module_settings', 'user', scope.userId, moduleId);
}

type Column = 'enabled' | 'hidden';

interface WriteTx {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getOptional<T>(sql: string, params?: unknown[]): Promise<T | null>;
}

/**
 * Sets one flag on the module's row in the given scope, creating the row if there is none. An existing row
 * (even one created elsewhere with a random id) is updated in place, so the server's one-row-per-scope rule holds.
 */
export async function writeModuleFlag(
  tx: WriteTx,
  scope: SettingScope,
  moduleId: ModuleId,
  column: Column,
  value: boolean,
  createdBy: string,
): Promise<void> {
  const scopeColumn = scope.kind === 'family' ? 'family_id' : 'user_id';
  const scopeId = scope.kind === 'family' ? scope.familyId : scope.userId;
  const existing = await tx.getOptional<{ id: string; deleted_at: string | null }>(
    `SELECT id, deleted_at FROM module_settings WHERE module_id = ? AND ${scopeColumn} = ?
      ORDER BY deleted_at IS NOT NULL, id LIMIT 1`,
    [moduleId, scopeId],
  );
  const flagValue = value ? 1 : 0;
  if (existing) {
    // Only the changed column (plus undelete if needed): concurrent edits of other fields survive.
    if (existing.deleted_at === null) {
      await tx.execute(`UPDATE module_settings SET ${column} = ? WHERE id = ?`, [
        flagValue,
        existing.id,
      ]);
    } else {
      await tx.execute(`UPDATE module_settings SET ${column} = ?, deleted_at = NULL WHERE id = ?`, [
        flagValue,
        existing.id,
      ]);
    }
    return;
  }
  await tx.execute(
    `INSERT INTO module_settings (id, module_id, ${scopeColumn}, enabled, hidden, config, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, '{}', ?, ?)`,
    [
      settingRowId(scope, moduleId),
      moduleId,
      scopeId,
      column === 'enabled' ? flagValue : 0,
      column === 'hidden' ? flagValue : 0,
      createdBy,
      systemClock.now(),
    ],
  );
}

export interface ModuleWrites {
  /** Switches a family module for the family, or a personal module for this user. */
  setEnabled(moduleId: ModuleId, scope: ModuleChange['scope'], enabled: boolean): Promise<void>;
  /** "Hide for me" on a family module. */
  setHiddenForMe(moduleId: ModuleId, hidden: boolean): Promise<void>;
  /** Several switches at once (a preset), in one local transaction. */
  applyChanges(changes: readonly ModuleChange[]): Promise<void>;
}

export function useModuleWrites(userId: string, familyId: string): ModuleWrites {
  const db = usePowerSync();
  return useMemo(() => {
    const scopeOf = (scope: ModuleChange['scope']): SettingScope =>
      scope === 'family' ? { kind: 'family', familyId } : { kind: 'user', userId };
    return {
      async setEnabled(moduleId, scope, enabled) {
        await db.writeTransaction((tx) =>
          writeModuleFlag(tx, scopeOf(scope), moduleId, 'enabled', enabled, userId),
        );
      },
      async setHiddenForMe(moduleId, hidden) {
        await db.writeTransaction((tx) =>
          writeModuleFlag(tx, { kind: 'user', userId }, moduleId, 'hidden', hidden, userId),
        );
      },
      async applyChanges(changes) {
        if (changes.length === 0) return;
        await db.writeTransaction(async (tx) => {
          for (const change of changes) {
            await writeModuleFlag(
              tx,
              scopeOf(change.scope),
              change.moduleId,
              'enabled',
              change.enabled,
              userId,
            );
          }
        });
      },
    };
  }, [db, familyId, userId]);
}
