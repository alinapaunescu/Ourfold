// A large logging target (night-time, one-handed): at least 1.5 × the minimum touch target, label plus an optional
// caption.
import { Pressable, StyleSheet } from 'react-native';

import { Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

const BIG_TARGET = Math.round(minTouchTarget * 1.5);

export interface BigButtonProps {
  label: string;
  caption?: string | null;
  accessibilityLabel: string;
  onPress: () => void;
  emphasis?: boolean;
  testID?: string;
}

export function BigButton({
  label,
  caption,
  accessibilityLabel,
  onPress,
  emphasis = false,
  testID,
}: BigButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: emphasis ? colors.primary : colors.surfaceMuted,
          borderColor: emphasis ? colors.primary : colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text variant="label" color={emphasis ? 'primaryText' : 'text'} style={styles.center}>
        {label}
      </Text>
      {caption ? (
        <Text
          variant="caption"
          color={emphasis ? 'primaryText' : 'textMuted'}
          style={styles.center}
        >
          {caption}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: BIG_TARGET,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
  },
  center: { textAlign: 'center' },
});
