// "Whole family" / "Anyone" (D6, `.fam` in ourfold-calendar.html): the two-circles mark on a round light chip, the
// same size as a member's Avatar so they sit in a row together. It always comes with words nearby or as its label.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { brandMark, radii, sizes, useTheme } from './theme';

export interface FamilyMarkProps {
  /** What screen readers hear ("Whole family", "Anyone"). */
  label: string;
  size?: number;
  testID?: string;
}

export function FamilyMark({ label, size = sizes.avatar, testID }: FamilyMarkProps) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      {...(testID ? { testID } : {})}
      style={[styles.base, { width: size, height: size, backgroundColor: colors.surface }]}
    >
      <Svg width={size * 0.86} height={size * 0.66} viewBox="8 18 84 64">
        <Circle cx={38} cy={50} r={28} fill={brandMark.olive} />
        <Circle cx={62} cy={50} r={28} fill={brandMark.terracotta} />
        <Path d="M50 24.7a28 28 0 0 1 0 50.6 28 28 0 0 1 0-50.6z" fill={brandMark.overlap} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
});
