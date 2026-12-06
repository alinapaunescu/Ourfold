// A module screen's say over the app stack's header (the bar with the module's name and Back, drawn by AppShell
// for the whole route group). While the screen is focused its options apply; leaving it puts the usual header
// back. The night look hides it (D9: nothing but the night look on screen); a short form opened from the night
// look takes the night colours.
import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback } from 'react';

export interface AppHeaderOptions {
  headerShown?: boolean;
  headerStyle?: { backgroundColor: string };
  headerTintColor?: string;
  headerShadowVisible?: boolean;
}

const USUAL: Required<{ [K in keyof AppHeaderOptions]: AppHeaderOptions[K] | undefined }> = {
  headerShown: true,
  headerStyle: undefined,
  headerTintColor: undefined,
  headerShadowVisible: undefined,
};

/** `options` should be a constant (or memoized); null leaves the header alone. */
export function useAppHeader(options: AppHeaderOptions | null): void {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      if (options === null) return;
      const parent = navigation.getParent();
      parent?.setOptions(options);
      return () => parent?.setOptions(USUAL);
    }, [navigation, options]),
  );
}
