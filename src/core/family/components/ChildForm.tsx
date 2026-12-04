import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useTodayOn } from '@/core/modules';
import { addDays, systemClock, type TimeZoneId } from '@/core/time';
import { Banner, Button, DateField, TextField } from '@/ui';

import type { ChildInput } from '../repo';

export interface ChildFormProps {
  initial: ChildInput;
  zone: TimeZoneId;
  submitLabel: string;
  onSubmit: (input: ChildInput) => Promise<void>;
}

/** A child needs a name (1–60) and a due date or a birth date, mirroring the database checks. */
export function validateChild(input: ChildInput): 'name' | 'date' | null {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 60) return 'name';
  if (input.dueDate === null && input.birthDate === null) return 'date';
  return null;
}

export function ChildForm({ initial, zone, submitLabel, onSubmit }: ChildFormProps) {
  const { t } = useTranslation();
  // Ticks, so a form left open past midnight doesn't keep yesterday's limits.
  const today = useTodayOn(systemClock, zone);
  const [name, setName] = useState(initial.name);
  const [dueDate, setDueDate] = useState(initial.dueDate);
  const [birthDate, setBirthDate] = useState(initial.birthDate);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const input: ChildInput = { name, dueDate, birthDate };
  const problem = validateChild(input);

  const submit = async () => {
    if (problem) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSubmit(input);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TextField
        label={t('children.nameLabel')}
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoCapitalize="words"
        testID="child-name"
      />
      <DateField
        label={t('children.dueDateLabel')}
        value={dueDate}
        onChange={setDueDate}
        placeholder={t('children.notSet')}
        clearLabel={t('common.clear')}
        initial={today}
        minimum={addDays(today, -6 * 365)}
        maximum={addDays(today, 300)}
      />
      <DateField
        label={t('children.birthDateLabel')}
        value={birthDate}
        onChange={setBirthDate}
        placeholder={t('children.notBornYet')}
        clearLabel={t('common.clear')}
        initial={today}
        minimum={addDays(today, -18 * 366)}
        maximum={today}
      />
      {problem === 'date' ? <Banner message={t('children.needsDate')} /> : null}
      <Button label={submitLabel} onPress={submit} disabled={busy || problem !== null} testID="child-save" />
      {failed ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </>
  );
}
