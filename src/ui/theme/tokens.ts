// Design tokens (R16). Components never use raw colours or magic numbers; they read these.

export const palette = {
  light: {
    background: '#FBF8F4',
    surface: '#FFFFFF',
    surfaceMuted: '#F2EDE6',
    border: '#E4DDD3',
    text: '#1F1B16',
    textMuted: '#6B6259',
    primary: '#3E6B5A',
    primaryText: '#FFFFFF',
    accent: '#C9845B',
    danger: '#B3443A',
    focus: '#2F5BD3',
  },
  dark: {
    background: '#141210',
    surface: '#1E1B18',
    surfaceMuted: '#2A2622',
    border: '#3A342E',
    text: '#F3EEE8',
    textMuted: '#B3A99E',
    primary: '#7FB59F',
    primaryText: '#0F1A15',
    accent: '#E0A47E',
    danger: '#E07A70',
    focus: '#8EA9F5',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ColorToken = keyof (typeof palette)['light'];
export type Colors = Record<ColorToken, string>;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

/** Minimum touch target in points (R17). */
export const minTouchTarget = 44;

export const typography = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * Member colours (stored as hex in profiles.color / family_members.color, so they must read well on both the
 * light and the dark background). Mid-tone, distinguishable, and none of them alarm-red (calm UI).
 */
export const memberColors = [
  '#3E8E7E', // teal
  '#C9845B', // clay
  '#5B7FC9', // blue
  '#9B6BC2', // violet
  '#C2A23A', // ochre
  '#C26B8E', // rose
] as const;

/** Fixed component sizes, in points. */
export const sizes = {
  swatchDot: 32,
  dateFieldMinWidth: 160,
  timeFieldMinWidth: 110,
  /** Height of the week/day timeline's day bar. */
  dayBarHeight: 60,
  statusDot: 10,
  icon: 22,
  checkbox: 26,
} as const;
