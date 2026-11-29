// Household (Phase 5): shared chores and lists for the whole family. Contributes the Home tab (core shows it
// while this module is on), a "Chores due today" card, chore occurrences on the calendar, and "Add to list".
import type { ModuleManifest } from '@/core/modules';

import { useChoreCalendarItems } from './components/calendarSource';
import { DueTodayCard, useDueTodayPriority } from './components/DueTodayCard';
import { HOUSEHOLD_TABLES } from './schema';

export const householdManifest: ModuleManifest = {
  id: 'household',
  nameKey: 'household.name',
  descriptionKey: 'household.description',
  icon: 'household',
  category: 'household',
  scope: 'family',
  routeGroup: '/household',
  todayWidgets: [{ id: 'due-today', Component: DueTodayCard, usePriority: useDueTodayPriority }],
  calendarSources: [{ id: 'chores-due', useItems: useChoreCalendarItems }],
  quickActions: [
    {
      id: 'add-to-list',
      labelKey: 'household.addToList.quickAction',
      icon: 'household',
      href: '/household/add-to-list',
    },
  ],
  tables: HOUSEHOLD_TABLES,
  sensitive: false,
};
