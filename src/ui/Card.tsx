// Cards (D3, `.card` and `.quiet` in the designs). default: surface with a hairline border. quiet: a soft olive
// panel with no border, for calm notes. live: soft terracotta, for the one thing running (G3).
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radii, spacing, useTheme, type ColorToken } from './theme';

export type CardVariant = 'default' | 'quiet' | 'live';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const background: Record<CardVariant, ColorToken> = {
  default: 'surface',
  quiet: 'primarySoft',
  live: 'accentSoft',
};

export function Card({ children, variant = 'default', style, testID }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      {...(testID ? { testID } : {})}
      style={[
        styles.base,
        { backgroundColor: colors[background[variant]] },
        variant === 'default' ? [styles.border, { borderColor: colors.border }] : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.card, padding: spacing.lg, gap: spacing.sm },
  border: { borderWidth: StyleSheet.hairlineWidth },
});
