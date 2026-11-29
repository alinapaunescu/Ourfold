import { createContext, useContext } from 'react';

import type { ModuleState } from './enablement';
import type { ModuleWrites } from './repo';
import type { ModuleContext, ModuleId, ModuleManifest, ModuleRegistry } from './types';

export interface ModulesValue {
  registry: ModuleRegistry;
  states: readonly ModuleState[];
  enabled: ReadonlySet<ModuleId>;
  /** Enabled manifests in registry order: what every surface iterates. */
  enabledManifests: readonly ModuleManifest[];
  ctx: ModuleContext;
  isLoading: boolean;
  writes: ModuleWrites;
}

export const ModulesContext = createContext<ModulesValue | null>(null);

export function useModules(): ModulesValue {
  const value = useContext(ModulesContext);
  if (value === null) throw new Error('useModules must be used inside <ModulesProvider>');
  return value;
}

/** The effectively enabled module ids (§5). */
export function useEnabledModules(): ReadonlySet<ModuleId> {
  return useModules().enabled;
}

export function useModuleEnabled(id: ModuleId): boolean {
  return useModules().enabled.has(id);
}

export function useModuleContext(): ModuleContext {
  return useModules().ctx;
}

export function useEnabledManifests(): readonly ModuleManifest[] {
  return useModules().enabledManifests;
}

export function useModuleState(
  id: string,
): { manifest: ModuleManifest; state: ModuleState } | null {
  const { registry, states } = useModules();
  const index = registry.findIndex((manifest) => manifest.id === id);
  const manifest = registry[index];
  const state = states[index];
  return manifest && state ? { manifest, state } : null;
}
