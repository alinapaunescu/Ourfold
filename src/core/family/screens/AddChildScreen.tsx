import { useRouter } from 'expo-router';

import { useUserId } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { deviceTimeZone, parseTimeZoneId } from '@/core/time';
import { LoadingView, Screen } from '@/ui';

import { ChildForm } from '../components/ChildForm';
import { useActiveFamily, useFamilyWrites } from '../repo';

export default function AddChildScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useUserId();
  const { family } = useActiveFamily(userId);
  const writes = useFamilyWrites(userId);

  if (!family) return <LoadingView label={t('common.loading')} />;
  const zone = parseTimeZoneId(family.home_timezone) ?? deviceTimeZone();

  return (
    <Screen edges={['bottom']}>
      <ChildForm
        initial={{ name: '', dueDate: null, birthDate: null }}
        zone={zone}
        submitLabel={t('children.add')}
        onSubmit={async (input) => {
          // birth_tz: where the birth happened; the device zone is the best guess when logging it.
          await writes.addChild(family.id, input, deviceTimeZone());
          router.back();
        }}
      />
    </Screen>
  );
}
