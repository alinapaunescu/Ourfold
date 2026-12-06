// Medicine (/infant/medicine, D8): the selected baby's medicines with the dose and interval the parent entered,
// when each was last given and, before that interval has passed, the calm line "Your interval allows the next dose
// from 04:10". Tap one to log a dose with last time's details; "Add a medicine" opens the form. Ourfold suggests
// no doses or intervals (R4, G11).
import { useRouter, type Href } from 'expo-router';

import { useModuleContext, useNow, MINUTE_MS } from '@/core/modules';
import { formatRelative } from '@/core/time';
import { GroupedList, ListRow, Screen, Text } from '@/ui';

import { ChildSwitcher } from '../components/ChildSwitcher';
import { useRecentSince } from '../components/useBabyData';
import { useCareText } from '../components/useCareText';
import { useInfantChildren } from '../components/useInfantChildren';
import { medicationStatus } from '../logic/summaries';
import { useCareEvents } from '../repo';

/** How far back the list looks for medicines. */
export const MEDICINE_DAYS = 30;

export default function MedicineScreen() {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const { timeZone } = useModuleContext();
  const { selected } = useInfantChildren();
  const now = useNow(MINUTE_MS);
  const since = useRecentSince(MEDICINE_DAYS);
  const { rows } = useCareEvents(selected ? [selected.id] : [], since);
  const medicines = medicationStatus(rows, now);

  return (
    <Screen edges={['bottom']} testID="infant-medicine">
      <ChildSwitcher showLogForAll={false} />
      <GroupedList label={t('infant.medicine.title')}>
        {medicines.map((med) => {
          const last = t('infant.medicine.last', {
            time: text.time(med.lastGivenAt, timeZone),
            ago: formatRelative(med.lastGivenAt, now, (key, options) => t(key, options)),
            dose: med.dose,
            unit: med.unit,
          });
          const next =
            med.nextAllowedAt === null
              ? t('infant.medicine.noInterval')
              : med.allowedNow
                ? t('infant.medicine.intervalPassed', { hours: med.minIntervalHours })
                : t('infant.medicine.nextFrom', { time: text.time(med.nextAllowedAt, timeZone) });
          return (
            <ListRow
              key={med.eventId}
              icon="medication"
              title={med.name}
              subtitle={`${last}\n${next}`}
              accessibilityHint={t('infant.medicine.logHint')}
              onPress={() => router.push(`/infant/entry/new?from=${med.eventId}` as Href)}
              testID={`medicine-${med.eventId}`}
            />
          );
        })}
        <ListRow
          variant="link"
          title={t('infant.more.addMedicine')}
          onPress={() => router.push('/infant/entry/new?type=medication' as Href)}
          testID="medicine-add"
        />
      </GroupedList>
      <Text variant="caption" color="textMuted">
        {t('infant.medicine.yours')}
      </Text>
    </Screen>
  );
}
