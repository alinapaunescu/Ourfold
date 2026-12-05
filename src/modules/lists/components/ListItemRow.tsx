// One list item: checkbox and text. Swipe right to check (or uncheck), left to delete; the screen offers undo.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Checkbox, SwipeableRow, Text, minTouchTarget, spacing, swipeAccessibility, useTheme } from '@/ui';

import type { ListItem } from '../repo';

export interface ListItemRowProps {
  item: ListItem;
  onToggle: () => void;
  onDelete: () => void;
}

export function ListItemRow({ item, onToggle, onDelete }: ListItemRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const checked = item.checked_at !== null;
  const toggle = {
    label: checked ? t('lists.list.swipeUncheck') : t('lists.list.swipeCheck'),
    onAction: onToggle,
    colorToken: 'primary' as const,
  };
  const remove = { label: t('lists.list.swipeDelete'), onAction: onDelete, colorToken: 'danger' as const };

  return (
    <SwipeableRow startAction={toggle} endAction={remove} testID={`item-${item.id}`}>
      <View style={[styles.row, { backgroundColor: colors.surface }]}>
        <Checkbox
          checked={checked}
          accessibilityLabel={
            checked
              ? t('lists.list.uncheck', { text: item.text })
              : t('lists.list.check', { text: item.text })
          }
          onPress={onToggle}
          {...swipeAccessibility([remove])}
          testID={`item-toggle-${item.id}`}
        />
        <Text style={[styles.text, checked ? styles.checked : null]} color={checked ? 'textMuted' : 'text'}>
          {item.text}
        </Text>
      </View>
    </SwipeableRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouchTarget, gap: spacing.xs },
  text: { flex: 1, paddingVertical: spacing.sm },
  checked: { textDecorationLine: 'line-through' },
});
