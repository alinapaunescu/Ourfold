// "More" on the quick log (D8, ourfold-baby.html): the baby's medicines (each says when the parent's own interval
// allows the next dose), then the entries that need a number or words: temperature, pumping, a note, a bath,
// solids, a weight or length. Each opens its short form.
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Instant, TimeZoneId } from '@/core/time';
import { GroupedList, ListRow, Sheet, spacing } from '@/ui';

import type { CareType } from '../logic/dataSchemas';
import { medicationStatus } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { careTypeIcon } from './careIcons';
import { useCareText } from './useCareText';

const OTHERS: readonly CareType[] = ['temperature', 'pump', 'note', 'bath', 'solids'];

export interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
  /** The baby's recent entries (for the medicines). */
  events: readonly CareEvent[];
  now: Instant;
  timeZone: TimeZoneId;
}

export function MoreSheet({ open, onClose, events, now, timeZone }: MoreSheetProps) {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const go = (href: string) => {
    onClose();
    router.push(href as Href);
  };
  const medicines = medicationStatus(events, now);

  return (
    <Sheet open={open} onClose={onClose} title={t('infant.more.title')} action={{ label: t('common.cancel'), onPress: onClose }} testID="more-sheet">
      <View style={styles.wrap}>
        <GroupedList label={t('infant.more.medicines')}>
          {medicines.map((med) => (
            <ListRow
              key={med.eventId}
              icon="medication"
              title={med.name}
              subtitle={
                med.nextAllowedAt !== null && !med.allowedNow
                  ? t('infant.more.nextFrom', { time: text.time(med.nextAllowedAt, timeZone) })
                  : t('infant.more.lastAt', { time: text.time(med.lastGivenAt, timeZone) })
              }
              onPress={() => go(`/infant/entry/new?from=${med.eventId}`)}
              testID={`more-medicine-${med.eventId}`}
            />
          ))}
          <ListRow
            variant="link"
            title={t('infant.more.addMedicine')}
            onPress={() => go('/infant/entry/new?type=medication')}
            testID="more-add-medicine"
          />
        </GroupedList>
        <GroupedList label={t('infant.more.other')}>
          {OTHERS.map((type) => (
            <ListRow
              key={type}
              icon={careTypeIcon(type)}
              title={text.what(type)}
              onPress={() => go(`/infant/entry/new?type=${type}`)}
              testID={`more-${type}`}
            />
          ))}
          <ListRow
            icon="growth"
            title={t('infant.more.growth')}
            onPress={() => go('/infant/growth/new')}
            testID="more-growth"
          />
        </GroupedList>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.md } });
