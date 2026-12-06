// A large logging target (night-time, one-handed): at least 1.5 × the minimum touch target, an optional glyph, the
// label and an optional caption ("Next side"). `emphasis` fills it olive (the next side, or "Woke up").
import { Pressable, StyleSheet } from 'react-native';

import { Icon, Text, minTouchTarget, radii, spacing, useTheme, type IconName } from '@/ui';

const BIG_TARGET = Math.round(minTouchTarget * 1.5);

export interface BigButtonProps {
  label: string;
  caption?: string | null;
  icon?: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  emphasis?: boolean;
  /** Three in a row (the Baby tab's grid) instead of two. */
  narrow?: boolean;
  testID?: string;
}

export function BigButton({
  label,
  caption,
  icon,
  accessibilityLabel,
  onPress,
  emphasis = false,
  narrow = false,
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
        narrow ? styles.narrow : null,
        {
          backgroundColor: emphasis ? colors.primary : colors.surfaceMuted,
          borderColor: emphasis ? colors.primary : colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} colorToken={emphasis ? 'primaryText' : 'text'} knockout={emphasis ? colors.primary : colors.surfaceMuted} /> : null}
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
  narrow: { flexBasis: '28%' },
  center: { textAlign: 'center' },
});
