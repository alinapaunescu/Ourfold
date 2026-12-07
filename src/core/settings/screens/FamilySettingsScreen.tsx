// Settings › Family (D12, ourfold-settings.html "family"): the family's name and home time zone, the adults (and,
// until your partner joins, a dashed "Waiting for your partner" row that opens the invite), the children (each
// opens its page) and "Leave this family". Grandparents and other caregivers come in a later version.
// "Something difficult has happened" stays hidden until design step 8 exists (G10).
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useFamilyWrites } from '@/core/family/repo';
import { useModuleContext, useToday } from '@/core/modules';
import {
  formatCalendarDate,
  formatChildAge,
  localDateOf,
  parseCalendarDate,
  parseInstant,
  parseTimeZoneId,
} from '@/core/time';
import {
  Avatar,
  GroupedList,
  Icon,
  ListRow,
  ModuleScreen,
  Text,
  TextField,
  minTouchTarget,
  radii,
  sizes,
  spacing,
  useTheme,
} from '@/ui';

import { useSettingsFamily } from '../useSettingsFamily';

export default function FamilySettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const today = useToday();
  const { timeZone } = useModuleContext();
  const { userId, family, adults, partnerJoined, children } = useSettingsFamily();
  const writes = useFamilyWrites(userId);
  const [name, setName] = useState<string | null>(null);

  if (!family) return null;
  const canEdit = family.role === 'owner' || family.role === 'adult';
  const zone = parseTimeZoneId(family.home_timezone) ?? timeZone;
  const zoneName = family.home_timezone.split('/').at(-1)?.replace(/_/g, ' ') ?? family.home_timezone;

  const saveName = async () => {
    if (name === null) return;
    const trimmed = name.trim();
    setName(null);
    if (trimmed.length === 0 || trimmed.length > 60 || trimmed === family.name) return;
    await writes.renameFamily(family.id, trimmed);
  };

  const joinedLine = (joinedAt: string | null | undefined) => {
    const instant = joinedAt ? parseInstant(joinedAt) : null;
    return instant ? t('settings.family.joined', { date: formatCalendarDate(localDateOf(instant, zone)) }) : '';
  };

  return (
    <ModuleScreen
      title={t('settings.family.title')}
      subtitle={t('settings.family.zone', { zone: zoneName })}
      isTabRoot={false}
      edges={['bottom']}
      testID="family-settings"
    >
      <TextField
        label={t('settings.family.nameLabel')}
        value={name ?? family.name}
        onChangeText={setName}
        onBlur={() => void saveName()}
        onSubmitEditing={() => void saveName()}
        returnKeyType="done"
        maxLength={60}
        editable={canEdit}
        testID="family-name"
      />

      <GroupedList label={t('settings.family.adults')} testID="family-adults">
        {adults.map((member) => {
          const shown = member.display_name || t('family.unnamed');
          return (
            <View key={member.id} style={styles.member}>
              <Avatar name={shown} color={member.color} />
              <View style={styles.memberText}>
                <Text>{member.user_id === userId ? t('settings.family.you', { name: shown }) : shown}</Text>
                {member.user_id === userId ? null : (
                  <Text variant="caption" color="textMuted">
                    {joinedLine(member.joined_at)}
                  </Text>
                )}
              </View>
              <Text variant="caption" color="textMuted">
                {t(`family.role.${member.role}`)}
              </Text>
            </View>
          );
        })}
        {!partnerJoined && canEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.family.waitingLabel')}
            onPress={() => router.push('/settings/invite' as Href)}
            style={({ pressed }) => [
              styles.waiting,
              { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
            ]}
            testID="family-waiting"
          >
            <View style={[styles.unknown, { borderColor: colors.textMuted }]}>
              <Text color="textMuted">?</Text>
            </View>
            <View style={styles.memberText}>
              <Text>{t('settings.family.waiting')}</Text>
              <Text variant="caption" color="textMuted">
                {t('settings.family.waitingLine')}
              </Text>
            </View>
            <Icon name="chev" size={16} colorToken="textMuted" />
          </Pressable>
        ) : null}
      </GroupedList>
      <Text variant="caption" color="textMuted">
        {t('settings.family.caregiversLater')}
      </Text>

      <GroupedList label={t('settings.family.children')} testID="family-children">
        {children.map((child) => {
          const born = child.birth_date ? parseCalendarDate(child.birth_date) : null;
          const due = child.due_date ? parseCalendarDate(child.due_date) : null;
          const subtitle = born
            ? t('settings.family.childLine', {
                date: formatCalendarDate(born),
                age: formatChildAge({ birthDate: born, dueDate: due }, today, (key, options) => t(key, options)),
              })
            : due
              ? t('settings.family.childDue', { date: formatCalendarDate(due) })
              : '';
          return (
            <ListRow
              key={child.id}
              title={child.name}
              subtitle={subtitle}
              icon="baby"
              accessibilityLabel={t('children.editLabel', { name: child.name })}
              onPress={() => router.push({ pathname: '/children/[id]', params: { id: child.id } })}
              testID={`child-${child.id}`}
            />
          );
        })}
        <ListRow
          title={t('settings.family.addChild')}
          icon="plus"
          variant="link"
          chevron={false}
          onPress={() => router.push('/children/add')}
          testID="family-add-child"
        />
      </GroupedList>

      <GroupedList>
        <ListRow
          title={t('settings.family.leave')}
          variant="danger"
          onPress={() => router.push('/settings/leave' as Href)}
          testID="family-leave"
        />
      </GroupedList>
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.row,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  memberText: { flex: 1, gap: spacing.xxs },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    margin: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radii.md,
  },
  unknown: {
    width: sizes.avatar,
    height: sizes.avatar,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
