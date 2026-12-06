// Filter chips in one scrolling row (D6, ourfold-calendar.html): Whose ("Mine" first, then each other member with
// their avatar, and "Anyone" with the two-circles mark for items that are for no one in particular) and Show (each source: Events, Chores, and
// later sources). Nothing picked in a group = all of it.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useEnabledManifests, useModuleContext } from '@/core/modules';
import { Avatar, FamilyMark, Text, minTouchTarget, radii, spacing, useTheme } from '@/ui';

import { ANYONE } from '../logic/display';
import { useCalendarStore } from './calendarStore';
import { useSharedMembers } from './members';

const MARK = 22;

function Chip({
  label,
  on,
  onPress,
  lead,
  testID,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  lead?: ReactNode;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      testID={testID}
      style={[
        styles.chip,
        lead ? styles.withLead : null,
        {
          borderColor: on ? colors.primarySoft : colors.border,
          backgroundColor: on ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      {lead}
      <Text variant="label" color={on ? 'primary' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FilterBar() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { members } = useSharedMembers();
  const { userId } = useModuleContext();
  // Your own chip reads "Mine" and comes first (the design's Whose row).
  const people = [...members.filter((m) => m.userId === userId), ...members.filter((m) => m.userId !== userId)];
  const filters = useCalendarStore((state) => state.filters);
  const toggleMember = useCalendarStore((state) => state.toggleMember);
  const toggleModule = useCalendarStore((state) => state.toggleModule);
  const sources = useEnabledManifests().filter((m) => (m.calendarSources ?? []).length > 0);
  const whose = members.length > 1;
  const show = sources.length > 1;
  if (!whose && !show) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // A horizontal row only as tall as its chips (in the Day view the screen itself doesn't scroll).
      style={styles.scroller}
      contentContainerStyle={styles.row}
      testID="calendar-filters"
    >
      {whose ? (
        <>
          <Text variant="overline" color="textMuted" style={styles.group}>
            {t('calendar.filters.members')}
          </Text>
          {people.map((m) => (
            <Chip
              key={m.userId}
              label={m.userId === userId ? t('calendar.filters.mine') : m.name}
              on={filters.members.includes(m.userId)}
              onPress={() => toggleMember(m.userId)}
              lead={<Avatar name={m.name} color={m.color} size={MARK} />}
              testID={`calendar-filter-members-${m.userId}`}
            />
          ))}
          <Chip
            label={t('calendar.anyone')}
            on={filters.members.includes(ANYONE)}
            onPress={() => toggleMember(ANYONE)}
            lead={<FamilyMark label={t('calendar.anyone')} size={MARK} />}
            testID={`calendar-filter-members-${ANYONE}`}
          />
        </>
      ) : null}
      {whose && show ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
      {show ? (
        <>
          <Text variant="overline" color="textMuted" style={styles.group}>
            {t('calendar.filters.sources')}
          </Text>
          {sources.map((m) => (
            <Chip
              key={m.id}
              label={t(`calendar.sources.${m.id}`, { defaultValue: t(m.nameKey) })}
              on={filters.modules.includes(m.id)}
              onPress={() => toggleModule(m.id)}
              testID={`calendar-filter-sources-${m.id}`}
            />
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  group: { marginRight: -spacing.xxs },
  chip: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  withLead: { paddingLeft: spacing.xs },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: spacing.sm },
});
