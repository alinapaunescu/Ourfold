// A short timeline (D3, `.tl`): one line per item with a dot, a muted date or time, then the text. The dot takes
// an optional colour (a member colour, always next to words, G3).
import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { radii, sizes, spacing, useTheme } from './theme';

export interface TimelineItem {
  key: string;
  /** Already formatted for display ("09:40", "Tue 3 Dec"). */
  date: string;
  text: string;
  color?: string | null;
}

export interface TimelineProps {
  items: readonly TimelineItem[];
  testID?: string;
}

export function Timeline({ items, testID }: TimelineProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.list} {...(testID ? { testID } : {})}>
      {items.map((item) => (
        <View key={item.key} style={styles.item} accessible accessibilityLabel={`${item.date}, ${item.text}`}>
          <View style={[styles.dot, { backgroundColor: item.color ?? colors.primary }]} />
          <Text variant="caption" color="textMuted">
            {item.date}
          </Text>
          <Text variant="caption" style={styles.text}>
            {item.text}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
  text: { flex: 1 },
});
