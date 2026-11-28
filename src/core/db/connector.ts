// PowerSync ↔ Supabase connector (§7). Downloads come from PowerSync (Sync Streams); uploads go straight to
// Supabase through PostgREST, so RLS and the server triggers decide what is allowed.
import type {
  CommonPowerSyncDatabase,
  PowerSyncBackendConnector,
  PowerSyncCredentials,
} from '@powersync/react-native';

import type { Clock } from '@/core/time';

import { classifyUploadError, errorCode, planWrite, type UploadOp } from './uploadPolicy';

/** The parts of the Supabase client the connector uses (a structural type, so tests can fake it). */
export interface SupabaseLike {
  auth: {
    getSession(): Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
  };
  from(table: string): {
    upsert(values: Record<string, unknown>): PromiseLike<{ error: unknown }>;
    update(values: Record<string, unknown>): {
      eq(column: string, value: string): PromiseLike<{ error: unknown }>;
    };
  };
}

/** The parts of the PowerSync database the upload uses. */
export interface UploadDatabase {
  getNextCrudTransaction(): Promise<{ crud: UploadOp[]; complete(): Promise<void> } | null>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
}

export interface ConnectorDeps {
  supabase: SupabaseLike;
  powersyncUrl: string;
  uploadable: ReadonlySet<string>;
  clock: Clock;
}

const INSERT_SYNC_ERROR =
  'INSERT INTO sync_errors (id, table_name, row_id, op, code, message, op_data, created_at) ' +
  'VALUES (uuid(), ?, ?, ?, ?, ?, ?, ?)';

function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message.slice(0, 500);
  }
  return '';
}

/**
 * Uploads one local transaction. Ops run in order; a permanent rejection is written to `sync_errors` and the
 * rest still upload, so one bad row never blocks the queue. A transient failure throws, and PowerSync retries
 * the whole transaction later (upserts and patches are idempotent, so replaying the earlier ops is safe).
 */
export async function uploadNextTransaction(db: UploadDatabase, deps: ConnectorDeps): Promise<void> {
  const transaction = await db.getNextCrudTransaction();
  if (!transaction) return;

  for (const op of transaction.crud) {
    const plan = planWrite(op, deps.uploadable);
    if (plan.kind === 'skip') continue;

    let error: unknown = null;
    if (plan.kind === 'reject') {
      error = { code: plan.code, message: '' };
    } else if (plan.kind === 'upsert') {
      ({ error } = await deps.supabase.from(plan.table).upsert(plan.values));
    } else {
      ({ error } = await deps.supabase.from(plan.table).update(plan.values).eq('id', plan.id));
    }
    if (!error) continue;

    if (plan.kind !== 'reject' && classifyUploadError(error) === 'transient') throw error;
    console.warn('upload rejected', op.table, op.id, errorCode(error));
    await db.execute(INSERT_SYNC_ERROR, [
      op.table,
      op.id,
      op.op,
      errorCode(error) ?? 'unknown',
      errorMessage(error),
      JSON.stringify(op.opData ?? {}),
      deps.clock.now(),
    ]);
  }

  await transaction.complete();
}

export function createConnector(deps: ConnectorDeps): PowerSyncBackendConnector {
  return {
    async fetchCredentials(): Promise<PowerSyncCredentials | null> {
      // getSession() refreshes an expired access token first.
      const { data, error } = await deps.supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) return null;
      return { endpoint: deps.powersyncUrl, token: data.session.access_token };
    },
    uploadData: (database: CommonPowerSyncDatabase) => uploadNextTransaction(database, deps),
  };
}
