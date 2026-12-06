import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { spacing, useTheme } from './theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
  /** Safe-area edges to pad. Screens under a header usually omit 'top'. */
  edges?: readonly Edge[];
  /** Drawn over the content (outside the scroll view), such as an UndoToast. */
  overlay?: ReactNode;
  testID?: string;
}

/**
 * Every screen's root. Handles safe areas, which Android edge-to-edge requires (R38),
 * and the themed background.
 */
export function Screen({ children, scroll = true, edges = ['top', 'bottom'], overlay, testID }: ScreenProps) {
  const { colors } = useTheme();
  const content = scroll ? (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill]}>{children}</View>
  );

  return (
    <SafeAreaView
      edges={edges}
      {...(testID ? { testID } : {})}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      {content}
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
});
