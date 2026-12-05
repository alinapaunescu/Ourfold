// The person's pinned module and how a module is opened (D4, ADR 010). Pinning is per person (prefs); turning a
// module on stays a family decision (module_settings).
import { useRouter, type Href } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { create } from 'zustand';

import { usePrefs } from '@/core/prefs';

import { useModules } from './context';
import { pinnedModule, planPin, visiblePinnedTab, type PinChange } from './home';
import type { ModuleId, ModuleManifest } from './types';

export interface Pinning {
  /** The pinned module id (it may be off right now; then its tab is hidden). */
  pinned: ModuleId | null;
  /** The manifest whose tab shows: pinned, pinnable and on. */
  tab: ModuleManifest | null;
  /** Turns "In the tab bar" on or off for a module; returns what changed (for "Lists replaced Baby · Undo"). */
  setPinned: (moduleId: ModuleId, on: boolean) => Promise<PinChange>;
  /** Puts back a previous pin (Undo). */
  restorePin: (moduleId: ModuleId | null) => Promise<void>;
}

export function usePinning(): Pinning {
  const { registry, enabled } = useModules();
  const { prefs, setPrefs } = usePrefs();
  const pinned = pinnedModule(prefs.pinned, registry, enabled);
  const tab = visiblePinnedTab(pinned, registry, enabled);

  const setPinned = useCallback(
    async (moduleId: ModuleId, on: boolean) => {
      const change = planPin(pinned, moduleId, on);
      await setPrefs({ pinned: change.pinned });
      return change;
    },
    [pinned, setPrefs],
  );
  const restorePin = useCallback((moduleId: ModuleId | null) => setPrefs({ pinned: moduleId }), [setPrefs]);

  return useMemo(() => ({ pinned, tab, setPinned, restorePin }), [pinned, tab, setPinned, restorePin]);
}

/** The tab screen name of a pinnable module ('/(tabs)/baby' → 'baby'). */
export function tabName(manifest: ModuleManifest): string | null {
  return manifest.tab ? manifest.tab.route.replace('/(tabs)/', '') : null;
}

/**
 * Opens a module from Home or a Today card: switches to its tab when it is this person's pinned tab (one copy of
 * a screen), otherwise pushes its own stack route, which has a back button (G13).
 */
export function useOpenModule(): (moduleId: ModuleId) => void {
  const router = useRouter();
  const { registry } = useModules();
  const { tab } = usePinning();
  return useCallback(
    (moduleId: ModuleId) => {
      const manifest = registry.find((m) => m.id === moduleId);
      if (!manifest) return;
      if (tab?.id === moduleId && manifest.tab) {
        router.navigate(manifest.tab.route as Href);
      } else {
        router.push(manifest.routeGroup as Href);
      }
    },
    [router, registry, tab],
  );
}

/** One quiet line on Home, e.g. after the partner switched off the tab you were on. Cleared when Home is left. */
interface HomeNoticeState {
  notice: string | null;
  setNotice: (notice: string | null) => void;
}

export const useHomeNotice = create<HomeNoticeState>()((set) => ({
  notice: null,
  setNotice: (notice) => set({ notice }),
}));
