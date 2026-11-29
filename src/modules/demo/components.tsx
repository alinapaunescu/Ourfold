// TODO(phase-4): demo module, deleted after the owner's on-device check.
import { useRouter } from 'expo-router';

import { useTranslation } from '@/core/i18n';
import type { CalendarItem, CalendarRange } from '@/core/modules';
import { Button, Card, Text } from '@/ui';

import { useDemoReminderStore } from './reminderStore';

export function DemoTodayCard() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Card testID="demo-today-card">
      <Text variant="heading">{t('demo.todayTitle')}</Text>
      <Text color="textMuted">{t('demo.todayBody')}</Text>
      <Button variant="secondary" label={t('demo.open')} onPress={() => router.push('/demo')} />
    </Card>
  );
}

export function DemoReminderCard() {
  const { t } = useTranslation();
  return (
    <Card testID="demo-reminder-card">
      <Text>{t('demo.reminderPending')}</Text>
    </Card>
  );
}

export function DemoTrackPanel() {
  const { t } = useTranslation();
  return (
    <Card testID="demo-track-panel">
      <Text variant="heading">{t('demo.trackTitle')}</Text>
      <Text color="textMuted">{t('demo.trackBody')}</Text>
    </Card>
  );
}

/** Calendar source: one all-day item on the first day of the visible range. */
export function useDemoCalendarItems(range: CalendarRange): CalendarItem[] {
  const { t } = useTranslation();
  return [
    {
      id: 'demo-day',
      moduleId: 'demo',
      title: t('demo.calendarItem'),
      date: range.from,
      allDay: true,
    },
  ];
}

export function useDemoReminderPending(): boolean {
  return useDemoReminderStore((state) => state.remindAt !== null);
}
