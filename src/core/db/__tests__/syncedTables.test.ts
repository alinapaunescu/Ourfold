// Guards §6.8: the synced tables must match across the publication, the powersync_role grants, the Sync
// Streams and the client list. A table missing from any one of them silently fails to sync.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { SYNCED_CORE_TABLES } from '../tables';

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
    expect(sorted([...tableList(created), ...added.flatMap(tableList)])).toEqual(sorted(SYNCED_CORE_TABLES));
  });

  it('match the select grants to powersync_role', () => {
    const grants = [...migrations.matchAll(/grant select on\s+(?:table\s+)?([^;]+?)\s+to powersync_role;/g)];
    expect(sorted(grants.flatMap((m) => tableList(m[1]!)))).toEqual(sorted(SYNCED_CORE_TABLES));
  });

  it('are all streamed by powersync/sync-config.yaml, and nothing else is', () => {
    const yaml = readFileSync(join(root, 'powersync/sync-config.yaml'), 'utf8');
    const streamed = [...yaml.matchAll(/SELECT \* FROM ([a-z_]+)/g)].map((m) => m[1]!);
    expect(sorted(streamed)).toEqual(sorted(SYNCED_CORE_TABLES));
  });
});
