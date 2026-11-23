import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import { minTouchTarget, palette, radii, spacing, typography, type Colors } from './tokens';

export { minTouchTarget, palette, radii, spacing, typography };
export type { ColorScheme, ColorToken, Colors, TypographyVariant } from './tokens';

export interface Theme {
  scheme: 'light' | 'dark';
  colors: Colors;
}

/** Current theme, following the system light/dark setting. */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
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
