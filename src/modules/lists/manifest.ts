// Lists (Phase 5, split from Household in D4): shopping, to-do and packing lists shared by the family.
// Contributes a Home row with a live line, a pinnable tab and "Add to list" in the "+" quick log.
import type { ModuleManifest } from '@/core/modules';

import { useListsHomeLine } from './components/homeLine';
import { LISTS_TABLES } from './schema';

export const listsManifest: ModuleManifest = {
  id: 'lists',
  nameKey: 'lists.name',
  descriptionKey: 'lists.description',
  icon: 'lists',
  category: 'household',
  scope: 'family',
  routeGroup: '/list',
  homeRow: { order: 20, useLine: useListsHomeLine },
  tab: { pinnable: true, route: '/(tabs)/lists' },
  quickActions: [
    {
      id: 'add-to-list',
      labelKey: 'lists.addToList.quickAction',
      icon: 'lists',
      href: '/list/add',
    },
  ],
  tables: LISTS_TABLES,
  sensitive: false,
};
