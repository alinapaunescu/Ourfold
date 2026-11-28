// Watched queries with zod validation at the repo boundary (R14): rows that don't match the schema are logged
// by id and skipped, never crash a screen. Only repo.ts files call these (R13).
import { useQuery } from '@powersync/react';
import type { z } from 'zod';

export interface ParsedQuery<T> {
  rows: T[];
  isLoading: boolean;
  error: Error | undefined;
}

export function parseRows<S extends z.ZodType>(schema: S, rows: readonly unknown[], label: string): z.infer<S>[] {
  const parsed: z.infer<S>[] = [];
  for (const row of rows) {
    const result = schema.safeParse(row);
    if (result.success) {
      parsed.push(result.data);
    } else {
      const id = typeof row === 'object' && row !== null && 'id' in row ? String(row.id) : '?';
      console.warn('skipped invalid row', label, id);
    }
  }
  return parsed;
}

export function useParsedQuery<S extends z.ZodType>(
  schema: S,
  label: string,
  sql: string,
  params: readonly unknown[] = [],
): ParsedQuery<z.infer<S>> {
  const result = useQuery<unknown>(sql, [...params]);
  return { rows: parseRows(schema, result.data, label), isLoading: result.isLoading, error: result.error };
}
