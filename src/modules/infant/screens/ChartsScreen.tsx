// Charts (/infant/charts, Phase 7 task 7): feeds per day and sleep per day for the last 14 local days of the
// selected baby, in the viewer's zone. Kept simple: two bar charts, the numbers read out for screen readers.
import { useMemo } from 'react';

import { useModuleContext } from '@/core/modules';
import { addDays, datePartsOf, formatCalendarDate } from '@/core/time';
import { BarChart, Card, Screen, Text } from '@/ui';

import { ChildSwitcher } from '../components/ChildSwitcher';
import { useRecentSince } from '../components/useBabyData';
import { useCareText } from '../components/useCareText';
import { useInfantChildren } from '../components/useInfantChildren';
import { MINUTE_MS, useNow } from '../components/useNow';
import { dailyTotals } from '../logic/summaries';
import { useCareEvents } from '../repo';

export const CHART_DAYS = 14;
const LABEL_EVERY = 2;

export default function ChartsScreen() {
  const text = useCareText();
  const { t } = text;
  const { clock, timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const now = useNow(MINUTE_MS);
  // One more day back, so a sleep that started the evening before the first day still counts.
  const since = useRecentSince(CHART_DAYS);
  const { rows } = useCareEvents(selected ? [selected.id] : [], since);

  const today = clock.today(timeZone);
  const totals = useMemo(
    () => dailyTotals(rows, addDays(today, -(CHART_DAYS - 1)), today, timeZone, now),
    [rows, today, timeZone, now],
  );
  const label = (date: (typeof totals)[number]['date']) => String(datePartsOf(date).day);
  const spoken = (values: { date: (typeof totals)[number]['date']; value: string }[]) =>
    values
      .map((v) => t('infant.charts.dayLabel', { date: formatCalendarDate(v.date), value: v.value }))
      .join(', ');

  const feeds = totals.map((day) => ({ label: label(day.date), value: day.feeds }));
  const sleepHours = totals.map((day) => ({
    label: label(day.date),
    value: Math.round(day.sleepMinutes / 6) / 10,
  }));
  const empty = totals.every((day) => day.feeds === 0 && day.sleepMinutes === 0);

  return (
    <Screen edges={['bottom']} testID="infant-charts">
      <ChildSwitcher showLogForAll={false} />
      <Text variant="heading">{t('infant.charts.title')}</Text>
      {empty ? <Text color="textMuted">{t('infant.charts.empty')}</Text> : null}
      <Card>
        <Text variant="label">{t('infant.charts.feeds')}</Text>
        <BarChart
          data={feeds}
          labelEvery={LABEL_EVERY}
          accessibilityLabel={`${t('infant.charts.feeds')}: ${spoken(totals.map((day) => ({ date: day.date, value: String(day.feeds) })))}`}
          testID="chart-feeds"
        />
      </Card>
      <Card>
        <Text variant="label">{t('infant.charts.sleep')}</Text>
        <BarChart
          data={sleepHours}
          labelEvery={LABEL_EVERY}
          accessibilityLabel={`${t('infant.charts.sleep')}: ${spoken(
            totals.map((day) => ({ date: day.date, value: text.duration(day.sleepMinutes) })),
          )}`}
          testID="chart-sleep"
        />
      </Card>
    </Screen>
  );
}
