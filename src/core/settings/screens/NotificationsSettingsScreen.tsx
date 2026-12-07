// Settings › Notifications (D12, ourfold-settings.html "notif"): per person, saved in their prefs row. Tasks
// given to you and your own reminders change what this phone schedules at once; "Hide details" makes every
// notification read "You have an update in Ourfold" (Cycle and Pregnancy always do, R33). The server reads the same
// row for pushes from the other parent (D16, notify-family): "Tasks given to you" and "Hide details" apply there
// too. The handover brief and the partner's baby logs come with Night shifts (Phase 12, on notify-family): their
// switches are kept now so they work from the day those arrive. On Android, "Reminders on time" sits here too.
import { useTranslation } from '@/core/i18n';
import { ReminderTimingCard } from '@/core/notifications';
import { usePrefs, useResolvedPrefs, type NotificationPrefs } from '@/core/prefs';
import { GroupedList, ModuleScreen } from '@/ui';

import { SettingToggle } from '../components';
import { useSettingsFamily } from '../useSettingsFamily';

export default function NotificationsSettingsScreen() {
  const { t } = useTranslation();
  const { setPrefs } = usePrefs();
  const { notifications } = useResolvedPrefs();
  const { others } = useSettingsFamily();
  const partner = others.length === 1 ? (others[0]?.display_name ?? null) : null;
  const set = (key: keyof NotificationPrefs) => (value: boolean) =>
    void setPrefs({ notifications: { ...notifications, [key]: value } });

  return (
    <ModuleScreen
      title={t('settings.notifications.title')}
      subtitle={t('settings.notifications.subtitle')}
      isTabRoot={false}
      edges={['bottom']}
      testID="notifications-settings"
    >
      <GroupedList label={t('settings.notifications.forYou')}>
        <SettingToggle
          label={t('settings.notifications.tasks')}
          description={
            partner
              ? t('settings.notifications.tasksHint', { name: partner })
              : t('settings.notifications.tasksHintFamily')
          }
          value={notifications.tasks}
          onValueChange={set('tasks')}
          testID="notif-tasks"
        />
        <SettingToggle
          label={t('settings.notifications.reminders')}
          value={notifications.reminders}
          onValueChange={set('reminders')}
          testID="notif-reminders"
        />
        <SettingToggle
          label={t('settings.notifications.brief')}
          description={t('settings.notifications.briefHint')}
          value={notifications.handoverBrief}
          onValueChange={set('handoverBrief')}
          testID="notif-brief"
        />
      </GroupedList>
      <GroupedList
        label={partner ? t('settings.notifications.about', { name: partner }) : t('settings.notifications.aboutFamily')}
      >
        <SettingToggle
          label={
            partner
              ? t('settings.notifications.partnerLogs', { name: partner })
              : t('settings.notifications.partnerLogsFamily')
          }
          description={t('settings.notifications.partnerLogsHint')}
          value={notifications.partnerLogs}
          onValueChange={set('partnerLogs')}
          testID="notif-partner"
        />
      </GroupedList>
      <GroupedList label={t('settings.notifications.lockScreen')}>
        <SettingToggle
          label={t('settings.notifications.hide')}
          description={t('settings.notifications.hideHint')}
          value={notifications.hideDetails}
          onValueChange={set('hideDetails')}
          testID="notif-hide"
        />
      </GroupedList>
      <ReminderTimingCard />
    </ModuleScreen>
  );
}
