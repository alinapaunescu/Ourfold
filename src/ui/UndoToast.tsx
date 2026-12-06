// "Undo instead of confirm" (product principle, G4): a dark pill above the bottom edge with an Undo action
// (D3, `.undo`: "Feed logged · Undo"). It hides itself after 6 seconds. Announced politely to screen readers.
// While it shows, a Fab on the same screen moves up (undoToastStore).
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './Icon';
import { Text } from './Text';
import { minTouchTarget, radii, raised, spacing, useTheme } from './theme';
import { useUndoToastLift } from './undoToastStore';

/** Undo stays offered for 6 seconds (redesign rule G4, ADR 011). */
export const UNDO_TOAST_MS = 6000;

export interface UndoToastProps {
  /** null hides the toast. A new message restarts the timer. */
  message: string | null;
  undoLabel: string;
  /** Without it the toast only says what happened (nothing to undo). */
  onUndo?: (() => void) | null;
  /** Called when the toast times out (or is replaced); the change it offered to undo stays. */
  onDismiss: () => void;
  testID?: string;
  /** False when the screen announces the offer itself (useUndoOffers), so it isn't read twice. */
  liveRegion?: boolean;
}

export function UndoToast({
  message,
  undoLabel,
  onUndo,
  onDismiss,
  testID = 'undo-toast',
  liveRegion = true,
}: UndoToastProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const setLift = useUndoToastLift((state) => state.setLift);
  const bottom = insets.bottom + spacing.lg;

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(onDismiss, UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  useEffect(() => {
    if (message === null) return;
    return () => setLift(0);
  }, [message, setLift]);

  if (message === null) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom }]}
      testID={testID}
      onLayout={(event) => setLift(bottom + event.nativeEvent.layout.height)}
    >
      <View style={[styles.toast, raised, { backgroundColor: colors.inverseSurface }]}>
        <Text
          style={[styles.message, { color: colors.inverseText }]}
          {...(liveRegion
            ? { accessibilityLiveRegion: 'polite' as const, accessibilityRole: 'alert' as const }
            : {})}
        >
          {message}
        </Text>
        {onUndo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={undoLabel}
            onPress={onUndo}
            testID={`${testID}-undo`}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="undo" size={18} color={colors.inversePrimary} weight="bold" />
            <Text variant="label" style={{ color: colors.inversePrimary }}>
              {undoLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.button,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    alignSelf: 'stretch',
  },
  message: { flex: 1 },
  action: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
});
