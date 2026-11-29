// Today (§5): widgets from enabled modules, ranked, the first 6 shown with "Show more" for the rest.
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, EmptyState } from '@/ui';

import { useModules } from '../context';
import { rankTodayWidgets, type RankedWidget } from '../surfaces';

function WidgetSlot({ item }: { item: RankedWidget }) {
  const { Component } = item.widget;
  return (
    <View testID={`today-widget-${item.key}`}>
      <Component />
    </View>
  );
}

export function TodayFeed() {
  const { t } = useTranslation();
  const { enabledManifests, ctx } = useModules();
  const [expanded, setExpanded] = useState(false);
  const plan = useMemo(() => rankTodayWidgets(enabledManifests, ctx), [enabledManifests, ctx]);

  if (plan.visible.length === 0) {
    return <EmptyState title={t('today.emptyTitle')} message={t('today.emptyBody')} />;
  }

  return (
    <>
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
