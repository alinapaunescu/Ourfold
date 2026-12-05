// A 44 pt round-cornered checkbox (two taps to log: one tap here completes the chore or item).
import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';

import { Text } from './Text';
import { minTouchTarget, radii, sizes, useTheme } from './theme';

export interface CheckboxProps {
  checked: boolean;
  /** Says what tapping does, e.g. "Mark “Bins” done". */
  accessibilityLabel: string;
  onPress: () => void;
  /** Extra screen-reader actions (e.g. the row's swipe actions). */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  testID?: string;
}

export function Checkbox({
  checked,
  accessibilityLabel,
  onPress,
  accessibilityActions,
  onAccessibilityAction,
  testID,
}: CheckboxProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}
      onPress={onPress}
      {...(accessibilityActions ? { accessibilityActions } : {})}
      {...(onAccessibilityAction ? { onAccessibilityAction } : {})}
      hitSlop={4}
      {...(testID ? { testID } : {})}
      style={styles.target}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: checked ? colors.primary : colors.border,
            backgroundColor: checked ? colors.primary : colors.surface,
          },
        ]}
      >
        {checked ? (
          <Text variant="label" color="primaryText" accessible={false}>
            ✓
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: sizes.checkbox,
    height: sizes.checkbox,
    borderRadius: radii.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
