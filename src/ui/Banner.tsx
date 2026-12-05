import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { radii, spacing, useTheme } from './theme';

export interface BannerProps {
  message: string;
  tone?: 'info' | 'error';
}

/**
 * A calm inline notice (D3). info: a soft olive panel. error: the surface with a danger border and the words
 * in the danger colour, never a red fill (G3).
 */
export function Banner({ message, tone = 'info' }: BannerProps) {
  const { colors } = useTheme();
  const error = tone === 'error';
  return (
    <View
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      style={[
        styles.base,
        error
          ? { backgroundColor: colors.surface, borderColor: colors.danger }
          : { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
      ]}
    >
      <Text color={error ? 'danger' : 'text'}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, borderRadius: radii.card, padding: spacing.md },
});
