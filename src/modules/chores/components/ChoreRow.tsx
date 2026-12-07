// One chore occurrence on the Chores screen (D11, ourfold-home.html `.row`): the tick on the left, the title and one
// line (when, how it repeats, effort as 1–3 dots), who on the right. Tap the text to edit; swipe right to tick (or
// reopen), left to delete; the screen offers Undo. A missed repeating chore can be skipped ("Skip this time"), from
// its row while overdue, from the editor while due today, and from a screen reader's actions either way (G8).
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { formatCalendarDateLong, formatWallTime } from '@/core/time';
import {
  Avatar,
  Checkbox,
  Icon,
  SwipeableRow,
  Text,
  minTouchTarget,
  radii,
  sizes,
  spacing,
  swipeAccessibility,
  useTheme,
} from '@/ui';

import type { GroupKey } from '../logic/groups';
import type { DueChore } from '../logic/occurrences';
import { rruleToRepeat } from '../logic/repeat';
import type { Chore } from '../repo';
import type { MemberInfo } from './members';

export interface ChoreRowProps {
  entry: DueChore<Chore>;
  group: GroupKey;
  assignee: MemberInfo | null;
  /** Done rows: "Done at 2:02 PM", "Alex did this at 2:02 PM", "Skipped by Alex". */
  closedLine?: string | null;
  /** True for a skipped occurrence: its box reopens it. */
  skipped?: boolean;
  /** Offers "Skip this time" (a repeating chore's open occurrence). */
  canSkip?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSkip?: () => void;
}

/** Effort 1–3 as three small dots, the first `effort` filled (D11 `.eff`). Decorative: the row says it in words. */
export function EffortDots({ effort }: { effort: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.dots} accessible={false} importantForAccessibility="no-hide-descendants">
      {[1, 2, 3].map((n) => (
        <View
          key={n}
          style={[
            styles.dot,
            n <= effort
              ? { backgroundColor: colors.textMuted }
              : { borderColor: colors.textMuted, borderWidth: StyleSheet.hairlineWidth * 2 },
          ]}
        />
      ))}
    </View>
  );
}

export function ChoreRow({
  entry,
  group,
  assignee,
  closedLine = null,
  skipped = false,
  canSkip = false,
  onToggle,
  onEdit,
  onDelete,
  onSkip,
}: ChoreRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { chore, done, date } = entry;

  const repeat = rruleToRepeat(chore.rrule);
  const repeatText = repeat.kind === 'none' ? null : t(`chores.chores.repeat.${repeat.kind}`);
  const by = chore.dueTime ? t('chores.chores.byTime', { time: formatWallTime(chore.dueTime) }) : null;
  const when = (() => {
    if (done) return closedLine;
    switch (group) {
      case 'overdue':
        return t('chores.chores.overdueSince', { date: formatCalendarDateLong(date) });
      case 'today':
        return by;
      case 'week':
      case 'later': {
        const day = formatCalendarDateLong(date);
        return by ? `${day} · ${by}` : day;
      }
      case 'anytime':
        return t('chores.chores.anytimeLine');
      default:
        return null;
    }
  })();
  const who = assignee?.name || t('chores.chores.anyone');
  const effort = t('chores.chores.effort', { level: t(`chores.editor.effortLevels.${chore.effort}`) });
  const spoken = [who, when, repeatText, effort].filter(Boolean).join(', ');

  const toggle = {
    label: done ? t('chores.chores.swipeNotDone') : t('chores.chores.swipeDone'),
    onAction: onToggle,
    colorToken: 'primary' as const,
  };
  const skip = canSkip && onSkip ? { label: t('chores.chores.skip'), onAction: onSkip, colorToken: 'primary' as const } : undefined;
  const remove = { label: t('common.delete'), onAction: onDelete, colorToken: 'danger' as const };
  const boxLabel = skipped
    ? t('chores.chores.markNotSkipped', { title: chore.title })
    : done
      ? t('chores.chores.markNotDone', { title: chore.title })
      : t('chores.chores.markDone', { title: chore.title });

  return (
    <SwipeableRow startAction={toggle} endAction={remove} testID={`chore-${chore.id}`}>
      <View style={[styles.row, { backgroundColor: colors.surface }]}>
        <Checkbox
          checked={done}
          accessibilityLabel={boxLabel}
          onPress={onToggle}
          testID={`chore-toggle-${chore.id}`}
        />
        <View style={styles.main}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chores.chores.edit', { title: chore.title })}
            accessibilityHint={spoken}
            {...swipeAccessibility([toggle, skip, remove])}
            onPress={onEdit}
            testID={`chore-edit-${chore.id}`}
            style={({ pressed }) => [styles.text, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={done && !skipped ? styles.done : null} color={done ? 'textMuted' : 'text'}>
              {chore.title}
            </Text>
            <View style={styles.meta}>
              {when ? (
                <Text variant="caption" color={group === 'overdue' ? 'accent' : 'textMuted'}>
                  {when}
                </Text>
              ) : null}
              {repeatText ? (
                <View style={styles.repeat}>
                  <Icon name="repeat" colorToken="textMuted" size={sizes.rowLeadIcon - spacing.xs} />
                  <Text variant="caption" color="textMuted">
                    {repeatText}
                  </Text>
                </View>
              ) : null}
              <EffortDots effort={chore.effort} />
            </View>
          </Pressable>
          {group === 'overdue' && skip ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chores.chores.skipLabel', { title: chore.title })}
              onPress={skip.onAction}
              hitSlop={spacing.xs}
              style={styles.skip}
              testID={`chore-skip-${chore.id}`}
            >
              <Text variant="label" color="primary">
                {t('chores.chores.skip')}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {assignee ? (
          <Avatar name={assignee.name} color={assignee.color} testID={`chore-who-${chore.id}`} />
        ) : (
          <View style={[styles.anyone, { backgroundColor: colors.surfaceMuted }]}>
            <Text variant="caption" color="textMuted">
              {t('chores.chores.anyone')}
            </Text>
          </View>
        )}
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
  main: { flex: 1 },
  text: { paddingVertical: spacing.sm, gap: spacing.xxs },
  done: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xxs },
  repeat: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  dot: { width: sizes.effortDot, height: sizes.effortDot, borderRadius: radii.pill },
  skip: { alignSelf: 'flex-start', minHeight: minTouchTarget, justifyContent: 'center' },
  anyone: { borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
});
