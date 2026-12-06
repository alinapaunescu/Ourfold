import { StatusBar } from 'expo-status-bar';
import { Fragment, createContext, createElement, useContext, type ReactNode } from 'react';
import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import { useThemePreference, type ThemePreference } from './preferenceStore';
import {
  brandMark,
  fonts,
  memberColors,
  minTouchTarget,
  onMemberColor,
  palette,
  radii,
  retiredMemberColors,
  sizes,
  spacing,
  typography,
  type ColorScheme,
  type Colors,
} from './tokens';

export {
  brandMark,
  fonts,
  memberColors,
  minTouchTarget,
  onMemberColor,
  palette,
  radii,
  retiredMemberColors,
  sizes,
  spacing,
  typography,
};
export type { ColorScheme, ColorToken, Colors, TypographyVariant } from './tokens';
export { contrastRatio } from './contrast';
export { displayMemberColor } from './memberColor';
export { useThemePreference, type ThemePreference } from './preferenceStore';

export interface Theme {
  scheme: ColorScheme;
  colors: Colors;
}

/** Pure: the scheme a screen uses. A night override wins, then the person's choice, then the system. */
export function resolveScheme(
  nightOverride: boolean,
  preference: ThemePreference,
  system: 'light' | 'dark' | 'unspecified' | null | undefined,
): ColorScheme {
  if (nightOverride) return 'night';
  if (preference !== 'system') return preference;
  // useColorScheme() may return null or 'unspecified': treat it as light.
  return system === 'dark' ? 'dark' : 'light';
}

const NightContext = createContext(false);

/**
 * Forces the night colours for everything inside it (the 3 a.m. Baby screen, D9; Today at night, D5), with a
 * light-on-dark status bar while it is on. `on={false}` keeps the same tree with the usual colours, so switching
 * doesn't remount what is inside.
 */
export function NightTheme({ children, on = true }: { children: ReactNode; on?: boolean }) {
  return createElement(
    NightContext.Provider,
    { value: on },
    createElement(Fragment, null, on ? createElement(StatusBar, { style: 'light' }) : null, children),
  );
}

/** The effective theme: night inside `NightTheme`, else the person's light/dark choice, else the system. */
export function useTheme(): Theme {
  const night = useContext(NightContext);
  const preference = useThemePreference((state) => state.preference);
  const system = useColorScheme();
  const scheme = resolveScheme(night, preference, system);
  return { scheme, colors: palette[scheme] };
}

/** Card-style raised surface. iOS uses shadows, Android uses elevation (R38). */
export const raised: ViewStyle =
  Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#000000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    android: { elevation: 2 },
  }) ?? {};
