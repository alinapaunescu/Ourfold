// All SQL for the 'prefs' row (R13). The row is created on the first write, with a deterministic id. A write
// merges the patch into the stored config in one local transaction, so other keys survive.
import { useMemo } from 'react';
import { z } from 'zod';

import { useUserId } from '@/core/auth';
import { useParsedQuery, usePowerSync } from '@/core/db';
import { systemClock } from '@/core/time';

import { mergePrefs, parsePrefs, PREFS_MODULE_ID, prefsRowId, type Prefs, type PrefsPatch } from './prefs';

const prefsRow = z.object({ id: z.string(), config: z.string().nullable() });

interface WriteTx {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getOptional<T>(sql: string, params?: unknown[]): Promise<T | null>;
}

/** Merges `patch` into this user's prefs row, creating (or undeleting) it if needed. */
export async function writePrefs(tx: WriteTx, userId: string, patch: PrefsPatch, now: string): Promise<void> {
  const existing = await tx.getOptional<{ id: string; config: string | null; deleted_at: string | null }>(
    `SELECT id, config, deleted_at FROM module_settings WHERE module_id = ? AND user_id = ?
      ORDER BY deleted_at IS NOT NULL, id LIMIT 1`,
    [PREFS_MODULE_ID, userId],
  );
  if (existing) {
    const base = existing.deleted_at === null ? parsePrefs(existing.config) : {};
    const config = JSON.stringify(mergePrefs(base, patch));
    await tx.execute(
      existing.deleted_at === null
        ? 'UPDATE module_settings SET config = ? WHERE id = ?'
        : 'UPDATE module_settings SET config = ?, deleted_at = NULL WHERE id = ?',
      [config, existing.id],
    );
    return;
  }
  await tx.execute(
    `INSERT INTO module_settings (id, module_id, user_id, enabled, hidden, config, created_by, created_at)
     VALUES (?, ?, ?, 0, 0, ?, ?, ?)`,
    [prefsRowId(userId), PREFS_MODULE_ID, userId, JSON.stringify(mergePrefs({}, patch)), userId, now],
  );
}

export interface PrefsValue {
  prefs: Prefs;
  isLoading: boolean;
  setPrefs: (patch: PrefsPatch) => Promise<void>;
}

/** This person's preferences, live, and a writer. PrefsProvider calls it once; screens use usePrefs(). */
export function useStoredPrefs(): PrefsValue {
  const userId = useUserId();
  const db = usePowerSync();
  const { rows, isLoading } = useParsedQuery(
    prefsRow,
    'module_settings',
    `SELECT id, config FROM module_settings
      WHERE module_id = ? AND user_id = ? AND deleted_at IS NULL ORDER BY id LIMIT 1`,
    [PREFS_MODULE_ID, userId],
  );
  const config = rows[0]?.config ?? null;
  const prefs = useMemo(() => parsePrefs(config), [config]);
  const setPrefs = useMemo(
    () => (patch: PrefsPatch) =>
      db.writeTransaction((tx) => writePrefs(tx, userId, patch, systemClock.now())),
    [db, userId],
  );
  return useMemo(() => ({ prefs, isLoading, setPrefs }), [prefs, isLoading, setPrefs]);
}
