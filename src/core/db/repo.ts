// SQL for the device-only `sync_errors` table (R13).
import { usePowerSync } from '@powersync/react';
import { z } from 'zod';

import { useParsedQuery } from './query';

const syncErrorRow = z.object({
  id: z.string(),
  table_name: z.string(),
  row_id: z.string(),
  op: z.string(),
  code: z.string(),
  message: z.string().nullable(),
  created_at: z.string(),
});
export type SyncErrorRow = z.infer<typeof syncErrorRow>;

export function useSyncErrors() {
  return useParsedQuery(
    syncErrorRow,
    'sync_errors',
    'SELECT id, table_name, row_id, op, code, message, created_at FROM sync_errors ORDER BY created_at DESC',
  );
}

/** Dismisses all recorded errors (the rejected changes stay rejected; the server copy is the truth). */
export function useClearSyncErrors(): () => Promise<void> {
  const db = usePowerSync();
  return async () => {
    await db.execute('DELETE FROM sync_errors');
  };
}
