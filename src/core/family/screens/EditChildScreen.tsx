import { useLocalSearchParams, useRouter } from 'expo-router';

import { useUserId } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { deviceTimeZone, isPreterm, parseCalendarDate, parseTimeZoneId } from '@/core/time';
import { EmptyState, LoadingView, Screen, SegmentedControl, Text } from '@/ui';

import { ChildForm } from '../components/ChildForm';
import { useActiveFamily, useChild, useFamilyWrites } from '../repo';

export default function EditChildScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const { family } = useActiveFamily(userId);
  const { child, isLoading } = useChild(typeof id === 'string' ? id : '');
  const writes = useFamilyWrites(userId);

  if (isLoading || !family) return <LoadingView label={t('common.loading')} />;
  if (!child) {
    return (
      <Screen scroll={false}>
        <EmptyState title={t('children.notFound')} message={t('children.notFoundBody')} />
      </Screen>
    );
  }

  const born = child.birth_date ? parseCalendarDate(child.birth_date) : null;
  const due = child.due_date ? parseCalendarDate(child.due_date) : null;
  // Settings › Family › a child (D12): the corrected-age note, and the optional sex for growth charts.
  const early = born !== null && due !== null && isPreterm(born, due);

  return (
    <Screen edges={['bottom']}>
      <ChildForm
        // Re-mount when the row changes elsewhere, so the form shows the synced value.
        key={`${child.name}|${child.due_date}|${child.birth_date}`}
        initial={{
          name: child.name,
          dueDate: child.due_date ? parseCalendarDate(child.due_date) : null,
          birthDate: child.birth_date ? parseCalendarDate(child.birth_date) : null,
        }}
        zone={parseTimeZoneId(family.home_timezone) ?? deviceTimeZone()}
        submitLabel={t('common.save')}
        onSubmit={async (input) => {
          await writes.updateChild(child, input);
          router.back();
        }}
      />
      <Text color="textMuted" testID="child-corrected-note">
        {early
          ? t('settings.child.correctedNote', { name: child.name })
          : t('settings.child.correctedHint')}
      </Text>
      <Text variant="label">{t('settings.child.sexLabel')}</Text>
      <SegmentedControl
        segments={(['unset', 'female', 'male'] as const).map((value) => ({
          value,
          label: t(`settings.child.sex.${value}`),
        }))}
        value={child.sex ?? 'unset'}
        onChange={(value) => void writes.setChildSex(child.id, value === 'unset' ? null : value)}
        testID="child-sex"
      />
    </Screen>
  );
}
