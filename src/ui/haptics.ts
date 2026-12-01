// Tap feedback (product principle: "big targets, haptics, undo"). One place wraps expo-haptics so modules stay
// platform-neutral (R36). Failures are ignored: feedback is a nicety, never a reason for a write to fail.
import * as Haptics from 'expo-haptics';

/** Something was logged or a timer started/stopped. */
export function hapticSuccess(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** A light tap: a choice changed (side switch, chip). */
export function hapticTap(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}
