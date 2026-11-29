// Today (§5): widgets from enabled modules, ranked, the first 6 shown with "Show more" for the rest.
// Widgets that rank themselves with a hook (`usePriority`) each run it in an invisible collector component (hooks
// can't be called in a loop whose length changes when modules are toggled), which reports the value up.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, EmptyState } from '@/ui';

import { useModules } from '../context';
import { rankTodayWidgets, type RankedWidget } from '../surfaces';
import type { ModuleContext } from '../types';

function WidgetSlot({ item }: { item: RankedWidget }) {
  const { Component } = item.widget;
  return (
    <View testID={`today-widget-${item.key}`}>
      <Component />
    </View>
  );
}

interface CollectorProps {
  widgetKey: string;
  usePriority: (ctx: ModuleContext) => number | null;
  ctx: ModuleContext;
  report: (key: string, priority: number | null) => void;
}

function PriorityCollector({ widgetKey, usePriority, ctx, report }: CollectorProps) {
  const priority = usePriority(ctx);
  useEffect(() => {
    report(widgetKey, priority);
  }, [widgetKey, priority, report]);
  return null;
}

export function TodayFeed() {
  const { t } = useTranslation();
  const { enabledManifests, ctx } = useModules();
  const [expanded, setExpanded] = useState(false);
  const [reported, setReported] = useState<ReadonlyMap<string, number | null>>(new Map());

  const hookWidgets = useMemo(
    () =>
      enabledManifests.flatMap((manifest) =>
        (manifest.todayWidgets ?? []).flatMap((widget) =>
          widget.usePriority ? [{ key: `${manifest.id}:${widget.id}`, usePriority: widget.usePriority }] : [],
        ),
      ),
    [enabledManifests],
  );

  const report = useCallback((key: string, priority: number | null) => {
    setReported((current) => {
      if (current.has(key) && current.get(key) === priority) return current;
      const next = new Map(current);
      next.set(key, priority);
      return next;
    });
  }, []);

  const plan = useMemo(
    () => rankTodayWidgets(enabledManifests, ctx, undefined, reported),
    [enabledManifests, ctx, reported],
  );

  const collectors = hookWidgets.map(({ key, usePriority }) => (
    <PriorityCollector key={key} widgetKey={key} usePriority={usePriority} ctx={ctx} report={report} />
  ));

  if (plan.visible.length === 0) {
    return (
      <>
        {collectors}
        <EmptyState title={t('today.emptyTitle')} message={t('today.emptyBody')} />
      </>
    );
  }

  return (
    <>
      {collectors}
      {plan.visible.map((item) => (
        <WidgetSlot key={item.key} item={item} />
      ))}
      {expanded ? plan.more.map((item) => <WidgetSlot key={item.key} item={item} />) : null}
      {plan.more.length > 0 ? (
        <Button
          variant="ghost"
          label={expanded ? t('today.showLess') : t('today.showMore', { count: plan.more.length })}
          onPress={() => setExpanded((value) => !value)}
          testID="today-show-more"
        />
      ) : null}
    </>
  );
}
