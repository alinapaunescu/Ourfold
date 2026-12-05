// Life-stage presets (§1.1, Phase 4 task 7): one tap switches on a sensible set of modules. Pure.
import type { ModuleId, ModuleRegistry, ModuleScope } from './types';

export type PresetId = 'ttc' | 'expecting' | 'newBaby' | 'familyWithKids' | 'custom';

export const PRESET_IDS: readonly PresetId[] = [
  'ttc',
  'expecting',
  'newBaby',
  'familyWithKids',
  'custom',
];

/** Modules each preset switches on. `custom` changes nothing. Modules not built yet are skipped when applied. */
export const PRESET_MODULES: Record<Exclude<PresetId, 'custom'>, readonly ModuleId[]> = {
  ttc: ['cycle', 'chores', 'lists'],
  expecting: ['pregnancy', 'chores', 'lists', 'fairshare'],
  newBaby: ['infant', 'development', 'handoff', 'chores', 'lists', 'fairshare'],
  familyWithKids: ['chores', 'lists', 'development', 'fairshare'],
};

export interface ModuleChange {
  moduleId: ModuleId;
  scope: Exclude<ModuleScope, 'always-on'>;
  enabled: boolean;
}

/**
 * The switches a preset sets: every registered module that can be switched goes on if it's in the preset and
 * off otherwise. Personal (user-scope) modules are switched for the current user only.
 */
export function presetChanges(preset: PresetId, registry: ModuleRegistry): ModuleChange[] {
  if (preset === 'custom') return [];
  const wanted = new Set<ModuleId>(PRESET_MODULES[preset]);
  const changes: ModuleChange[] = [];
  for (const manifest of registry) {
    if (manifest.scope === 'always-on') continue;
    changes.push({
      moduleId: manifest.id,
      scope: manifest.scope,
      enabled: wanted.has(manifest.id),
    });
  }
  return changes;
}
