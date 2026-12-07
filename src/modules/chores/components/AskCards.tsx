// Today cards for the D7 partner messages, kept as the in-app record now that D16 pushes them to the other phone
// (never local notifications, G10). "Sam asked you" for the doer: tasks someone else gave them that nobody has ticked yet, with
// a checkbox (tier 2, needs you). "Your asks" for the creator: "Alex finished Buy nappies" and "Buy nappies isn't
// done yet. It's Alex's." when they switched those on (tier 4, good to know). Logic in logic/asks.ts.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  MINUTE_MS,
  useModuleContext,
  useNow,
  useOpenModule,
  useToday,
  type ModuleContext,
  type TodayRank,
} from '@/core/modules';
import { addDays, formatWallTime, isoWeekday, type CalendarDate, type TimeZoneId } from '@/core/time';
import { Button, Card, Checkbox, Text, spacing, useInlineUndo } from '@/ui';

import { askedOfMe, askedRank, creatorLines } from '../logic/asks';
import { LOOKBACK_DAYS, type DueChore } from '../logic/occurrences';
import {
  useChores,
  useChoresForDate,
  useChoreWrites,
  useCompletionsSince,
  useEverCompletedChoreIds,
  type Chore,
} from '../repo';
import { useMemberDirectory } from './members';

function useAsked(ctx: Pick<ModuleContext, 'userId' | 'familyId' | 'timeZone'>) {
  const today = useToday(ctx.timeZone);
  const plan = useChoresForDate(today);
  const everDone = useEverCompletedChoreIds(ctx.familyId);
  const asked = useMemo(() => askedOfMe(plan, everDone, ctx.userId), [plan, everDone, ctx.userId]);
  return { asked, isLoading: plan.isLoading };
}

/** Chores on the "asked" card, so "For you today" doesn't list them twice. */
export function useAskedChoreIds(ctx: Pick<ModuleContext, 'userId' | 'familyId' | 'timeZone'>): ReadonlySet<string> {
  const { asked } = useAsked(ctx);
  return useMemo(() => new Set(asked.map((entry) => entry.chore.id)), [asked]);
}

export function useAskedRank(ctx: ModuleContext): TodayRank | null {
  const { asked, isLoading } = useAsked(ctx);
  return isLoading ? null : askedRank(asked, ctx.timeZone);
}

function useWhen(today: CalendarDate) {
  const { t } = useTranslation();
  return (entry: DueChore<Chore>, anytime: boolean): string => {
    const time = entry.chore.dueTime ? formatWallTime(entry.chore.dueTime) : null;
    if (anytime) return t('chores.asks.anyTime');
    const day =
      entry.date === today
        ? t('chores.asks.today')
        : entry.date === addDays(today, 1)
          ? t('chores.asks.tomorrow')
          : t(`chores.weekdays.${isoWeekday(entry.date)}`);
    return time ? t('chores.asks.dayBy', { day, time }) : day;
  };
}

export function AskedCard() {
  const { t } = useTranslation();
  const ctx = useModuleContext();
  const today = useToday(ctx.timeZone);
  const { asked } = useAsked(ctx);
  const plan = useChoresForDate(today);
  const { byId } = useMemberDirectory();
  const writes = useChoreWrites();
  const openModule = useOpenModule();
  const undo = useInlineUndo(t('chores.undo'), 'chores-undo-asked');
  const when = useWhen(today);
  const anytimeIds = new Set(plan.anytime.map((entry) => entry.chore.id));

  const askers = new Set(asked.map((entry) => entry.chore.assignedBy));
  const [only] = [...askers];
  const title =
    askers.size === 1 && only
      ? t('chores.asks.askedTitle', { name: byId.get(only)?.name ?? t('family.formerMember') })
      : t('chores.asks.askedTitleMany');

  return (
    <Card testID="chores-today-asked">
      <Text variant="heading">{title}</Text>
      <View style={styles.rows}>
        {asked.map((entry) => {
          const { chore, date } = entry;
          const asker = askers.size > 1 && chore.assignedBy ? byId.get(chore.assignedBy)?.name : null;
          const line = t('chores.asks.line', { title: chore.title, when: when(entry, anytimeIds.has(chore.id)) });
          return (
            <View key={chore.id} style={styles.row}>
              <Checkbox
                checked={false}
                accessibilityLabel={t('chores.chores.markDone', { title: chore.title })}
                onPress={() => {
                  void writes.setChoreCompleted(chore.id, date, true);
                  undo.show(t('chores.chores.doneToast', { title: chore.title }), () =>
                    writes.setChoreCompleted(chore.id, date, false),
                  );
                }}
                testID={`today-asked-${chore.id}`}
              />
              <Text style={styles.title}>{asker ? t('chores.asks.byLine', { name: asker, line }) : line}</Text>
            </View>
          );
        })}
      </View>
      {undo.element}
      <Button
        label={t('chores.today.openHome')}
        variant="ghost"
        onPress={() => openModule('chores')}
        testID="chores-open-asked"
      />
    </Card>
  );
}

function useCreatorLines(ctx: Pick<ModuleContext, 'userId' | 'familyId' | 'timeZone'>, tz: TimeZoneId) {
  const now = useNow(MINUTE_MS);
  const today = useToday(tz);
  const plan = useChoresForDate(today);
  // Every chore: one ticked today may have left the plan already (a done one-off).
  const { rows: chores } = useChores(ctx.familyId);
  const { rows: completions, isLoading } = useCompletionsSince(ctx.familyId, addDays(today, -LOOKBACK_DAYS));
  const lines = useMemo(
    () => creatorLines(chores, plan, completions, ctx.userId, now, tz),
    [chores, plan, completions, ctx.userId, now, tz],
  );
  return { lines, isLoading: isLoading || plan.isLoading };
}

export function useAsksRank(ctx: ModuleContext): TodayRank | null {
  const { lines, isLoading } = useCreatorLines(ctx, ctx.timeZone);
  return isLoading || lines.length === 0 ? null : { tier: 4 };
}

export function AsksCard() {
  const { t } = useTranslation();
  const ctx = useModuleContext();
  const { lines } = useCreatorLines(ctx, ctx.timeZone);
  const { byId } = useMemberDirectory();
  const name = (id: string) => byId.get(id)?.name ?? t('family.formerMember');
  return (
    <Card testID="chores-today-asks">
      <Text variant="heading">{t('chores.asks.asksTitle')}</Text>
      <View style={styles.rows}>
        {lines.map((line) => (
          <Text key={`${line.kind}:${line.chore.id}`} testID={`asks-${line.kind}-${line.chore.id}`}>
            {line.kind === 'finished'
              ? t('chores.asks.finished', { name: name(line.by), title: line.chore.title })
              : line.doer === null
                ? t('chores.asks.lateAnyone', { title: line.chore.title })
                : t('chores.asks.late', { title: line.chore.title, name: name(line.doer) })}
          </Text>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flex: 1 },
});
