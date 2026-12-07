// Infant tracking (Phase 7): feeds, sleep, diapers, medication, temperature and growth, shared live between the
// parents. Contributes a Home row ("Last feed 2 h ago"), a pinnable tab (pinned by default while it's on), two Today
// cards (running timers, live now while one runs; the baby card with the quick log; both shown at night), quick actions, and the
// infant.careEventLogged event (repo.ts).
import type { ModuleManifest, RequirementResult } from '@/core/modules';

import { useBabySummaryItems } from './components/calendarSummary';
import { useInfantHomeLine } from './components/homeLine';
import {
  BabyCard,
  babyRank,
  RunningTimersCard,
  useRunningRank,
} from './components/TodayCards';
import { INFANT_TABLES } from './schema';

export const infantManifest: ModuleManifest = {
  id: 'infant',
  nameKey: 'infant.name',
  descriptionKey: 'infant.description',
  icon: 'baby',
  category: 'life-stage',
  scope: 'family',
  routeGroup: '/infant',
  // The night look, and the bottle entry it opens when there's no bottle to repeat (D13 app lock).
  nightLookRoutes: ['/infant/night', '/infant/entry/new'],
  // Tracking starts with a born baby: at least one child with a birth date (task 11).
  requirement: (ctx): RequirementResult => {
    if (ctx.children.some((child) => child.birthDate !== null)) return { ok: true };
    const expected = ctx.children[0];
    return expected
      ? {
          ok: false,
          reasonKey: 'infant.requirement.noBirthDate',
          fixHref: `/children/${expected.id}`,
          fixLabelKey: 'infant.requirement.addBirthDate',
        }
      : {
          ok: false,
          reasonKey: 'infant.requirement.noBirthDate',
          fixHref: '/children/add',
          fixLabelKey: 'infant.requirement.addChild',
        };
  },
  homeRow: { order: 0, useLine: useInfantHomeLine },
  calendarSources: [{ id: 'baby-day', useItems: useBabySummaryItems }],
  tab: { pinnable: true, route: '/(tabs)/baby' },
  todayWidgets: [
    { id: 'running', Component: RunningTimersCard, usePriority: useRunningRank, night: 'always' },
    { id: 'baby', Component: BabyCard, priority: babyRank, night: 'always' },
  ],
  quickActions: [
    { id: 'log', labelKey: 'infant.quickActions.log', icon: 'baby', href: '/infant' },
    {
      id: 'bottle',
      labelKey: 'infant.quickActions.bottle',
      icon: 'baby',
      href: '/infant/entry/new?type=bottle',
    },
    {
      id: 'medication',
      labelKey: 'infant.quickActions.medication',
      icon: 'baby',
      href: '/infant/entry/new?type=medication',
    },
    {
      id: 'temperature',
      labelKey: 'infant.quickActions.temperature',
      icon: 'baby',
      href: '/infant/entry/new?type=temperature',
    },
  ],
  tables: INFANT_TABLES,
  sensitive: false,
};
