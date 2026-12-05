// A member's initial on their colour (D3, `.av`). The initial is white, or ink where white wouldn't read. A
// member colour always comes with an initial or a name (G3). Retired colours show as their replacement.
import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import {
  contrastRatio,
  displayMemberColor,
  fonts,
  onMemberColor,
  radii,
  sizes,
  useTheme,
} from './theme';

export interface AvatarProps {
  /** The member's display name; its first letter is shown and the whole name is what screen readers hear. */
  name: string;
  color: string | null;
  size?: number;
  testID?: string;
}

/** White on the colour if it reads at 3:1 (large bold text), else ink. Anything but #RRGGBB gets white. */
export function initialColor(background: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return onMemberColor.light;
  return contrastRatio(onMemberColor.light, background) >= 3 ? onMemberColor.light : onMemberColor.dark;
}

export function Avatar({ name, color, size = sizes.avatar, testID }: AvatarProps) {
  const { colors } = useTheme();
  const background = displayMemberColor(color) ?? colors.textMuted;
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase() ?? '?';
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      {...(testID ? { testID } : {})}
      style={[styles.base, { width: size, height: size, backgroundColor: background }]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.initial, { fontSize: size * 0.45, lineHeight: size * 0.6, color: initialColor(background) }]}
      >
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.bold },
});
