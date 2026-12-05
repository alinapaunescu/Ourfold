// Today (D5, ourfold-today.html): the cards of the modules that are on, ranked for the person looking in five tiers,
// following the time of day.
// - Header: a greeting with your name, the date, a one-line plan in the morning, and the terracotta "+".
// - Day: the first 6 cards, then "Show N more". With nothing live and nothing that needs you, one quiet card says so.
// - Night (22:00–06:00): a dark Today with only the night cards (a running timer, the baby's quick log), or "Nothing
//   needs you tonight" and the first thing tomorrow.
// - States: first sync, offline, and a line when a module is switched off while Today is open (its cards fade out).
// Widgets that rank themselves with a hook (`usePriority`) each run it in an invisible collector component (hooks
// can't be called in a loop whose length changes when modules are toggled), which reports the rank up.
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSyncStatus } from '@/core/db';
import { useActiveFamily, useMembers } from '@/core/family/repo';
import { useTranslation } from '@/core/i18n';
import { formatDayHeading, type DayPart } from '@/core/time';
import { Button, EmptyState, FadeView, QuietCard, ScreenHeader, Text, spacing } from '@/ui';

import { useModules } from '../context';
import { useTurnedOffLine } from '../shell/pinnedTab';
import { QuickLogButton } from '../shell/QuickLogSheet';
import { rankTodayWidgets, todayView, type RankedWidget, type TodayView } from '../surfaces';
import type { ModuleContext, ModuleId, TodayRank } from '../types';
import { useDayPart, useToday } from '../useNow';

function WidgetSlot({
  item,
  leaving,
  onFaded,
}: {
  item: RankedWidget;
  leaving: boolean;
  onFaded: (key: string) => void;
}) {
  const { Component } = item.widget;
  const faded = useCallback(() => onFaded(item.key), [onFaded, item.key]);
  return (
    <FadeView leaving={leaving} onFaded={faded} testID={`today-widget-${item.key}`}>
      <Component />
    </FadeView>
  );
}

/**
 * The cards on screen, plus those of a module that was just switched off, kept where they were while they fade out
 * (D5). Cards that only moved down or out of the first six go at once: only a module going off fades.
 */
function useShownCards(cards: RankedWidget[], enabled: ReadonlySet<ModuleId>) {
  const [previous, setPrevious] = useState(cards);
  const [leaving, setLeaving] = useState<{ item: RankedWidget; index: number }[]>([]);
  if (previous !== cards) {
    const now = new Set(cards.map((item) => item.key));
    const gone = previous.flatMap((item, index) =>
      !now.has(item.key) && !enabled.has(item.moduleId) ? [{ item, index }] : [],
    );
    setPrevious(cards);
    setLeaving((current) => [...current.filter(({ item }) => !now.has(item.key)), ...gone]);
  }
  const onFaded = useCallback(
    (key: string) => setLeaving((current) => current.filter(({ item }) => item.key !== key)),
    [],
  );
  const shown = cards.map((item) => ({ item, leaving: false }));
  for (const { item, index } of leaving)
    shown.splice(Math.min(index, shown.length), 0, { item, leaving: true });
  return { shown, onFaded };
}

interface CollectorProps {
  widgetKey: string;
  usePriority: (ctx: ModuleContext) => TodayRank | null;
  ctx: ModuleContext;
  report: (key: string, rank: TodayRank | null) => void;
}

function PriorityCollector({ widgetKey, usePriority, ctx, report }: CollectorProps) {
  const rank = usePriority(ctx);
  const tier = rank?.tier ?? null;
  const soonest = rank?.soonest ?? null;
  useEffect(() => {
    report(widgetKey, tier === null ? null : { tier, ...(soonest ? { soonest } : {}) });
  }, [widgetKey, tier, soonest, report]);
  return null;
}

const sameRank = (a: TodayRank | null | undefined, b: TodayRank | null) =>
  a === b ||
  (a !== null && a !== undefined && b !== null && a.tier === b.tier && a.soonest === b.soonest);

/** This person's display name, for the greeting. */
function useMyName(ctx: ModuleContext): string | null {
  const { family } = useActiveFamily(ctx.userId);
  const { rows } = useMembers(family?.id ?? ctx.familyId);
  return rows.find((m) => m.user_id === ctx.userId)?.display_name ?? null;
}

function TodayHeader({ part, view, ctx }: { part: DayPart; view: TodayView; ctx: ModuleContext }) {
  const { t } = useTranslation();
  const name = useMyName(ctx);
  const today = useToday(ctx.timeZone);
  const title =
    part === 'night'
      ? t('today.night.title')
      : name
        ? t(`today.greeting.${part}`, { name })
        : t(`today.greeting.${part}Plain`);
  const plan =
    part === 'morning' && view.total > 0
      ? view.forYou > 0
        ? t('today.plan.forYou', { count: view.total, mine: view.forYou })
        : t('today.plan.noneForYou', { count: view.total })
      : null;
  return (
    <View>
      <ScreenHeader
        title={title}
        subtitle={formatDayHeading(today)}
        right={<QuickLogButton />}
        testID="today-header"
      />
      {plan ? (
        <Text color="textMuted" style={styles.plan} testID="today-plan">
          {plan}
        </Text>
      ) : null}
    </View>
  );
}

/** First sync after joining, and offline. Nothing while everything is in step. */
function SyncLine() {
  const { t } = useTranslation();
  const { indicator, hasSynced } = useSyncStatus();
  const line =
    hasSynced !== true && indicator !== 'offline'
      ? t('today.firstSync')
      : indicator === 'offline'
        ? t('today.offline')
        : null;
  if (line === null) return null;
  return (
    <Text variant="caption" color="textMuted" style={styles.plan} testID="today-sync-line">
      {line}
    </Text>
  );
}

/** "Sam turned off Fair Share.": a module switched off while Today is open (by the partner). Cleared on leaving. */
function useTurnedOffNotice(): string | null {
  const focused = useIsFocused();
  const { enabled, isLoading } = useModules();
  const lineFor = useTurnedOffLine();
  const [notice, setNotice] = useState<string | null>(null);
  // What Today last saw, compared during render (React's "storing information from previous renders").
  const [seen, setSeen] = useState<{ enabled: ReadonlySet<ModuleId>; focused: boolean } | null>(
    null,
  );

  if (!isLoading && (seen === null || seen.enabled !== enabled || seen.focused !== focused)) {
    setSeen({ enabled, focused });
    if (!focused) {
      if (notice !== null) setNotice(null);
    } else if (seen?.focused) {
      const gone = [...seen.enabled].find((id) => !enabled.has(id));
      if (gone !== undefined) setNotice(lineFor(gone));
    }
  }

  return notice;
}

export function TodayFeed() {
  const { t } = useTranslation();
  const { enabledManifests, enabled, ctx } = useModules();
  const part = useDayPart(ctx.timeZone);
  const notice = useTurnedOffNotice();
  const [expanded, setExpanded] = useState(false);
  const [reported, setReported] = useState<ReadonlyMap<string, TodayRank | null>>(new Map());

  const hookWidgets = useMemo(
    () =>
      enabledManifests.flatMap((manifest) =>
        (manifest.todayWidgets ?? []).flatMap((widget) =>
          widget.usePriority
            ? [{ key: `${manifest.id}:${widget.id}`, usePriority: widget.usePriority }]
            : [],
        ),
      ),
    [enabledManifests],
  );
  const anyWidgets = enabledManifests.some((manifest) => (manifest.todayWidgets ?? []).length > 0);

  const report = useCallback((key: string, rank: TodayRank | null) => {
    setReported((current) => {
      if (current.has(key) && sameRank(current.get(key), rank)) return current;
      const next = new Map(current);
      next.set(key, rank);
      return next;
    });
  }, []);

  const view = useMemo(
    () => todayView(rankTodayWidgets(enabledManifests, ctx, undefined, reported), part),
    [enabledManifests, ctx, reported, part],
  );

  const cards = useMemo(
    () => (expanded ? [...view.visible, ...view.more] : view.visible),
    [expanded, view.visible, view.more],
  );
  const { shown, onFaded } = useShownCards(cards, enabled);

  const collectors = hookWidgets.map(({ key, usePriority }) => (
    <PriorityCollector
      key={key}
      widgetKey={key}
      usePriority={usePriority}
      ctx={ctx}
      report={report}
    />
  ));

  const quiet =
    view.mode === 'calm' ? (
      <QuietCard title={t('today.quiet.nightTitle')} testID="today-quiet" />
    ) : view.quiet ? (
      <QuietCard title={t('today.quiet.title')} testID="today-quiet">
        {t('today.quiet.body')}
      </QuietCard>
    ) : null;

  return (
    <>
      {collectors}
      <TodayHeader part={part} view={view} ctx={ctx} />
      <SyncLine />
      {notice ? (
        <QuietCard testID="today-notice">
          <Text>{notice}</Text>
        </QuietCard>
      ) : null}
      {anyWidgets ? (
        quiet
      ) : (
        <EmptyState title={t('today.emptyTitle')} message={t('today.emptyBody')} />
      )}
      {shown.map(({ item, leaving }) => (
        <WidgetSlot key={item.key} item={item} leaving={leaving} onFaded={onFaded} />
      ))}
      {view.more.length > 0 ? (
        <Button
          variant="ghost"
          label={expanded ? t('today.showLess') : t('today.showMore', { count: view.more.length })}
          onPress={() => setExpanded((value) => !value)}
          testID="today-show-more"
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  plan: { marginTop: -spacing.sm },
});
