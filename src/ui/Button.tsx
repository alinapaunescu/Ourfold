// Buttons (D3, `.btn` in the designs). primary: filled olive, the way forward. secondary: olive outline.
// ghost: olive text only. danger: filled red, only for the one final destructive step (G3).
import { Pressable, StyleSheet } from 'react-native';

import { Text } from './Text';
import { radii, sizes, spacing, useTheme, type ColorToken } from './theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Defaults to `label`. Set it when the label alone is ambiguous. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const textColor: Record<ButtonVariant, ColorToken> = {
  primary: 'primaryText',
  secondary: 'primary',
  ghost: 'primary',
  danger: 'primaryText',
};

const fill: Record<ButtonVariant, ColorToken | null> = {
  primary: 'primary',
  secondary: null,
  ghost: null,
  danger: 'danger',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const background = fill[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      {...(testID ? { testID } : {})}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: background ? colors[background] : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
        variant === 'secondary' ? [styles.outline, { borderColor: colors.primary }] : null,
      ]}
    >
      <Text variant="label" color={textColor[variant]} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: sizes.button,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outline: { borderWidth: 1.5 },
  label: { textAlign: 'center' },
});
