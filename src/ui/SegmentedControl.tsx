import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { minTouchTarget, radii, spacing, useTheme } from './theme';

export interface SegmentedControlProps<T extends string> {
  segments: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}

/** A row of mutually exclusive choices. Built from Pressables so it looks and works the same on both platforms. */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  testID,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      {...(testID ? { testID } : {})}
      style={[styles.base, { backgroundColor: colors.surfaceMuted }]}
    >
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={segment.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(segment.value)}
            testID={`segment-${segment.value}`}
            style={[styles.segment, selected ? { backgroundColor: colors.surface } : null]}
          >
            <Text variant="label" color={selected ? 'text' : 'textMuted'}>
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', borderRadius: radii.pill, padding: spacing.xxs, gap: spacing.xxs },
  segment: {
    flex: 1,
    minHeight: minTouchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
