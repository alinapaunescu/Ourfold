// Home tab → Chores: overdue, today, coming up, any time. Completing and deleting offer undo.
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useToday } from '@/core/modules';
import { Button, Card, EmptyState, Text, spacing } from '@/ui';

import type { DueChore } from '../logic/occurrences';
import { useChoresForDate, useChoreWrites, type Chore } from '../repo';
import { ChoreRow, type ChoreRowContext } from './ChoreRow';
import { useMemberDirectory } from './members';

export interface ChoresPanelProps {
  showUndo: (message: string, undo: () => Promise<void>) => void;
}

export function ChoresPanel({ showUndo }: ChoresPanelProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useToday();
  const plan = useChoresForDate(today);
  const writes = useChoreWrites();
  const { byId } = useMemberDirectory();

  const toggle = async ({ chore, date, done }: DueChore<Chore>) => {
    await writes.setChoreCompleted(chore.id, date, !done);
    showUndo(
      t(done ? 'chores.chores.notDoneToast' : 'chores.chores.doneToast', { title: chore.title }),
      () => writes.setChoreCompleted(chore.id, date, done),
    );
  };
  const remove = async (chore: Chore) => {
    await writes.deleteChore(chore.id);
    showUndo(t('chores.chores.deletedToast', { title: chore.title }), () => writes.restoreChore(chore.id));
  };

  const addButton = (
    <Button
      label={t('chores.chores.add')}
      onPress={() => router.push('/chore/new' as Href)}
      testID="chore-add"
    />
  );

  const total = plan.overdue.length + plan.today.length + plan.upcoming.length + plan.anytime.length;
  if (!plan.isLoading && total === 0) {
    return (
      <>
        <EmptyState title={t('chores.chores.emptyTitle')} message={t('chores.chores.emptyBody')} />
        {addButton}
      </>
    );
  }

  const section = (context: ChoreRowContext, titleKey: string, entries: DueChore<Chore>[]) =>
    entries.length === 0 ? null : (
      <Card testID={`chores-${context}`}>
        <Text variant="heading">{t(titleKey)}</Text>
        <View style={styles.rows}>
          {entries.map((entry) => (
            <ChoreRow
              key={`${entry.chore.id}:${entry.date}`}
              entry={entry}
              context={context}
              assignee={entry.chore.assigneeUserId ? (byId.get(entry.chore.assigneeUserId) ?? null) : null}
              onToggle={() => void toggle(entry)}
              onEdit={() => router.push(`/chore/${entry.chore.id}` as Href)}
              onDelete={() => void remove(entry.chore)}
            />
          ))}
        </View>
      </Card>
    );

  return (
    <>
      {addButton}
      {section('overdue', 'chores.chores.overdue', plan.overdue)}
      {plan.today.length > 0 ? (
        section('today', 'chores.chores.today', plan.today)
      ) : (
        <Text color="textMuted">{t('chores.chores.nothingToday')}</Text>
      )}
      {section('anytime', 'chores.chores.anytime', plan.anytime)}
      {section('upcoming', 'chores.chores.upcoming', plan.upcoming)}
    </>
  );
}

const styles = StyleSheet.create({ rows: { gap: spacing.xxs } });
