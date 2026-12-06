// Today contributions (D5): "For you today" (your own chores) and "For anyone" (chores no one has taken). Each card
// says why it is there in one line, ticks chores right on the card with Undo, and opens Chores. Your partner's own
// chores stay off your Today. Ranked by logic/occurrences' dueTodayRank: your overdue chore needs you (tier 2),
// anyone's is good to know (tier 4).
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  useDayPart,
  useModuleContext,
  useOpenModule,
  useToday,
  type ModuleContext,
  type TodayRank,
} from '@/core/modules';
import { Button, Card, Checkbox, Text, spacing, useInlineUndo } from '@/ui';

import { dueTodayRank, planFor, summarize, type ChoreAudience } from '../logic/occurrences';
import { useChoresForDate, useChoreWrites } from '../repo';
import { useAskedChoreIds } from './AskCards';
import { useTodayHold } from './todayHold';

const SHOWN = 4;

function useAudiencePlan(
  audience: ChoreAudience,
  ctx: Pick<ModuleContext, 'userId' | 'familyId' | 'timeZone'>,
) {
  const plan = useChoresForDate(useToday(ctx.timeZone));
  // D7: a task someone just gave you is on the "asked" card until its first tick, not here as well.
  const asked = useAskedChoreIds(ctx);
  return { plan: planFor(plan, audience, ctx.userId, asked), isLoading: plan.isLoading };
}

function useRank(audience: ChoreAudience, ctx: ModuleContext): TodayRank | null {
  const { plan, isLoading } = useAudiencePlan(audience, ctx);
  const part = useDayPart(ctx.timeZone);
  const held = useTodayHold((state) => state.held[audience]);
  if (held) return held;
  return isLoading ? null : dueTodayRank(summarize(plan), audience, part);
}

/** The widgets' `usePriority` (hooks: they read the module's own data and who is looking). */
export function useMyChoresRank(ctx: ModuleContext): TodayRank | null {
  return useRank('mine', ctx);
}

export function useAnyoneChoresRank(ctx: ModuleContext): TodayRank | null {
  return useRank('anyone', ctx);
}

function ChoresTodayCard({ audience }: { audience: ChoreAudience }) {
  const { t } = useTranslation();
  const ctx = useModuleContext();
  const openModule = useOpenModule();
  const { plan } = useAudiencePlan(audience, ctx);
  const writes = useChoreWrites();
  const undo = useInlineUndo(t('chores.undo'), `chores-undo-${audience}`);
  const part = useDayPart(ctx.timeZone);
  const { hold } = useTodayHold.getState();
  const summary = summarize(plan);

  useEffect(() => {
    if (!undo.showing) useTodayHold.getState().release(audience);
  }, [undo.showing, audience]);
  useEffect(() => () => useTodayHold.getState().release(audience), [audience]);
  const entries = [...plan.overdue, ...plan.today].slice(0, SHOWN);

  const status = [
    summary.overdue > 0 ? t('chores.today.overdue', { count: summary.overdue }) : null,
    summary.open > 0 ? t('chores.today.open', { count: summary.open }) : null,
  ].filter(Boolean);
  const why =
    status.length === 0
      ? t('chores.today.allDone')
      : audience === 'anyone'
        ? `${status.join(' · ')} · ${t('chores.today.anyoneWhy')}`
        : status.join(' · ');

  const tick = (
    choreId: string,
    title: string,
    date: (typeof entries)[number]['date'],
    done: boolean,
  ) => {
    if (!done) hold(audience, dueTodayRank(summary, audience, part));
    void writes.setChoreCompleted(choreId, date, !done);
    if (!done) {
      undo.show(t('chores.chores.doneToast', { title }), () =>
        writes.setChoreCompleted(choreId, date, false),
      );
    }
  };

  return (
    <Card testID={`chores-today-${audience}`}>
      <Text variant="heading">
        {audience === 'mine' ? t('chores.today.titleMine') : t('chores.today.titleAnyone')}
      </Text>
      <Text color={summary.overdue > 0 ? 'accent' : 'textMuted'}>{why}</Text>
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
              onPress={() => tick(chore.id, chore.title, date, done)}
              testID={`today-chore-${chore.id}`}
            />
            <Text style={styles.title} color={done ? 'textMuted' : 'text'}>
              {chore.title}
            </Text>
          </View>
        ))}
      </View>
      {undo.element}
      <Button
        label={t('chores.today.openHome')}
        variant="ghost"
        onPress={() => openModule('chores')}
        testID={`chores-open-${audience}`}
      />
    </Card>
  );
}

export function MyChoresCard() {
  return <ChoresTodayCard audience="mine" />;
}

export function AnyoneChoresCard() {
  return <ChoresTodayCard audience="anyone" />;
}

const styles = StyleSheet.create({
  rows: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flex: 1 },
});
