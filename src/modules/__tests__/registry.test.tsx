// The registry and the module contract: ids, route groups with their guard layouts, and strings.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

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
    expect(moduleTables).toEqual({});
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
