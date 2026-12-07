// One list item (D11, `.row`): the tick on the left, the words, who added it on the right. Swipe right to tick (or
// untick), left to delete; a screen reader gets both as actions on the tick (G8). The screen offers Undo.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Avatar, Checkbox, SwipeableRow, Text, sizes, spacing, swipeAccessibility, useTheme } from '@/ui';

import type { ListItem, ListKind } from '../repo';
import type { ListMember } from './members';

export interface ListItemRowProps {
  item: ListItem;
  kind: ListKind;
  addedBy: ListMember | null;
  onToggle: () => void;
  onDelete: () => void;
}

export function ListItemRow({ item, kind, addedBy, onToggle, onDelete }: ListItemRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const checked = item.checked_at !== null;
  const toggle = {
    label: checked ? t('lists.list.swipeUncheck') : t(`lists.list.swipeCheck.${kind}`),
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
            checked ? t('lists.list.uncheck', { text: item.text }) : t('lists.list.check', { text: item.text })
          }
          onPress={onToggle}
          {...swipeAccessibility([remove])}
          testID={`item-toggle-${item.id}`}
        />
        <Text style={[styles.text, checked ? styles.checked : null]} color={checked ? 'textMuted' : 'text'}>
          {item.text}
        </Text>
        {addedBy?.name ? (
          <Avatar name={addedBy.name} color={addedBy.color} />
        ) : null}
      </View>
    </SwipeableRow>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.row,
    gap: spacing.xs,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
  },
  text: { flex: 1, paddingVertical: spacing.sm },
  checked: { textDecorationLine: 'line-through' },
});
