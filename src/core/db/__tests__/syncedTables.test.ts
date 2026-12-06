// Guards §6.8: the synced tables must match across the publication, the powersync_role grants, the Sync
// Streams and the client list. A table missing from any one of them silently fails to sync.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { JSON_TEXT_COLUMNS, SYNCED_TABLES } from '../tables';

const root = join(__dirname, '../../../..');
const migrationsDir = join(root, 'supabase/migrations');
const migrations = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => readFileSync(join(migrationsDir, name), 'utf8'))
  .join('\n');

function tableList(sql: string): string[] {
  return [...sql.matchAll(/public\.([a-z_]+)/g)].map((m) => m[1]!);
}

const sorted = (list: Iterable<string>) => [...new Set(list)].sort();

describe('synced tables', () => {
  it('match the powersync publication', () => {
    const created = /create publication powersync for table([\s\S]*?);/.exec(migrations)?.[1] ?? '';
    const added = [...migrations.matchAll(/alter publication powersync add table ([^;]+);/g)].map((m) => m[1]!);
    expect(sorted([...tableList(created), ...added.flatMap(tableList)])).toEqual(sorted(SYNCED_TABLES));
  });

  it('match the select grants to powersync_role', () => {
    const grants = [...migrations.matchAll(/grant select on\s+(?:table\s+)?([^;]+?)\s+to powersync_role;/g)];
    expect(sorted(grants.flatMap((m) => tableList(m[1]!)))).toEqual(sorted(SYNCED_TABLES));
  });

  it('have every jsonb column listed in JSON_TEXT_COLUMNS, so uploads send JSON, not strings', () => {
    const synced = SYNCED_TABLES;
    const jsonb: string[] = [];
    for (const match of migrations.matchAll(/create table public\.([a-z_]+) \(([\s\S]*?)\n\);/g)) {
      const table = match[1]!;
      if (!synced.includes(table)) continue;
      for (const column of match[2]!.matchAll(/^\s+([a-z_]+) jsonb\b/gm)) jsonb.push(`${table}.${column[1]}`);
    }
    // Columns added later (e.g. 0018's reminders).
    for (const match of migrations.matchAll(/alter table public\.([a-z_]+)\s([^;]*);/g)) {
      const table = match[1]!;
      if (!synced.includes(table)) continue;
      for (const column of match[2]!.matchAll(/add column ([a-z_]+) jsonb\b/g)) jsonb.push(`${table}.${column[1]}`);
    }
    const listed = Object.entries(JSON_TEXT_COLUMNS).flatMap(([table, cols]) => cols.map((c) => `${table}.${c}`));
    expect(jsonb.length).toBeGreaterThan(0);
    expect(sorted(listed)).toEqual(sorted(jsonb));
  });

  it('are all streamed by powersync/sync-config.yaml, and nothing else is', () => {
    const yaml = readFileSync(join(root, 'powersync/sync-config.yaml'), 'utf8');
    const streamed = [...yaml.matchAll(/SELECT \* FROM ([a-z_]+)/g)].map((m) => m[1]!);
    expect(sorted(streamed)).toEqual(sorted(SYNCED_TABLES));
  });
});
