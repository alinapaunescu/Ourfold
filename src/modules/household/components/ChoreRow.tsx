// One chore occurrence: checkbox (complete / uncomplete), title and who/when. Tap the text to edit; swipe right
// to toggle done, left to delete. The screen shows the undo toast.
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { formatCalendarDate } from '@/core/time';
import { SwipeableRow, Text, minTouchTarget, radii, sizes, spacing, swipeAccessibility, useTheme } from '@/ui';

import { rruleToRepeat } from '../logic/repeat';
import type { DueChore } from '../logic/occurrences';
import type { Chore } from '../repo';
import { Checkbox } from './Checkbox';
import type { MemberInfo } from './members';

export type ChoreRowContext = 'overdue' | 'today' | 'upcoming' | 'anytime';

export interface ChoreRowProps {
  entry: DueChore<Chore>;
  context: ChoreRowContext;
  assignee: MemberInfo | null;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ChoreRow({ entry, context, assignee, onToggle, onEdit, onDelete }: ChoreRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { chore, done, date } = entry;

  const repeat = rruleToRepeat(chore.rrule);
  const when =
    context === 'overdue'
      ? t('household.chores.due', { date: formatCalendarDate(date) })
      : context === 'upcoming'
        ? t('household.chores.next', { date: formatCalendarDate(date) })
        : repeat.kind === 'none'
          ? null
          : t(`household.chores.repeat.${repeat.kind}`);
  const who = assignee?.name || t('household.chores.anyone');
  const details = [who, when, t(`household.editor.effortLevels.${chore.effort}`)].filter(Boolean).join(' · ');

  const toggle = {
    label: done ? t('household.chores.swipeNotDone') : t('household.chores.swipeDone'),
    onAction: onToggle,
    colorToken: 'primary' as const,
  };
  const remove = { label: t('common.delete'), onAction: onDelete, colorToken: 'danger' as const };
  const canToggle = context !== 'upcoming';

  return (
    <SwipeableRow
      {...(canToggle ? { startAction: toggle } : {})}
      endAction={remove}
      testID={`chore-${chore.id}`}
    >
      <View style={[styles.row, { backgroundColor: colors.surface }]}>
        {canToggle ? (
          <Checkbox
            checked={done}
            accessibilityLabel={
              done
                ? t('household.chores.markNotDone', { title: chore.title })
                : t('household.chores.markDone', { title: chore.title })
            }
            onPress={onToggle}
            testID={`chore-toggle-${chore.id}`}
          />
        ) : (
          <View style={styles.spacer} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('household.chores.edit', { title: chore.title })}
          accessibilityHint={details}
          {...swipeAccessibility([canToggle ? toggle : undefined, remove])}
          onPress={onEdit}
          testID={`chore-edit-${chore.id}`}
          style={styles.text}
        >
          <Text style={done ? styles.done : null} color={done ? 'textMuted' : 'text'}>
            {chore.title}
          </Text>
          <View style={styles.meta}>
            {assignee?.color ? <View style={[styles.dot, { backgroundColor: assignee.color }]} /> : null}
            <Text variant="caption" color={context === 'overdue' ? 'accent' : 'textMuted'}>
              {details}
            </Text>
          </View>
        </Pressable>
      </View>
    </SwipeableRow>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchTarget + spacing.md,
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  spacer: { width: minTouchTarget },
  text: { flex: 1, paddingVertical: spacing.sm, gap: spacing.xxs },
  done: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
});
