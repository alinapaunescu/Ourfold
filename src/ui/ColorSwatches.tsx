import { Pressable, StyleSheet, View } from 'react-native';

import { memberColors, minTouchTarget, radii, sizes, spacing, useTheme } from './theme';

export interface ColorSwatchesProps {
  value: string | null;
  onChange: (color: string) => void;
  /** Accessible names for each colour, same order as `memberColors`. */
  colorNames: readonly string[];
  label: string;
}

/** A row of the member colours. The selected one gets a ring. */
export function ColorSwatches({ value, onChange, colorNames, label }: ColorSwatchesProps) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {memberColors.map((color, index) => {
        const selected = value?.toUpperCase() === color.toUpperCase();
        return (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={colorNames[index] ?? color}
            accessibilityState={{ selected }}
            onPress={() => onChange(color)}
            style={[styles.target, selected && { borderColor: colors.text }]}
          >
            <View style={[styles.dot, { backgroundColor: color }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  target: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: sizes.swatchDot, height: sizes.swatchDot, borderRadius: radii.pill },
});
