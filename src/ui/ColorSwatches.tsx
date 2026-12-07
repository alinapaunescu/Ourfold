import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { memberColors, minTouchTarget, radii, sizes, spacing, useTheme } from './theme';

export interface ColorSwatchesProps {
  value: string | null;
  onChange: (color: string) => void;
  /** Accessible names for each colour, same order as `memberColors`. */
  colorNames: readonly string[];
  label: string;
  /**
   * Colours someone else already wears (upper-cased #RRGGBB → their name, D12): shown dimmed with the name under
   * them, and not pickable.
   */
  taken?: ReadonlyMap<string, string>;
  /** The screen-reader name of a taken swatch, e.g. "Teal, Alex's colour". */
  takenLabel?: (colorName: string, ownerName: string) => string;
}

/** A row of the member colours. The selected one gets a ring; a colour someone else wears is locked. */
export function ColorSwatches({ value, onChange, colorNames, label, taken, takenLabel }: ColorSwatchesProps) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {memberColors.map((color, index) => {
        const selected = value?.toUpperCase() === color.toUpperCase();
        const owner = selected ? undefined : taken?.get(color.toUpperCase());
        const colorName = colorNames[index] ?? color;
        const locked = owner !== undefined;
        return (
          <View key={color} style={styles.cell}>
            <Pressable
              accessibilityRole="radio"
              accessibilityLabel={locked && takenLabel ? takenLabel(colorName, owner) : colorName}
              accessibilityState={{ selected, disabled: locked }}
              disabled={locked}
              onPress={() => onChange(color)}
              style={[styles.target, selected && { borderColor: colors.text }]}
              testID={`swatch-${color.slice(1).toUpperCase()}`}
            >
              <View style={[styles.dot, { backgroundColor: color }, locked && styles.locked]} />
            </Pressable>
            {locked ? (
              <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.owner}>
                {owner}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { alignItems: 'center', width: minTouchTarget },
  locked: { opacity: 0.35 },
  owner: { maxWidth: minTouchTarget },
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
