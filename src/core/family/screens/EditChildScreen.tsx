import { useLocalSearchParams, useRouter } from 'expo-router';

import { useUserId } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { deviceTimeZone, parseCalendarDate, parseTimeZoneId } from '@/core/time';
import { EmptyState, LoadingView, Screen } from '@/ui';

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
    </Screen>
  );
}
