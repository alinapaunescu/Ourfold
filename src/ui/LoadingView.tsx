import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { spacing, useTheme } from './theme';

export interface LoadingViewProps {
  /** Optional line under the spinner, e.g. "Getting your family's data…". */
  message?: string;
  detail?: string;
  /** Accessible name of the spinner. */
  label: string;
}

/** Full-screen centred spinner, themed for light and dark. */
export function LoadingView({ message, detail, label }: LoadingViewProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ActivityIndicator accessibilityLabel={label} color={colors.primary} size="large" />
      {message ? <Text variant="heading">{message}</Text> : null}
      {detail ? (
        <Text color="textMuted" style={styles.detail}>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  detail: { textAlign: 'center' },
});
