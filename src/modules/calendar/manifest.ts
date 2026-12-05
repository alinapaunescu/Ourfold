// The shared calendar (always on, Phase 6): family events with repeats, per-occurrence changes and reminders.
// Contributes its events as a calendar source (merged with every other module's), a "Next up" Today card and
// event reminders for the central scheduler.
import { getActiveDatabase } from '@/core/db';
import { i18n } from '@/core/i18n';
import type { ModuleManifest } from '@/core/modules';
import { addDays } from '@/core/time';

import { useEventCalendarItems } from './components/eventsSource';
import { NextUpCard, useNextUpRank } from './components/NextUpCard';
import { REMINDER_HORIZON_DAYS, reminderRequests } from './logic/reminders';
import { loadOccurrences } from './repo';
import { CALENDAR_TABLES } from './schema';

export const calendarManifest: ModuleManifest = {
  id: 'calendar',
  nameKey: 'calendar.name',
  descriptionKey: 'calendar.description',
  icon: 'calendar',
  category: 'core',
  scope: 'always-on',
  routeGroup: '/calendar',
  todayWidgets: [{ id: 'next-up', Component: NextUpCard, usePriority: useNextUpRank, night: 'calm' }],
  calendarSources: [{ id: 'events', useItems: useEventCalendarItems }],
  notifications: async (ctx) => {
    const db = getActiveDatabase();
    if (db === null || ctx.familyId === '') return [];
    const today = ctx.clock.today(ctx.timeZone);
    const occurrences = await loadOccurrences(db, ctx.familyId, {
      from: today,
      to: addDays(today, REMINDER_HORIZON_DAYS),
      tz: ctx.timeZone,
    });
    return reminderRequests(occurrences, ctx.userId, ctx.clock.now(), ctx.timeZone, {
      timed: (time) => i18n.t('calendar.reminder.timed', { time }),
      allDay: (date) => i18n.t('calendar.reminder.allDay', { date }),
    });
  },
  tables: CALENDAR_TABLES,
  sensitive: false,
};
