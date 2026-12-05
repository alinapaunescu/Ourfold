// A row of chips: pick one (radio) or several (checkbox). Used where a segmented control would be too narrow,
// e.g. choosing a family member or weekdays. One row that scrolls sideways and never wraps (D3, `.chips`).
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { minTouchTarget, radii, sizes, spacing, useTheme } from './theme';

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Optional colour dot (e.g. a member colour). */
  color?: string | null;
  /** Spoken instead of `label` when the label is abbreviated (e.g. "Mon" → "Monday"). */
  accessibilityLabel?: string;
}

export interface ChoiceChipsProps<T extends string> {
  label: string;
  choices: readonly Choice<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  multiple?: boolean;
  testID?: string;
}

export function ChoiceChips<T extends string>({
  label,
  choices,
  selected,
  onToggle,
  multiple = false,
  testID = 'chips',
}: ChoiceChipsProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="label">{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        accessibilityRole={multiple ? undefined : 'radiogroup'}
        testID={testID}
      >
        {choices.map((choice) => {
          const isOn = selected.includes(choice.value);
          return (
            <Pressable
              key={choice.value}
              accessibilityRole={multiple ? 'checkbox' : 'radio'}
              accessibilityLabel={choice.accessibilityLabel ?? choice.label}
              accessibilityState={multiple ? { checked: isOn } : { selected: isOn }}
              onPress={() => onToggle(choice.value)}
              testID={`${testID}-${choice.value}`}
              style={[
                styles.chip,
                {
                  borderColor: isOn ? colors.primarySoft : colors.border,
                  backgroundColor: isOn ? colors.primarySoft : colors.surface,
                },
              ]}
            >
              {choice.color ? <View style={[styles.dot, { backgroundColor: choice.color }]} /> : null}
              <Text variant="label" color={isOn ? 'primary' : 'text'}>
                {choice.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
});
