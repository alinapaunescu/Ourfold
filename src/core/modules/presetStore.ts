// The life-stage preset picked during onboarding, kept until the new family has synced down and the preset can
// be written to module_settings. Memory only: if the app restarts first, the family keeps the defaults and the
// preset can be picked again in Settings → Life stage & modules.
import { create } from 'zustand';

import type { PresetId } from './presets';

interface PresetState {
  pendingPreset: PresetId | null;
  setPendingPreset: (preset: PresetId | null) => void;
}

export const usePresetStore = create<PresetState>()((set) => ({
  pendingPreset: null,
  setPendingPreset: (pendingPreset) => set({ pendingPreset }),
}));
