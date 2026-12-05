// A view that fades in when it appears, and fades out before it goes when `leaving` is set (D5: cards on Today
// arrive and leave softly, so nothing jumps under a thumb when the partner logs something or switches a module off).
// React Native's own Animated on the native driver: the fade needs no worklets.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

export const FADE_MS = 240;

export interface FadeViewProps {
  children: ReactNode;
  /** Fade out, then call `onFaded` (the parent removes the view). */
  leaving?: boolean;
  onFaded?: () => void;
  testID?: string;
}

export function FadeView({ children, leaving = false, onFaded, testID }: FadeViewProps) {
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: leaving ? 0 : 1,
      duration: FADE_MS,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && leaving) onFaded?.();
    });
    return () => animation.stop();
  }, [opacity, leaving, onFaded]);

  return (
    <Animated.View
      style={{ opacity, pointerEvents: leaving ? 'none' : 'auto' }}
      {...(testID ? { testID } : {})}
    >
      {children}
    </Animated.View>
  );
}
