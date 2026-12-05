// A radio card (D3, `.opt`): one of a few choices, each with a title and an optional line. The chosen one has an
// olive border, a soft olive fill and a filled radio. Put several in a View with accessibilityRole="radiogroup".
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { minTouchTarget, radii, spacing, useTheme } from './theme';

export interface OptionCardProps {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

const RADIO = 22;

export function OptionCard({ title, description, selected, onPress, testID }: OptionCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={description ? `${title}, ${description}` : title}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      {...(testID ? { testID } : {})}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.textMuted }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
      </View>
      <View style={styles.text}>
        <Text variant="label">{title}</Text>
        {description ? (
          <Text variant="caption" color="textMuted">
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  radio: {
    width: RADIO,
    height: RADIO,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: RADIO / 2, height: RADIO / 2, borderRadius: radii.pill },
  text: { flex: 1, gap: spacing.xxs },
});
