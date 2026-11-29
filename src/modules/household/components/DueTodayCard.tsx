// Today contribution "Chores due today": overdue and today's chores, each with its checkbox (tapping again
// undoes it), and a link to the Home tab. Ranked by how many chores are overdue (logic/occurrences).
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type ModuleContext } from '@/core/modules';
import { Button, Card, Text, spacing } from '@/ui';

import { dueTodayPriority, summarize } from '../logic/occurrences';
import { useChoresForDate, useHouseholdWrites } from '../repo';
import { Checkbox } from './Checkbox';

const SHOWN = 4;

/** The widget's `usePriority` (a hook: it reads the module's own data). */
export function useDueTodayPriority(ctx: ModuleContext): number | null {
  const plan = useChoresForDate(ctx.clock.today(ctx.timeZone));
  return plan.isLoading ? null : dueTodayPriority(summarize(plan));
}

export function DueTodayCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { clock, timeZone } = useModuleContext();
  const plan = useChoresForDate(clock.today(timeZone));
  const writes = useHouseholdWrites();
  const summary = summarize(plan);
  const entries = [...plan.overdue, ...plan.today].slice(0, SHOWN);

  const status = [
    summary.overdue > 0 ? t('household.today.overdue', { count: summary.overdue }) : null,
    summary.open > 0 ? t('household.today.open', { count: summary.open }) : null,
  ].filter(Boolean);

  return (
    <Card testID="household-due-today">
      <Text variant="heading">{t('household.today.title')}</Text>
      <Text color={summary.overdue > 0 ? 'accent' : 'textMuted'}>
        {status.length > 0 ? status.join(' · ') : t('household.today.allDone')}
      </Text>
      <View style={styles.rows}>
        {entries.map(({ chore, date, done }) => (
          <View key={`${chore.id}:${date}`} style={styles.row}>
            <Checkbox
              checked={done}
              accessibilityLabel={
                done
                  ? t('household.chores.markNotDone', { title: chore.title })
                  : t('household.chores.markDone', { title: chore.title })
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
        label={t('household.today.openHome')}
        variant="ghost"
        onPress={() => router.push('/home' as Href)}
        testID="household-open-home"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flex: 1 },
});
