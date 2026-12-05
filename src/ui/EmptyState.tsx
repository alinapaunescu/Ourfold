import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { radii, sizes, spacing, useTheme } from './theme';

export interface EmptyStateProps {
  title: string;
  message?: string;
  /** An optional icon in a soft olive circle above the title. */
  icon?: IconName;
  action?: { label: string; onPress: () => void };
  testID?: string;
}

export function EmptyState({ title, message, icon, action, testID }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View {...(testID ? { testID } : {})} style={styles.base}>
      {icon ? (
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Icon name={icon} colorToken="primary" knockout={colors.primarySoft} />
        </View>
      ) : null}
      <Text variant="heading" style={styles.center}>
        {title}
      </Text>
      {message ? (
        <Text color="textMuted" style={styles.center}>
          {message}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  icon: {
    width: sizes.emptyIcon,
    height: sizes.emptyIcon,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
