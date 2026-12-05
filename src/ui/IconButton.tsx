import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { minTouchTarget, radii } from './theme';

export interface IconButtonProps {
  /** The icon element, usually `<Icon name="…" />` from ./Icon. */
  icon: ReactNode;
  /** Required: icon-only buttons have no visible text (R17). */
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function IconButton({ icon, accessibilityLabel, onPress, disabled = false, testID }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      {...(testID ? { testID } : {})}
      style={({ pressed }) => [styles.base, { opacity: disabled ? 0.5 : pressed ? 0.6 : 1 }]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
