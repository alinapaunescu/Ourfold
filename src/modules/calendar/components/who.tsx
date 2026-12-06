// Who an item is for (D6, ourfold-calendar.html): the members' avatars, overlapping, or the two-circles mark when
// it's for no one in particular ("Whole family" for events, "anyone" for tasks). A member colour always comes with
// an initial or a name (G3).
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import type { CalendarItem } from '@/core/modules';
import { Avatar, FamilyMark, sizes, spacing, useTheme } from '@/ui';

import { useSharedMembers } from './members';

const SHOWN = 3;

/** The members' names joined for reading ("Alex", "Alex and Sam", "Alex, Sam and Robin"), or who else it's for. */
export function useWhoText(): (item: CalendarItem) => string {
  const { t } = useTranslation();
  const { byId } = useSharedMembers();
  return useCallback(
    (item: CalendarItem) => {
      const names = (item.memberIds ?? [])
        .map((id) => byId.get(id)?.name ?? '')
        .filter((name) => name.length > 0);
      if (names.length === 0)
        return item.kind === 'task' ? t('calendar.anyoneLower') : t('calendar.wholeFamily');
      if (names.length === 1) return names[0] ?? '';
      if (names.length === 2) return t('calendar.twoNames', { first: names[0], second: names[1] });
      return t('calendar.manyNames', { list: names.slice(0, -1).join(', '), last: names.at(-1) });
    },
    [t, byId],
  );
}

export function WhoMarks({
  item,
  size = sizes.avatar,
  testID,
}: {
  item: CalendarItem;
  size?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { byId } = useSharedMembers();
  const people = (item.memberIds ?? []).flatMap((id) => {
    const member = byId.get(id);
    return member ? [member] : [];
  });

  if (people.length === 0) {
    return (
      <FamilyMark
        label={item.kind === 'task' ? t('calendar.anyone') : t('calendar.wholeFamily')}
        size={size}
        {...(testID ? { testID } : {})}
      />
    );
  }
  return (
    <View style={styles.row} {...(testID ? { testID } : {})}>
      {people.slice(0, SHOWN).map((member, index) => (
        <View
          key={member.userId}
          style={[
            styles.ring,
            {
              borderColor: colors.surface,
              borderRadius: size,
              marginLeft: index === 0 ? 0 : -size / 3,
            },
          ]}
        >
          <Avatar name={member.name} color={member.color} size={size} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.xxs },
  ring: { borderWidth: 2 },
});
