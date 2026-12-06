// The at-a-glance summary for one baby (Phase 7 task 3): last feed, last side, awake/asleep, today's totals and the
// parent's own medication intervals. Plain facts, calm wording, no interpretation (R4).
import { StyleSheet, View } from 'react-native';

import { formatRelative, localDateOf, type Instant, type TimeZoneId } from '@/core/time';
import { Text, spacing } from '@/ui';

import { dayTotals, lastFeed, lastSide, medicationStatus, wakeState } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { useCareText } from './useCareText';

export interface SummaryLinesProps {
  events: readonly CareEvent[];
  now: Instant;
  timeZone: TimeZoneId;
  /** Leave out the last feed and side (the Baby tab shows them as figures above). */
  brief?: boolean;
}

export function SummaryLines({ events, now, timeZone, brief = false }: SummaryLinesProps) {
  const text = useCareText();
  const { t } = text;
  const ago = (value: Instant) => formatRelative(value, now, (key, options) => t(key, options));

  const feed = lastFeed(events, now);
  const side = lastSide(events, now);
  const wake = wakeState(events, now);
  const totals = dayTotals(events, localDateOf(now, timeZone), timeZone, now);
  const medications = medicationStatus(events, now);

  const lines: { key: string; text: string; muted?: boolean }[] = [];
  // `brief`: the Baby tab shows the last feed and the side as figures above.
  if (!brief) {
    if (feed === null) lines.push({ key: 'feed', text: t('infant.summary.noFeed') });
    else if (feed.endedAt === null)
      lines.push({ key: 'feed', text: t('infant.summary.lastFeedRunning') });
    else
      lines.push({ key: 'feed', text: t('infant.summary.lastFeed', { ago: ago(feed.startedAt) }) });
    if (side !== null)
      lines.push({ key: 'side', text: t('infant.summary.lastSide', { side: text.side(side) }) });
  }
  if (wake.kind === 'asleep') {
    lines.push({
      key: 'wake',
      text: t('infant.summary.asleep', { duration: text.duration(wake.minutes) }),
    });
  } else if (wake.kind === 'awake') {
    lines.push({
      key: 'wake',
      text: t('infant.summary.awake', { duration: text.duration(wake.minutes) }),
    });
  }
  lines.push({
    key: 'today',
    muted: true,
    text: t('infant.summary.today', {
      feeds: t('infant.calendar.feeds', { count: totals.feeds }),
      sleep: text.duration(totals.sleepMinutes),
      wet: totals.wetDiapers,
      dirty: totals.dirtyDiapers,
    }),
  });
  for (const med of medications) {
    const base = { name: med.name, ago: ago(med.lastGivenAt), hours: med.minIntervalHours };
    let line = t('infant.summary.medicationNoInterval', base);
    if (med.nextAllowedAt !== null) {
      line = med.allowedNow
        ? t('infant.summary.medicationPassed', base)
        : t('infant.summary.medicationWait', {
            ...base,
            time: text.time(med.nextAllowedAt, timeZone),
          });
    }
    lines.push({ key: `med-${med.name}`, text: line });
  }

  return (
    <View style={styles.wrap} testID="infant-summary">
      {lines.map((line) => (
        <Text key={line.key} color={line.muted ? 'textMuted' : 'text'}>
          {line.text}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.xxs } });
