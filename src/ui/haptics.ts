// Tap feedback (product principle: "big targets, haptics, undo"). One place wraps expo-haptics so modules stay
// platform-neutral (R36). Failures are ignored: feedback is a nicety, never a reason for a write to fail.
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform } from 'react-native';

/** Something was logged or a timer started/stopped. */
export function hapticSuccess(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** A light tap: a choice changed (side switch, chip). */
export function hapticTap(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/**
 * One light haptic per log (D9, "Felt, not heard"): a light impact on iPhone, Android's CONFIRM. Never a sound.
 */
export function hapticLog(): void {
  const done =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  done.catch(() => undefined);
}

/** Says `message` with VoiceOver or TalkBack ("Feed started, left. Undo available."). */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
