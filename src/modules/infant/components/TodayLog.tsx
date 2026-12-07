// Today's log on the Baby tab (D8, ourfold-baby.html): the selected baby's entries of today (the viewer's local
// day), newest first, each with its time, glyph, what it was and who logged it. Tap a line to edit it; older days
// and "Add earlier" are in History.
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useMembers } from '@/core/family/repo';
import { memberDisplayName } from '@/core/family/formerMember';
import { useModuleContext } from '@/core/modules';
import { localDateOf, type Instant } from '@/core/time';
import { Avatar, GroupedList, Icon, Text, minTouchTarget, spacing } from '@/ui';

import { groupByDay } from '../logic/history';
import type { CareEvent } from '../logic/timers';
import { careIcon } from './careIcons';
import { useCareText } from './useCareText';

/** How many of today's entries the Baby tab lists; History has the rest. */
export const TODAY_LOG_LIMIT = 8;

export function TodayLog({ events, now }: { events: readonly CareEvent[]; now: Instant }) {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const { timeZone, familyId } = useModuleContext();
  const { rows: members } = useMembers(familyId);
  const today = localDateOf(now, timeZone);
  const entries = (groupByDay(events, timeZone).find((day) => day.date === today)?.events ?? []).slice(
    0,
    TODAY_LOG_LIMIT,
  );

  return (
    <GroupedList label={t('infant.todayLog.title')} testID="infant-today-log">
      {entries.length === 0 ? (
        <Text color="textMuted" style={styles.empty}>
          {t('infant.todayLog.empty')}
        </Text>
      ) : (
        entries.map((event) => {
          const time = text.time(event.startedAt, timeZone);
          const what = text.what(event.type);
          const details = text.details(event, now);
          const line = details ? `${what} · ${details}` : what;
          const member = members.find((m) => m.user_id === event.loggedBy);
          return (
            <Pressable
              key={event.id}
              accessibilityRole="button"
              accessibilityLabel={t('infant.todayLog.entryLabel', {
                time,
                what: line,
                who: event.loggedBy
                  ? memberDisplayName(members, event.loggedBy, { former: t('family.formerMember'), unnamed: '' })
                  : '',
              })}
              onPress={() => router.push(`/infant/entry/${event.id}` as Href)}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
              testID={`today-log-${event.id}`}
            >
              <Text variant="label" style={styles.time}>
                {time}
              </Text>
              <Icon name={careIcon(event)} size={18} />
              <Text style={styles.text}>{line}</Text>
              {member ? <Avatar name={member.display_name ?? ''} color={member.color} /> : null}
            </Pressable>
          );
        })
      )}
    </GroupedList>
  );
}

const styles = StyleSheet.create({
  empty: { padding: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  time: { minWidth: minTouchTarget * 1.3 },
  text: { flex: 1 },
});
