// The person's light/dark choice, on this phone. AppShell copies it from the `prefs` row (D12, Settings › Appearance
// and units), so it follows the person to a new phone; outside the signed-in app it stays "system".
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
