// The person's light/dark choice. Memory only for now: D12 loads and saves it through the `prefs` row
// (src/core/prefs, ADR 010) and connects it to Settings › Appearance and units.
import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemePreferenceState {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export const useThemePreference = create<ThemePreferenceState>()((set) => ({
  preference: 'system',
  setPreference: (preference) => set({ preference }),
}));
