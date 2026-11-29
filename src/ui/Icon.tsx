// App icons. Placeholder glyphs from Unicode's basic symbol blocks, which the system fonts on iPhone and Android
// both include, until the owner approves an icon library (Phase 4 open question; @expo/vector-icons proposed).
// Components only ever use an IconName, so swapping the renderer later touches this file alone.
import { StyleSheet, Text as RNText, type ColorValue } from 'react-native';

import { sizes, useTheme, type ColorToken } from './theme';

const glyphs = {
  today: '◉',
  calendar: '▦',
  track: '◔',
  home: '⌂',
  family: '♡',
  plus: '+',
  baby: '◍',
  cycle: '◌',
  pregnancy: '◐',
  development: '✦',
  handoff: '⇄',
  fairshare: '⚖',
  household: '☑',
  demo: '★',
  settings: '⚙',
} as const;

export type IconName = keyof typeof glyphs;
export const iconNames = Object.keys(glyphs) as IconName[];

export interface IconProps {
  name: IconName;
  size?: number;
  /** A raw colour (as tab bars pass it) or a theme token. Defaults to the text colour. */
  color?: ColorValue;
  colorToken?: ColorToken;
}

/** Decorative: the touchable around it carries the accessibility label (R17). */
export function Icon({ name, size = sizes.icon, color, colorToken = 'text' }: IconProps) {
  const { colors } = useTheme();
  return (
    <RNText
      accessible={false}
      importantForAccessibility="no"
      allowFontScaling={false}
      style={[
        styles.base,
        { fontSize: size, lineHeight: size * 1.2, color: color ?? colors[colorToken] },
      ]}
    >
      {glyphs[name]}
    </RNText>
  );
}

const styles = StyleSheet.create({
  base: { textAlign: 'center' },
});
