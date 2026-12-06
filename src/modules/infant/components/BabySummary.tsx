// The Baby tab's summary card (D8, ourfold-baby.html): three figures first (time since the last feed and how it
// went, the next side, today's wet and dirty diapers), then the calm lines (awake or asleep, today's totals, the
// parent's own medicine intervals). Plain facts, no interpretation (R4).
import { StyleSheet, View } from 'react-native';

import { instantToMillis, localDateOf, type Instant, type TimeZoneId } from '@/core/time';
import { Card, Text, radii, spacing, useTheme } from '@/ui';

import { dayTotals, lastFeed, suggestedNextSide } from '../logic/summaries';
import { activeSide, type CareEvent } from '../logic/timers';
import { SummaryLines } from './SummaryLines';
import { useCareText } from './useCareText';

export interface BabySummaryProps {
  events: readonly CareEvent[];
  now: Instant;
  timeZone: TimeZoneId;
}

function Figure({ value, label, testID }: { value: string; label: string; testID: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.figure, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityLabel={`${value}, ${label}`}
      testID={testID}
    >
      <Text variant="heading">{value}</Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

export function BabySummary({ events, now, timeZone }: BabySummaryProps) {
  const text = useCareText();
  const { t } = text;
  const feed = lastFeed(events, now);
  const next = suggestedNextSide(events, now);
  const totals = dayTotals(events, localDateOf(now, timeZone), timeZone, now);

  let since = '–';
  let how = t('infant.figures.sinceFeed');
  if (feed !== null && feed.endedAt === null) {
    since = t('infant.figures.now');
    how = t('infant.figures.feeding');
  } else if (feed !== null) {
    since = text.duration((instantToMillis(now) - instantToMillis(feed.startedAt)) / 60_000);
    const side = feed.type === 'breastfeed' ? (activeSide(feed.data) ?? feed.data.side) : null;
    how = t('infant.figures.sinceFeedHow', {
      how: side === null ? t('infant.figures.bottle') : t(`infant.figures.sides.${side}`),
    });
  }

  return (
    <Card testID="infant-summary-card">
      <View style={styles.figures}>
        <Figure value={since} label={how} testID="infant-figure-feed" />
        <Figure value={next ? text.side(next) : '–'} label={t('infant.figures.nextSide')} testID="infant-figure-side" />
        <Figure
          value={t('infant.figures.diapersValue', { wet: totals.wetDiapers, dirty: totals.dirtyDiapers })}
          label={t('infant.figures.diapers')}
          testID="infant-figure-diapers"
        />
      </View>
      <SummaryLines events={events} now={now} timeZone={timeZone} brief />
    </Card>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  figure: {
    flexGrow: 1,
    flexBasis: '28%',
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: spacing.xxs,
  },
});
