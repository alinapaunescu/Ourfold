// One calendar item in a list: member-colour dots, title and time. Opens the item (its module's screen).
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import type { CalendarItem } from '@/core/modules';
import { Text, minTouchTarget, radii, sizes, spacing, useTheme } from '@/ui';

import { itemColors, MAX_DOTS } from '../logic/display';
import { useItemWhen } from './itemText';
import { useMemberDirectory } from './members';

export function ItemRow({ item }: { item: CalendarItem }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { byId } = useMemberDirectory();
  const when = useItemWhen()(item);
  const dots = itemColors(item, (id) => byId.get(id)?.color ?? null, colors.primary).slice(0, MAX_DOTS);
  const href = item.href;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('calendar.openItem', { title: item.title, when })}
      disabled={!href}
      onPress={() => {
        if (href) router.push(href as Href);
      }}
      style={styles.row}
      testID={`calendar-item-${item.id}`}
    >
      <View style={styles.dots}>
        {dots.map((color, index) => (
          <View key={`${color}-${index}`} style={[styles.dot, { backgroundColor: color }]} />
        ))}
      </View>
      <View style={styles.text}>
        <Text>{item.title}</Text>
        <Text variant="caption" color="textMuted">
          {when}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget },
  dots: { flexDirection: 'row', gap: spacing.xxs, width: sizes.statusDot * 2 + spacing.xxs },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
  text: { flex: 1, gap: spacing.xxs },
});
