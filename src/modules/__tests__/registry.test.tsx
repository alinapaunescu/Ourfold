// The registry and the module contract: ids, route groups with their guard layouts, and strings.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { SYNCED_MODULE_TABLES } from '@/core/db';
import { PINNABLE_TABS } from '@/core/modules/shell/AppTabs';
import en from '@/core/i18n/en.json';

import { moduleTables, registry } from '../registry';

function hasKey(key: string): boolean {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) return false;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string';
}

describe('registry', () => {
  it('has unique ids and starts with the always-on calendar', () => {
    const ids = registry.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(registry[0]?.id).toBe('calendar');
    expect(registry[0]?.scope).toBe('always-on');
  });

  it('module tables match the synced list in core and the manifests (the drift test covers the server)', () => {
    const sorted = (list: Iterable<string>) => [...new Set(list)].sort();
    expect(sorted(Object.keys(moduleTables))).toEqual(sorted(SYNCED_MODULE_TABLES));
    expect(sorted(registry.flatMap((m) => m.tables))).toEqual(sorted(Object.keys(moduleTables)));
  });

  it('every module table has the R18 columns and exactly one scope column', () => {
    for (const [name, table] of Object.entries(moduleTables)) {
      // The Jest stand-in for PowerSync's Table keeps its column map (jest.setup.ts).
      const raw: unknown = Reflect.get(table, 'columns');
      const columns = typeof raw === 'object' && raw !== null ? Object.keys(raw) : [];
      expect(columns.length).toBeGreaterThan(0);
      for (const column of ['created_at', 'updated_at', 'deleted_at', 'created_by']) {
        expect({ name, has: columns.includes(column) }).toEqual({ name, has: true });
      }
      expect({ name, scopes: columns.filter((c) => c === 'family_id' || c === 'user_id').length }).toEqual({
        name,
        scopes: 1,
      });
    }
  });

  it('every guarded module has its route group folder with a _layout (R12, task 4)', () => {
    for (const manifest of registry) {
      expect(manifest.routeGroup).toMatch(/^\/[a-z][a-z0-9-]*$/);
      if (manifest.scope === 'always-on') continue;
      const layout = join(
        __dirname,
        '..',
        '..',
        'app',
        '(app)',
        manifest.routeGroup.slice(1),
        '_layout.tsx',
      );
      expect(existsSync(layout)).toBe(true);
    }
  });

  it('every pinnable module has a (tabs) route file the tab bar declares (D4)', () => {
    const pinnable = registry.flatMap((m) => (m.tab ? [m.tab.route.replace('/(tabs)/', '')] : []));
    expect([...pinnable].sort()).toEqual([...PINNABLE_TABS].sort());
    for (const name of pinnable) {
      expect(existsSync(join(__dirname, '..', '..', 'app', '(app)', '(tabs)', `${name}.tsx`))).toBe(true);
    }
  });

  it('every string a manifest names exists in en.json', () => {
    for (const manifest of registry) {
      expect(hasKey(manifest.nameKey)).toBe(true);
      expect(hasKey(manifest.descriptionKey)).toBe(true);
      for (const action of manifest.quickActions ?? []) expect(hasKey(action.labelKey)).toBe(true);
    }
  });

  it('module ids satisfy the module_settings check constraint', () => {
    for (const manifest of registry) expect(manifest.id).toMatch(/^[a-z][a-z0-9_]{1,31}$/);
  });
});
