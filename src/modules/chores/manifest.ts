// Chores (Phase 5, split from Household in D4): shared chores for the whole family. Contributes a Home row with a
// live line, a pinnable tab, the "For you today" and "For anyone" Today cards and chore occurrences on the calendar.
// D7: tasks have reminders (on the doer's own phone), "asked by" and the creator's switches; the partner messages
// ("Sam asked you…", "Alex finished…", "…isn't done yet") are Today cards, and since D16 also pushes to the other
// phone (supabase/functions/notify-family).
import { getActiveDatabase } from '@/core/db';
import { i18n } from '@/core/i18n';
import type { ModuleManifest } from '@/core/modules';

import { useChoreCalendarItems } from './components/calendarSource';
import {
  AnyoneChoresCard,
  MyChoresCard,
  useAnyoneChoresRank,
  useMyChoresRank,
} from './components/TodayCards';
import { AskedCard, AsksCard, useAskedRank, useAsksRank } from './components/AskCards';
import { useChoresHomeLine } from './components/homeLine';
import { occurrenceKey } from './logic/completion';
import { taskReminderRequests } from './logic/reminders';
import { loadChoresForReminders } from './repo';
import { CHORES_TABLES } from './schema';

export const choresManifest: ModuleManifest = {
  id: 'chores',
  nameKey: 'chores.name',
  descriptionKey: 'chores.description',
  icon: 'chores',
  category: 'household',
  scope: 'family',
  routeGroup: '/chore',
  homeRow: { order: 10, useLine: useChoresHomeLine },
  tab: { pinnable: true, route: '/(tabs)/chores' },
  todayWidgets: [
    { id: 'asked', Component: AskedCard, usePriority: useAskedRank },
    { id: 'asks', Component: AsksCard, usePriority: useAsksRank },
    { id: 'mine', Component: MyChoresCard, usePriority: useMyChoresRank },
    { id: 'anyone', Component: AnyoneChoresCard, usePriority: useAnyoneChoresRank },
  ],
  calendarSources: [{ id: 'chores-due', useItems: useChoreCalendarItems }],
  notifications: async (ctx) => {
    const db = getActiveDatabase();
    if (db === null || ctx.familyId === '') return [];
    const today = ctx.clock.today(ctx.timeZone);
    const { chores, completed } = await loadChoresForReminders(db, ctx.familyId, today);
    return taskReminderRequests(
      chores,
      (id, date) => completed.has(occurrenceKey(id, date)),
      ctx.userId,
      today,
      ctx.clock.now(),
      ctx.timeZone,
      {
        dueBy: (time) => i18n.t('chores.reminder.dueBy', { time }),
        today: () => i18n.t('chores.reminder.today'),
      },
    );
  },
  tables: CHORES_TABLES,
  sensitive: false,
};
