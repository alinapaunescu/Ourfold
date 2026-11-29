// Pure rules for uploading local changes (§7 connector rules). Kept free of PowerSync and Supabase imports so
// they can be tested table-driven.
import { JSON_TEXT_COLUMNS } from './tables';

/** The fields of a PowerSync CrudEntry the upload needs. */
export interface UploadOp {
  op: string; // 'PUT' | 'PATCH' | 'DELETE'
  table: string;
  id: string;
  opData?: Record<string, unknown> | undefined;
}

export type PlannedWrite =
  | { kind: 'upsert'; table: string; values: Record<string, unknown> }
  | { kind: 'update'; table: string; id: string; values: Record<string, unknown> }
  | { kind: 'skip' }
  | { kind: 'reject'; code: 'delete_not_allowed' | 'table_not_uploadable' | 'unknown_op' };

export type JsonColumns = Readonly<Record<string, readonly string[]>>;

/**
 * JSON columns are TEXT on the device (R20). Send them as JSON values, not strings, so jsonb gets an object or
 * array. Text that isn't valid JSON is sent unchanged and the server rejects it (recorded as a sync error).
 */
export function decodeJsonColumns(
  table: string,
  values: Record<string, unknown>,
  jsonColumns: JsonColumns,
): Record<string, unknown> {
  const columns = jsonColumns[table];
  if (!columns) return values;
  const decoded = { ...values };
  for (const column of columns) {
    const value = decoded[column];
    if (typeof value !== 'string') continue;
    try {
      decoded[column] = JSON.parse(value);
    } catch {
      // Leave it: the server's check rejects it permanently, and the op is recorded in sync_errors.
    }
  }
  return decoded;
}

export function planWrite(
  op: UploadOp,
  uploadable: ReadonlySet<string>,
  jsonColumns: JsonColumns = JSON_TEXT_COLUMNS,
): PlannedWrite {
  if (!uploadable.has(op.table)) return { kind: 'reject', code: 'table_not_uploadable' };
  switch (op.op) {
    case 'PUT':
      return {
        kind: 'upsert',
        table: op.table,
        values: decodeJsonColumns(op.table, { ...op.opData, id: op.id }, jsonColumns),
      };
    case 'PATCH': {
      const values = decodeJsonColumns(op.table, { ...op.opData }, jsonColumns);
      delete values.id;
      return Object.keys(values).length === 0
        ? { kind: 'skip' }
        : { kind: 'update', table: op.table, id: op.id, values };
    }
    case 'DELETE':
      // We only soft-delete (R19). A hard delete reaching the queue is a bug; never send it.
      return { kind: 'reject', code: 'delete_not_allowed' };
    default:
      return { kind: 'reject', code: 'unknown_op' };
  }
}

export type ErrorClass = 'permanent' | 'transient';

/**
 * Codes that can never succeed on retry. §7 lists Postgres classes 22 (bad data), 23 (constraint) and 42501
 * (RLS / privilege). Also permanent here, so a schema mismatch can't block the queue forever: 42703 (unknown
 * column), 42P01 (unknown table), and PostgREST's schema-cache misses PGRST204 / PGRST205.
 */
const PERMANENT_CODES = new Set(['42501', '42703', '42P01', 'PGRST204', 'PGRST205']);

/** Permanent errors are recorded and skipped; everything else (network, 5xx, expired token) is retried. */
export function classifyUploadError(error: unknown): ErrorClass {
  const code = errorCode(error);
  if (code === null) return 'transient';
  if (/^2[23][0-9A-Z]{3}$/.test(code) || PERMANENT_CODES.has(code)) return 'permanent';
  return 'transient';
}

export function errorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null;
  const code = error.code;
  return typeof code === 'string' && code.length > 0 ? code : null;
}
