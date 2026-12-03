// Today contributions (Phase 7 task 5):
//   * "Running now": every running timer of the family, on both phones, ranked above everything while one runs.
//   * the baby card: the quick log and the summary for the selected baby.
import { useRouter, type Href } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type ModuleContext } from '@/core/modules';
import { Button, Card, Text } from '@/ui';

import { ChildSwitcher } from './ChildSwitcher';
import { QuickButtons } from './QuickButtons';
import { RunningTimers } from './RunningTimers';
import { SummaryLines } from './SummaryLines';
import { useBabyData } from './useBabyData';
import { eligibleChildren, useInfantChildren } from './useInfantChildren';
import { MINUTE_MS, SECOND_MS, useNow } from './useNow';
import { useUndoBar } from './UndoBar';
import { useRunningTimers } from '../repo';

/** Above every other card while a timer runs (a running feed matters most at 3 a.m.). */
export const RUNNING_PRIORITY = 100;
export const BABY_PRIORITY = 60;

export function useRunningPriority(ctx: ModuleContext): number | null {
  const { rows, isLoading } = useRunningTimers(ctx.familyId);
  return !isLoading && rows.length > 0 ? RUNNING_PRIORITY : null;
}

export function babyPriority(ctx: ModuleContext): number | null {
  return eligibleChildren(ctx.children).length > 0 ? BABY_PRIORITY : null;
}

export function RunningTimersCard() {
  const { t } = useTranslation();
  const { familyId } = useModuleContext();
  const { rows } = useRunningTimers(familyId);
  const now = useNow(SECOND_MS);
  const undo = useUndoBar();
  return (
    <Card testID="infant-running-card">
      <Text variant="heading">{t('infant.timers.title')}</Text>
      <RunningTimers timers={rows} now={now} feedback={undo.show} />
      {undo.element}
    </Card>
  );
}

export function BabyCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const { events, running } = useBabyData(selected?.id ?? null);
  // Like the Track panel: every second while a timer runs, so a feed the partner just started counts at once
  // ("Feeding now", the next side) instead of up to a minute later.
  const now = useNow(running.length > 0 ? SECOND_MS : MINUTE_MS);
  const undo = useUndoBar();
  if (selected === null) return null;
  return (
    <Card testID="infant-baby-card">
      <Text variant="heading">{selected.name}</Text>
      <ChildSwitcher />
      <QuickButtons
        events={events}
        running={running}
        now={now}
        feedback={undo.show}
        showMore={false}
      />
      {undo.element}
      <SummaryLines events={events} now={now} timeZone={timeZone} />
      <Button
        label={t('infant.summary.open')}
        variant="ghost"
        onPress={() => router.push('/infant' as Href)}
        testID="infant-open"
      />
    </Card>
  );
}
