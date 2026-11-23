import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';
import { spacing } from './theme';

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
  testID?: string;
}

export function EmptyState({ title, message, action, testID }: EmptyStateProps) {
  return (
    <View {...(testID ? { testID } : {})} style={styles.base}>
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
  base: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  center: { textAlign: 'center' },
});
