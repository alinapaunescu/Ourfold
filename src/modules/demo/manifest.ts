// TODO(phase-4): temporary module that exercises every contribution type of the module contract (Phase 4 task 2).
// Deleted (with its route group and strings) once the owner has run the on-device check.
import { i18n } from '@/core/i18n';
import type { ModuleManifest } from '@/core/modules';

import {
  DemoReminderCard,
  DemoTodayCard,
  DemoTrackPanel,
  useDemoCalendarItems,
} from './components';
import { useDemoReminderStore } from './reminderStore';

export const demoManifest: ModuleManifest = {
  id: 'demo',
  nameKey: 'demo.name',
  descriptionKey: 'demo.description',
  icon: 'demo',
  category: 'collaboration',
  scope: 'family',
  routeGroup: '/demo',
  requirement: (ctx) =>
    ctx.children.length > 0
      ? { ok: true }
      : {
          ok: false,
          reasonKey: 'modules.requirement.needsChild',
          fixHref: '/children/add',
          fixLabelKey: 'children.add',
        },
  trackHub: { order: 100, Panel: DemoTrackPanel },
  todayWidgets: [
    { id: 'card', Component: DemoTodayCard, priority: () => 50 },
    // Shown (and ranked first) only while a reminder is set: exercises the "null = hide" rule.
    {
      id: 'reminder',
      Component: DemoReminderCard,
      priority: () => (useDemoReminderStore.getState().remindAt === null ? null : 80),
    },
  ],
  calendarSources: [{ id: 'today', useItems: useDemoCalendarItems }],
  quickActions: [{ id: 'open', labelKey: 'demo.quickAction', icon: 'demo', href: '/demo' }],
  notifications: async () => {
    const remindAt = useDemoReminderStore.getState().remindAt;
    if (remindAt === null) return [];
    return [
      {
        id: 'reminder',
        fireAt: remindAt,
        title: i18n.t('demo.notificationTitle'),
        body: i18n.t('demo.notificationBody'),
        url: '/demo',
      },
    ];
  },
  // Turning the module off only forgets the pending reminder; it never deletes data.
  onDisable: async () => {
    useDemoReminderStore.getState().setRemindAt(null);
  },
  tables: [],
  sensitive: false,
};
