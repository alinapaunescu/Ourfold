// A row with one swipe action on each side (e.g. swipe right to check, left to delete). The action runs as soon
// as the row is swiped open, then the row springs back; screens pair it with an undo toast instead of a confirm.
// Swiping isn't available to screen-reader users: the row's own touchable must offer the same actions as
// accessibility actions (see `swipeAccessibility`).
import type { ReactNode } from 'react';
import { useRef } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';
import ReanimatedSwipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Text } from './Text';
import { spacing, useTheme, type ColorToken } from './theme';

export interface SwipeAction {
  label: string;
  onAction: () => void;
  /** Background of the revealed panel. */
  colorToken: ColorToken;
}

export interface SwipeableRowProps {
  children: ReactNode;
  /** Revealed by swiping right. */
  startAction?: SwipeAction;
  /** Revealed by swiping left. */
  endAction?: SwipeAction;
  testID?: string;
}

function Panel({ action, align }: { action: SwipeAction; align: 'flex-start' | 'flex-end' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors[action.colorToken], alignItems: align }]}>
      <Text variant="label" color="primaryText">
        {action.label}
      </Text>
    </View>
  );
}

/** Accessibility props offering `actions` (by label) to screen readers, for the row's main touchable. */
export function swipeAccessibility(actions: readonly (SwipeAction | undefined)[]): {
  accessibilityActions: AccessibilityActionInfo[];
  onAccessibilityAction: (event: AccessibilityActionEvent) => void;
} {
  const present = actions.filter((a): a is SwipeAction => a !== undefined);
  return {
    accessibilityActions: present.map((action) => ({ name: action.label, label: action.label })),
    onAccessibilityAction: (event) =>
      present.find((action) => action.label === event.nativeEvent.actionName)?.onAction(),
  };
}

export function SwipeableRow({ children, startAction, endAction, testID }: SwipeableRowProps) {
  const swipeable = useRef<SwipeableMethods>(null);

  // Act as soon as the release crosses the threshold (`onSwipeableWillOpen`), not when the open spring settles
  // (`onSwipeableOpen`): that spring is heavily damped, and waiting for it delayed the action and its undo toast
  // by ~0.8 s on device. Closing right away cancels the open animation, so `onSwipeableOpen` never fires.
  const onOpen = (direction: SwipeDirection) => {
    const action = direction === SwipeDirection.RIGHT ? startAction : endAction;
    swipeable.current?.close();
    action?.onAction();
  };

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      friction={2}
      leftThreshold={spacing.xxl * 2}
      rightThreshold={spacing.xxl * 2}
      onSwipeableWillOpen={onOpen}
      {...(startAction ? { renderLeftActions: () => <Panel action={startAction} align="flex-start" /> } : {})}
      {...(endAction ? { renderRightActions: () => <Panel action={endAction} align="flex-end" /> } : {})}
      {...(testID ? { testID: `${testID}-swipe` } : {})}
    >
      <View {...(testID ? { testID } : {})}>{children}</View>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl },
});
