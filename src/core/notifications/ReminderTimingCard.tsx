// "Reminders on time" (ADR 008, Android only): shows whether Android lets Ourfold fire reminders at the exact
// minute, and opens the system setting ("Alarms & reminders") so the user can allow it. Without it, Android
// delivers reminders inexactly (in the Phase 6 check, up to an hour late for one a few hours away).
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { Button, Card, Text } from '@/ui';

import { getExactAlarmStatus, openExactAlarmSettings, type ExactAlarmStatus } from './expoBackend';
import { requestReplan } from './replan';

export function ReminderTimingCard() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ExactAlarmStatus | null>(null);

  const refresh = useCallback(() => {
    getExactAlarmStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    refresh();
    // The user may change it in system settings while the app is in the background.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  if (status === null || status === 'notApplicable') return null;

  const open = () => {
    openExactAlarmSettings()
      .then((next) => {
        setStatus(next);
        // Alarms keep the timing they were made with: plan them again so they become exact.
        requestReplan();
      })
      .catch(() => console.warn('exact alarm settings failed'));
  };

  return (
    <Card testID="reminder-timing">
      <Text variant="heading">{t('notifications.timing.title')}</Text>
      <Text color="textMuted">
        {status === 'granted' ? t('notifications.timing.on') : t('notifications.timing.off')}
      </Text>
      <Button
        label={
          status === 'granted' ? t('notifications.timing.change') : t('notifications.timing.allow')
        }
        variant={status === 'granted' ? 'ghost' : 'secondary'}
        onPress={open}
        testID="reminder-timing-open"
      />
    </Card>
  );
}
