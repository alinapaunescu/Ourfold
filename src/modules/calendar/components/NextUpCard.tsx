// Today contribution "Next up": the next three events today and tomorrow (the calendar's own events). Coming up
// (tier 3) when something starts within 3 hours, else good to know (tier 4); hidden when nothing is coming. On a
// calm night (no baby cards) it is the first thing tomorrow.
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { MINUTE_MS, useModuleContext, useNow, type ModuleContext, type TodayRank } from '@/core/modules';
import {
  addDays,
  formatWallTime,
  instantToLocal,
  localDateOf,
  type Instant,
  type TimeZoneId,
} from '@/core/time';
import { Button, Card, Text, minTouchTarget, spacing } from '@/ui';

import { eventHref, nextUp, nextUpRank } from '../logic/display';
import type { Occurrence } from '../logic/occurrences';
import { useOccurrences } from '../repo';

// Today stays mounted for hours, so "now" ticks every minute: what has ended drops off, the card moves up a tier
// when something starts within 3 hours, and the window moves on at midnight. A `clock.now()` read in render would
// not: the React Compiler memoizes it on `clock` alone.
function useNextUp(ctx: Pick<ModuleContext, 'timeZone'>) {
  const now = useNow(MINUTE_MS);
  const today = localDateOf(now, ctx.timeZone);
  const { occurrences, isLoading } = useOccurrences({ from: today, to: addDays(today, 1), tz: ctx.timeZone });
  const upcoming = useMemo(() => nextUp(occurrences, now, ctx.timeZone), [occurrences, now, ctx.timeZone]);
  return { upcoming, now, isLoading };
}

/** The widget's `usePriority` (a hook: it reads the module's own data). */
export function useNextUpRank(ctx: ModuleContext): TodayRank | null {
  const { upcoming, now, isLoading } = useNextUp(ctx);
  return isLoading ? null : nextUpRank(upcoming, now, ctx.timeZone);
}

function useWhen(): (o: Occurrence, now: Instant, tz: TimeZoneId) => string {
  const { t } = useTranslation();
  return (o, now, tz) => {
    const today = instantToLocal(now, tz).date;
    const day = o.allDay ? o.startDate : instantToLocal(o.start, tz).date;
    const dayText = day <= today ? t('calendar.nextUp.today') : t('calendar.nextUp.tomorrow');
    if (o.allDay) return t('calendar.nextUp.allDay', { day: dayText });
    return t('calendar.nextUp.at', { day: dayText, time: formatWallTime(instantToLocal(o.start, tz).time) });
  };
}

export function NextUpCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const ctx = useModuleContext();
  const { upcoming, now } = useNextUp(ctx);
  const when = useWhen();

  return (
    <Card testID="calendar-next-up">
      <Text variant="heading">{t('calendar.nextUp.title')}</Text>
      <View style={styles.rows}>
        {upcoming.map((o) => {
          const label = when(o, now, ctx.timeZone);
          return (
            <Pressable
              key={`${o.event.id}|${o.key}`}
              accessibilityRole="button"
              accessibilityLabel={t('calendar.openItem', { title: o.title, when: label })}
              onPress={() => router.push(eventHref(o.event.id, o.event.rrule === null ? null : o.key) as Href)}
              style={styles.row}
              testID={`next-up-${o.event.id}`}
            >
              <Text>{o.title}</Text>
              <Text variant="caption" color="textMuted">
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label={t('calendar.nextUp.openCalendar')}
        variant="ghost"
        onPress={() => router.push('/calendar' as Href)}
        testID="calendar-open"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.xs },
  row: { minHeight: minTouchTarget, justifyContent: 'center' },
});
