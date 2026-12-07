// Design tokens (R16). Components never use raw colours or magic numbers; they read these.

// Olive and terracotta (ADR 011, docs/redesign_plan.md D1). Colour jobs (G3): primary = olive, the way forward;
// accent = terracotta, only for "+", running timers and overdue (at most one per screen); danger = real errors.
const light = {
  background: '#F7F3EA',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEADD',
  border: '#E3DCCB',
  text: '#22241A',
  textMuted: '#67665A',
  primary: '#5F6D2F',
  primaryText: '#FFFFFF',
  primarySoft: '#E8ECD6',
  accent: '#B5562F',
  accentSoft: '#F6E3D8',
  danger: '#B3261E',
  focus: '#2F5BD3',
  /** The knob of a switch (D3). */
  switchThumb: '#FFFFFF',
  /** The dark pill of the undo toast (D3, `.undo` in the designs) and its text and action colours. */
  inverseSurface: '#22241A',
  inverseText: '#F4EFE4',
  inversePrimary: '#CDD99A',
};

const dark: Record<keyof typeof light, string> = {
  background: '#16180F',
  surface: '#202419',
  surfaceMuted: '#2A2F21',
  border: '#3A3F2E',
  text: '#EFECDF',
  textMuted: '#ABA892',
  primary: '#B3C27A',
  primaryText: '#1A1E0E',
  primarySoft: '#2F3522',
  accent: '#E8916B',
  accentSoft: '#3A2418',
  danger: '#F2B8B5',
  focus: '#8EA9F5',
  switchThumb: '#FFFFFF',
  // The designs have no dark undo toast; this is the light set turned over, so it stands out on the dark
  // background.
  inverseSurface: '#EFECDF',
  inverseText: '#22241A',
  inversePrimary: '#5F6D2F',
};

/** The dim 3 a.m. set (D9): no white anywhere. Tokens the design leaves blank use the dark value. */
const night: Record<keyof typeof light, string> = {
  ...dark,
  background: '#0E0C08',
  surface: '#1B1611',
  border: '#2A211A',
  text: '#E9A27F',
  textMuted: '#8C7A6B',
  // The design's night "olive" is the dim terracotta, with near-black text on it (ourfold-baby.html, .t-n).
  primary: '#E9A27F',
  primaryText: '#0E0C08',
  primarySoft: '#2B1C14',
  accent: '#E9A27F',
  accentSoft: '#2B1C14',
  switchThumb: '#0E0C08',
  inverseSurface: '#2B1C14',
  inverseText: '#F3B896',
  inversePrimary: '#E9A27F',
};

export const palette = { light, dark, night } as const;

export type ColorScheme = keyof typeof palette;
export type ColorToken = keyof typeof light;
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
  card: 16,
  button: 14,
  sheet: 22,
  tile: 22,
} as const;

/** Minimum touch target in points (R17). */
export const minTouchTarget = 44;

/**
 * Figtree (ADR 011), one font family per weight. The names are the files in assets/fonts (Android loads
 * `assets/fonts/<name>.ttf`) and each file's PostScript name (iOS). Never combine them with `fontWeight`:
 * Android then looks for `<name>_bold.ttf` and falls back to the system font.
 */
export const fonts = {
  regular: 'Figtree-Regular',
  medium: 'Figtree-Medium',
  semiBold: 'Figtree-SemiBold',
  bold: 'Figtree-Bold',
} as const;

export const typography = {
  title: { fontSize: 28, lineHeight: 34, fontFamily: fonts.bold },
  heading: { fontSize: 20, lineHeight: 26, fontFamily: fonts.semiBold },
  body: { fontSize: 16, lineHeight: 22, fontFamily: fonts.regular },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semiBold },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  /** Group labels above a grouped list: small capitals, muted (D3, `.grp`). */
  overline: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.bold,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * Member colours (stored as hex in profiles.color / family_members.color, so they must read well on both the
 * light and the dark background). Mid-tone, distinguishable, and none of them alarm-red (calm UI).
 */
export const memberColors = [
  '#3E8E7E', // teal
  '#5B7FC9', // blue
  '#9B6BC2', // violet
  '#C2A23A', // ochre
  '#C26B8E', // rose
  '#607D8B', // slate (replaces clay, which was nearly the accent; ADR 011)
] as const;

/** Text on a member colour (an avatar's initial): white, or ink where white doesn't read (ochre). */
export const onMemberColor = { light: '#FFFFFF', dark: '#22241A' } as const;

/**
 * The "two circles" mark (app icon, progress 2026-12-04): olive and terracotta overlapping. Inside the app it marks
 * "Whole family" / "Anyone" (D6, ourfold-calendar.html). It's the logo, so its terracotta is not an accent (G3).
 */
export const brandMark = { olive: '#6F7D3C', terracotta: '#C9673F', overlap: '#3D4224' } as const;

/** Retired member colours and what they are shown as. Migration 0017 rewrites them on the server. */
export const retiredMemberColors: Readonly<Record<string, string>> = {
  '#C9845B': '#607D8B', // clay → slate
};

/** Fixed component sizes, in points. */
export const sizes = {
  swatchDot: 32,
  dateFieldMinWidth: 160,
  timeFieldMinWidth: 110,
  /** Height of the week/day timeline's day bar. */
  dayBarHeight: 60,
  statusDot: 10,
  /** A chore's effort, as 1–3 small dots (D11). */
  effortDot: 6,
  icon: 22,
  checkbox: 26,
  /** Buttons (D3). */
  button: 48,
  /** A list row (D3, `.it`). */
  row: 52,
  /** The tinted square behind a list row's icon, and the icon in it. */
  rowLead: 30,
  rowLeadIcon: 18,
  fab: 56,
  avatar: 28,
  /** The "You" card's avatar in Settings (D12). */
  avatarLarge: 48,
  /** The empty state's icon circle. */
  emptyIcon: 56,
} as const;
