// "More" on the quick log (D8, ourfold-baby.html): the baby's medicines (each says when the parent's own interval
// allows the next dose), then the entries that need a number or words: temperature, pumping, a note, a bath,
// solids, a weight or length. Each opens its short form.
//
// At night (D9) a medicine opens a "Log a dose" step in the sheet: More, the medicine, "Log a dose" (3 taps, the
// approved exception, so a stray tap never records a dose). The short forms open in the night colours, and the
// list is the night's: temperature, pumping, a note, a bath.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Instant, TimeZoneId } from '@/core/time';
import { Button, GroupedList, ListRow, Sheet, Text, spacing } from '@/ui';

import type { CareType, MedicationData } from '../logic/dataSchemas';
import { medicationStatus, type MedicationStatus } from '../logic/summaries';
import type { CareEvent } from '../logic/timers';
import { careTypeIcon } from './careIcons';
import { useCareText } from './useCareText';

const OTHERS: readonly CareType[] = ['temperature', 'pump', 'note', 'bath', 'solids'];
const NIGHT_OTHERS: readonly CareType[] = ['temperature', 'pump', 'note', 'bath'];

export interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
  /** The baby's recent entries (for the medicines). */
  events: readonly CareEvent[];
  now: Instant;
  timeZone: TimeZoneId;
  /** The night look: log a dose in the sheet, short forms in the night colours. */
  night?: boolean;
  onLogDose?: (data: MedicationData) => void;
}

function doseData(med: MedicationStatus): MedicationData {
  return {
    name: med.name,
    dose: med.dose,
    unit: med.unit,
    ...(med.minIntervalHours !== null ? { minIntervalHours: med.minIntervalHours } : {}),
  };
}

export function MoreSheet({ open, onClose, events, now, timeZone, night = false, onLogDose }: MoreSheetProps) {
  const router = useRouter();
  const text = useCareText();
  const { t } = text;
  const [dose, setDose] = useState<MedicationStatus | null>(null);
  const close = () => {
    setDose(null);
    onClose();
  };
  const go = (href: string) => {
    close();
    router.push((night ? `${href}${href.includes('?') ? '&' : '?'}night=1` : href) as Href);
  };
  const medicines = medicationStatus(events, now);
  const waitLine = (med: MedicationStatus) =>
    med.nextAllowedAt !== null && !med.allowedNow
      ? t('infant.more.nextFrom', { time: text.time(med.nextAllowedAt, timeZone) })
      : t('infant.more.lastAt', { time: text.time(med.lastGivenAt, timeZone) });

  if (dose !== null) {
    return (
      <Sheet
        open={open}
        onClose={close}
        title={dose.name}
        action={{ label: t('common.cancel'), onPress: close }}
        testID="more-sheet"
      >
        <View style={styles.wrap} testID="more-dose">
          <Text variant="heading">{t('infant.night.doseLine', { dose: dose.dose, unit: dose.unit })}</Text>
          {dose.nextAllowedAt !== null && !dose.allowedNow ? (
            <Text color="textMuted">
              {t('infant.medicine.nextFrom', { time: text.time(dose.nextAllowedAt, timeZone) })}
            </Text>
          ) : (
            <Text color="textMuted">{t('infant.more.lastAt', { time: text.time(dose.lastGivenAt, timeZone) })}</Text>
          )}
          <Button
            label={t('infant.night.logDose')}
            onPress={() => {
              onLogDose?.(doseData(dose));
              close();
            }}
            testID="more-log-dose"
          />
          <Button label={t('infant.night.otherMedicine')} variant="ghost" onPress={() => setDose(null)} />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t('infant.more.title')}
      action={{ label: t('common.cancel'), onPress: close }}
      testID="more-sheet"
    >
      <View style={styles.wrap}>
        <GroupedList label={t('infant.more.medicines')}>
          {medicines.map((med) => (
            <ListRow
              key={med.eventId}
              icon="medication"
              title={med.name}
              subtitle={waitLine(med)}
              onPress={() => (night && onLogDose ? setDose(med) : go(`/infant/entry/new?from=${med.eventId}`))}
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
          {(night ? NIGHT_OTHERS : OTHERS).map((type) => (
            <ListRow
              key={type}
              icon={careTypeIcon(type)}
              title={text.what(type)}
              onPress={() => go(`/infant/entry/new?type=${type}`)}
              testID={`more-${type}`}
            />
          ))}
          {night ? null : (
            <ListRow
              icon="growth"
              title={t('infant.more.growth')}
              onPress={() => go('/infant/growth/new')}
              testID="more-growth"
            />
          )}
        </GroupedList>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.md } });
