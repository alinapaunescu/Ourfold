import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { radii, spacing, useTheme } from './theme';

export interface BannerProps {
  message: string;
  tone?: 'info' | 'error';
}

/** A calm inline notice. "error" uses the danger colour for the border only, never a red fill. */
export function Banner({ message, tone = 'info' }: BannerProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      style={[
        styles.base,
        { backgroundColor: colors.surfaceMuted, borderColor: tone === 'error' ? colors.danger : colors.border },
      ]}
    >
      <Text>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, borderRadius: radii.md, padding: spacing.md },
});
