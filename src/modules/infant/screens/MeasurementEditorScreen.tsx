// New measurement (/infant/growth/new) or edit one (/infant/growth/<id>): date, weight (kg), length and head (cm).
// Stored in grams and millimetres; the same plausibility ranges as the server (a misplaced decimal point).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useToday } from '@/core/modules';
import type { CalendarDate } from '@/core/time';
import {
  Banner,
  Button,
  Card,
  DateField,
  EmptyState,
  LoadingView,
  Screen,
  TextField,
  hapticSuccess,
} from '@/ui';

import { useInfantChildren } from '../components/useInfantChildren';
import {
  formatCm,
  formatKg,
  parseGrowthInput,
  type GrowthField,
  type Measurement,
} from '../logic/growth';
import { useInfantWrites, useMeasurement } from '../repo';

function MeasurementForm({
  measurement,
  onDone,
}: {
  measurement: Measurement | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const writes = useInfantWrites();
  const { selected } = useInfantChildren();
  const today = useToday();
  const [date, setDate] = useState<CalendarDate>(measurement?.measuredOn ?? today);
  const [weight, setWeight] = useState(formatKg(measurement?.weightG ?? null));
  const [length, setLength] = useState(formatCm(measurement?.lengthMm ?? null));
  const [head, setHead] = useState(formatCm(measurement?.headMm ?? null));
  const [errors, setErrors] = useState<Partial<Record<GrowthField | 'empty', true>>>({});

  const childId = measurement?.childId ?? selected?.id ?? null;
  const errorOf = (field: GrowthField) =>
    errors[field] ? t(`infant.growth.errors.${field}`) : null;

  const save = async () => {
    const parsed = parseGrowthInput({ weightKg: weight, lengthCm: length, headCm: head });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    if (childId === null) return;
    const input = {
      childId,
      measuredOn: date,
      weightG: parsed.weightG,
      lengthMm: parsed.lengthMm,
      headMm: parsed.headMm,
    };
    if (measurement) await writes.updateMeasurement(measurement, input);
    else await writes.addMeasurement(input);
    hapticSuccess();
    onDone();
  };

  return (
    <Screen edges={['bottom']} testID="infant-measurement-editor">
      <Card>
        <DateField
          label={t('infant.growth.date')}
          value={date}
          onChange={(value) => value && setDate(value)}
          placeholder={t('infant.growth.date')}
          initial={date}
          maximum={today}
          testID="growth-date"
        />
        <TextField
          label={t('infant.growth.weight')}
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          error={errorOf('weightG')}
          testID="growth-weight"
        />
        <TextField
          label={t('infant.growth.length')}
          value={length}
          onChangeText={setLength}
          keyboardType="decimal-pad"
          error={errorOf('lengthMm')}
          testID="growth-length"
        />
        <TextField
          label={t('infant.growth.head')}
          value={head}
          onChangeText={setHead}
          keyboardType="decimal-pad"
          error={errorOf('headMm')}
          testID="growth-head"
        />
      </Card>
      {errors.empty ? <Banner tone="error" message={t('infant.growth.errors.empty')} /> : null}
      <Button label={t('infant.growth.save')} onPress={() => void save()} testID="growth-save" />
      {measurement ? (
        <Button
          label={t('infant.growth.delete')}
          variant="ghost"
          onPress={() => {
            void writes.deleteMeasurement(measurement.id).then(onDone);
          }}
          testID="growth-delete"
        />
      ) : null}
    </Screen>
  );
}

export default function MeasurementEditorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : null;
  const { measurement, isLoading } = useMeasurement(id ?? '');
  if (id !== null && isLoading) return <LoadingView label={t('common.loading')} />;
  if (id !== null && measurement === null)
    return <EmptyState title={t('infant.growth.notFound')} />;
  return (
    <MeasurementForm
      key={measurement?.id ?? 'new'}
      measurement={measurement}
      onDone={() => router.back()}
    />
  );
}
