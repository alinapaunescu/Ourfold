// Small pieces the Settings screens share (D12): a labelled segmented choice, a switch row inset like a list row
// (inside a GroupedList card), and an hour stepper.
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, SegmentedControl, Text, ToggleRow, radii, spacing, useTheme } from '@/ui';

export function SettingChoice<T extends string>({
  label,
  hint,
  segments,
  value,
  onChange,
  testID,
}: {
  label: string;
  hint?: string;
  segments: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  return (
    <View style={styles.choice} accessibilityLabel={label}>
      <Text variant="label">{label}</Text>
      <SegmentedControl segments={segments} value={value} onChange={onChange} {...(testID ? { testID } : {})} />
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** A switch row inside a GroupedList card, with the same inset as a ListRow. */
export function SettingToggle(props: ComponentProps<typeof ToggleRow>) {
  return (
    <View style={styles.toggle}>
      <ToggleRow {...props} />
    </View>
  );
}

/** "From − 22:00 +": whole hours, wrapping round midnight. */
export function HourStepper({
  label,
  value,
  onChange,
  lessLabel,
  moreLabel,
  testID,
}: {
  label: string;
  /** "HH:MM" */
  value: string;
  onChange: (value: string) => void;
  lessLabel: string;
  moreLabel: string;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stepper, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Text variant="label" style={styles.stepLabel}>
        {label}
      </Text>
      <Button
        label="−"
        variant="secondary"
        accessibilityLabel={lessLabel}
        onPress={() => onChange(shiftHour(value, -1))}
        testID={`${testID}-less`}
      />
      <Text variant="heading" accessibilityLabel={`${label} ${value}`} testID={testID}>
        {value}
      </Text>
      <Button
        label="+"
        variant="secondary"
        accessibilityLabel={moreLabel}
        onPress={() => onChange(shiftHour(value, 1))}
        testID={`${testID}-more`}
      />
    </View>
  );
}

/** "22:00" + 1 → "23:00", "23:00" + 1 → "00:00" (the minutes stay). Plain text: no clock or zone involved. */
export function shiftHour(value: string, by: number): string {
  const [hours = '0', minutes = '00'] = value.split(':');
  const next = (((Number(hours) + by) % 24) + 24) % 24;
  return `${String(next).padStart(2, '0')}:${minutes}`;
}

const styles = StyleSheet.create({
  choice: { gap: spacing.xs },
  toggle: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.card,
  },
  stepLabel: { flex: 1 },
});
