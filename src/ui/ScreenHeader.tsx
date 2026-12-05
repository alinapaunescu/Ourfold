// A screen's own header (D3, `.hd`): an optional olive back button ("‹ Home"), the large title and one muted
// line under it. An optional element sits on the right of the title, such as a "+" button.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { minTouchTarget, spacing } from './theme';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** The back button: `label` is where it goes ("Home"); it is also what screen readers hear. */
  back?: { label: string; onPress: () => void; accessibilityLabel?: string };
  right?: ReactNode;
  testID?: string;
}

export function ScreenHeader({ title, subtitle, back, right, testID }: ScreenHeaderProps) {
  return (
    <View style={styles.wrap} {...(testID ? { testID } : {})}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={back.accessibilityLabel ?? back.label}
          onPress={back.onPress}
          hitSlop={spacing.sm}
          testID={testID ? `${testID}-back` : 'screen-header-back'}
          style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Icon name="back" size={18} colorToken="primary" weight="bold" />
          <Text variant="label" color="primary">
            {back.label}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.titleRow}>
        <View style={styles.titles}>
          <Text variant="title">{title}</Text>
          {subtitle ? <Text color="textMuted">{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    minHeight: minTouchTarget,
    marginLeft: -spacing.xs,
    paddingRight: spacing.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  titles: { flex: 1, gap: spacing.xxs },
});
