import type { ReactNode } from 'react';
import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native';

import { typography, useTheme, type ColorToken, type TypographyVariant } from './theme';

export interface TextProps extends Omit<RNTextProps, 'children'> {
  children: ReactNode;
  variant?: TypographyVariant;
  color?: ColorToken;
}

/** Themed text. Titles and headings are announced as headers by screen readers. */
export function Text({ children, variant = 'body', color = 'text', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const isHeader = variant === 'title' || variant === 'heading';
  return (
    <RNText
      accessibilityRole={isHeader ? 'header' : 'text'}
      {...rest}
      style={[styles[variant], { color: colors[color] }, style]}
    >
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create(typography);
