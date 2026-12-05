// Today contribution "Chores due today": overdue and today's chores, each with its checkbox (tapping again
// undoes it), and a link to the Chores screen. Ranked by how many chores are overdue (logic/occurrences).
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useOpenModule, useToday, type ModuleContext } from '@/core/modules';
import { Button, Card, Checkbox, Text, spacing } from '@/ui';

import { dueTodayPriority, summarize } from '../logic/occurrences';
import { useChoresForDate, useChoreWrites } from '../repo';

const SHOWN = 4;

/** The widget's `usePriority` (a hook: it reads the module's own data). */
export function useDueTodayPriority(ctx: ModuleContext): number | null {
  const plan = useChoresForDate(useToday(ctx.timeZone));
  return plan.isLoading ? null : dueTodayPriority(summarize(plan));
}

export function DueTodayCard() {
  const { t } = useTranslation();
  const openModule = useOpenModule();
  const plan = useChoresForDate(useToday());
  const writes = useChoreWrites();
  const summary = summarize(plan);
  const entries = [...plan.overdue, ...plan.today].slice(0, SHOWN);

  const status = [
    summary.overdue > 0 ? t('chores.today.overdue', { count: summary.overdue }) : null,
    summary.open > 0 ? t('chores.today.open', { count: summary.open }) : null,
  ].filter(Boolean);

  return (
    <Card testID="chores-due-today">
      <Text variant="heading">{t('chores.today.title')}</Text>
      <Text color={summary.overdue > 0 ? 'accent' : 'textMuted'}>
        {status.length > 0 ? status.join(' · ') : t('chores.today.allDone')}
      </Text>
      <View style={styles.rows}>
        {entries.map(({ chore, date, done }) => (
          <View key={`${chore.id}:${date}`} style={styles.row}>
            <Checkbox
              checked={done}
              accessibilityLabel={
                done
                  ? t('chores.chores.markNotDone', { title: chore.title })
                  : t('chores.chores.markDone', { title: chore.title })
              }
              onPress={() => void writes.setChoreCompleted(chore.id, date, !done)}
              testID={`today-chore-${chore.id}`}
            />
            <Text style={styles.title} color={done ? 'textMuted' : 'text'}>
              {chore.title}
            </Text>
          </View>
        ))}
      </View>
      <Button
        label={t('chores.today.openHome')}
        variant="ghost"
        onPress={() => openModule('chores')}
        testID="chores-open"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flex: 1 },
});
