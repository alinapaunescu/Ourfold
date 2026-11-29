// TODO(phase-4): demo module, deleted after the owner's on-device check. Route: /demo.
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext } from '@/core/modules';
import { ensureNotificationPermission, requestReplan } from '@/core/notifications';
import { addMinutes } from '@/core/time';
import { Banner, Button, Card, Screen, Text } from '@/ui';

import { useDemoReminderStore } from '../reminderStore';

export default function DemoScreen() {
  const { t } = useTranslation();
  const { clock } = useModuleContext();
  const remindAt = useDemoReminderStore((state) => state.remindAt);
  const setRemindAt = useDemoReminderStore((state) => state.setRemindAt);
  const [denied, setDenied] = useState(false);

  const remind = async () => {
    // Ask for notification permission when the user first turns on a reminder, never at launch.
    const granted = await ensureNotificationPermission();
    setDenied(!granted);
    if (!granted) return;
    setRemindAt(addMinutes(clock.now(), 1));
    requestReplan();
  };

  const cancel = () => {
    setRemindAt(null);
    requestReplan();
  };

  return (
    <Screen edges={['bottom']} testID="demo-screen">
      <Card>
        <Text variant="heading">{t('demo.screenTitle')}</Text>
        <Text color="textMuted">{t('demo.screenBody')}</Text>
        {remindAt === null ? (
          <Button label={t('demo.remind')} onPress={() => void remind()} testID="demo-remind" />
        ) : (
          <>
            <Text>{t('demo.reminderPending')}</Text>
            <Button variant="secondary" label={t('demo.cancelReminder')} onPress={cancel} />
          </>
        )}
      </Card>
      {denied ? <Banner message={t('demo.permissionDenied')} /> : null}
    </Screen>
  );
}
