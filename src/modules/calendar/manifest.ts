// The shared calendar (always on). Stub until Phase 6 adds its tables, sources and screens.
import type { ModuleManifest } from '@/core/modules';

export const calendarManifest: ModuleManifest = {
  id: 'calendar',
  nameKey: 'calendar.name',
  descriptionKey: 'calendar.description',
  icon: 'calendar',
  category: 'core',
  scope: 'always-on',
  routeGroup: '/calendar',
  tables: [],
  sensitive: false,
};
