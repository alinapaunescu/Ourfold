// The shared module-screen pattern (D3, `ourfold-home.html`): back to Home unless the module is the pinned tab
// (G13: one component either way), the title and one line, an optional chip row, a scrolling body of grouped
// lists, and an optional Fab. Every module screen in D8–D11 is built on it.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Fab, type FabProps } from './Fab';
import { ScreenHeader } from './ScreenHeader';
import { sizes, spacing, useTheme } from './theme';

export interface ModuleScreenProps {
  title: string;
  subtitle?: string;
  /** True when the module is the person's pinned tab: then there is no back button. */
  isTabRoot: boolean;
  /**
   * Where back goes when the screen was opened from Home ("Home"). Leave it out while the app's stack header
   * draws the back button (module route groups until they all move onto this pattern).
   */
  back?: { label: string; onPress: () => void };
  /** An element on the right of the title, such as a header action. */
  right?: ReactNode;
  /** A filter row under the header, usually ChoiceChips. */
  chips?: ReactNode;
  /** The body: GroupedLists, cards, an EmptyState. */
  children: ReactNode;
  fab?: FabProps;
  /** Drawn over the content, such as an UndoToast. */
  overlay?: ReactNode;
  /** Safe-area edges to pad; the screen draws its own title, so the top by default. */
  edges?: readonly Edge[];
  testID?: string;
}

export function ModuleScreen({
  title,
  subtitle,
  isTabRoot,
  back,
  right,
  chips,
  children,
  fab,
  overlay,
  edges = ['top'],
  testID,
}: ModuleScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.fill, { backgroundColor: colors.background }]}
      {...(testID ? { testID } : {})}
    >
      <ScrollView
        contentContainerStyle={[styles.content, fab ? styles.roomForFab : null]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={title}
          {...(subtitle ? { subtitle } : {})}
          {...(isTabRoot || !back ? {} : { back })}
          {...(right ? { right } : {})}
          testID="module-screen-header"
        />
        {chips ? <View>{chips}</View> : null}
        {children}
      </ScrollView>
      {fab ? <Fab tone="primary" {...fab} /> : null}
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  roomForFab: { paddingBottom: sizes.fab + spacing.xxl },
});
