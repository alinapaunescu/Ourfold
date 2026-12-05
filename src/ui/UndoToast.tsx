// "Undo instead of confirm" (product principle): a short notice above the bottom edge with an Undo button. It
// hides itself after a few seconds. Announced politely to screen readers.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { Text } from './Text';
import { radii, raised, spacing, useTheme } from './theme';

/** Undo stays offered for 6 seconds (redesign rule G4, ADR 011). */
export const UNDO_TOAST_MS = 6000;

export interface UndoToastProps {
  /** null hides the toast. A new message restarts the timer. */
  message: string | null;
  undoLabel: string;
  onUndo: () => void;
  /** Called when the toast times out (or is replaced); the change it offered to undo stays. */
  onDismiss: () => void;
  testID?: string;
}

export function UndoToast({ message, undoLabel, onUndo, onDismiss, testID = 'undo-toast' }: UndoToastProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(onDismiss, UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (message === null) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + spacing.lg }]}
      testID={testID}
    >
      <View
        style={[styles.toast, raised, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text style={styles.message} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {message}
        </Text>
        <Button label={undoLabel} variant="ghost" onPress={onUndo} testID={`${testID}-undo`} />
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
    borderRadius: radii.md,
    borderWidth: 1,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    alignSelf: 'stretch',
  },
  message: { flex: 1 },
});
