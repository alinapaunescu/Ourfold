// Chores (Phase 5, split from Household in D4): shared chores for the whole family. Contributes a Home row with a
// live line, a pinnable tab, a "Chores due today" card and chore occurrences on the calendar.
import type { ModuleManifest } from '@/core/modules';

import { useChoreCalendarItems } from './components/calendarSource';
import { DueTodayCard, useDueTodayPriority } from './components/DueTodayCard';
import { useChoresHomeLine } from './components/homeLine';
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
  todayWidgets: [{ id: 'due-today', Component: DueTodayCard, usePriority: useDueTodayPriority }],
  calendarSources: [{ id: 'chores-due', useItems: useChoreCalendarItems }],
  tables: CHORES_TABLES,
  sensitive: false,
};
