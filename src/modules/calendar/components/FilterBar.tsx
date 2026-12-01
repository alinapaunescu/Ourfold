// Filter chips: by family member (whole-family items always stay) and by source module. Nothing picked = all.
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useEnabledManifests, type ModuleId } from '@/core/modules';
import { ChoiceChips, spacing } from '@/ui';

import { useCalendarStore } from './calendarStore';
import { useMemberDirectory } from './members';

export function FilterBar() {
  const { t } = useTranslation();
  const { members } = useMemberDirectory();
  const filters = useCalendarStore((state) => state.filters);
  const toggleMember = useCalendarStore((state) => state.toggleMember);
  const toggleModule = useCalendarStore((state) => state.toggleModule);
  const sources = useEnabledManifests().filter((m) => (m.calendarSources ?? []).length > 0);

  return (
    <View style={styles.wrap}>
      {members.length > 1 ? (
        <ChoiceChips
          label={t('calendar.filters.members')}
          multiple
          choices={members.map((m) => ({ value: m.userId, label: m.name, color: m.color }))}
          selected={filters.members}
          onToggle={toggleMember}
          testID="calendar-filter-members"
        />
      ) : null}
      {sources.length > 1 ? (
        <ChoiceChips<ModuleId>
          label={t('calendar.filters.sources')}
          multiple
          choices={sources.map((m) => ({
            value: m.id,
            label: t(`calendar.sources.${m.id}`, { defaultValue: t(m.nameKey) }),
          }))}
          selected={filters.modules}
          onToggle={toggleModule}
          testID="calendar-filter-sources"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.sm } });
