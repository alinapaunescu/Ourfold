// A group label (small capitals, muted) above a rounded box of rows, divided by hairlines (D3, `.grp` + `.box`).
// The label may carry one text action on the right, such as "Edit".
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { minTouchTarget, radii, spacing, useTheme } from './theme';

export interface GroupedListProps {
  label?: string;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
  children: ReactNode;
  testID?: string;
}

export function GroupedList({ label, action, children, testID }: GroupedListProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.wrap} {...(testID ? { testID } : {})}>
      {label || action ? (
        <View style={styles.header}>
          {label ? (
            <Text variant="overline" color="textMuted" accessibilityRole="header" style={styles.label}>
              {label}
            </Text>
          ) : (
            <View style={styles.label} />
          )}
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.accessibilityLabel ?? action.label}
              onPress={action.onPress}
              hitSlop={spacing.sm}
              style={styles.action}
            >
              <Text variant="label" color="primary">
                {action.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  label: { flex: 1 },
  action: { minHeight: minTouchTarget / 2, justifyContent: 'flex-end' },
  box: { borderRadius: radii.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth },
});
