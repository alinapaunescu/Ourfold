// Infant tracking (Phase 7): feeds, sleep, diapers, medication, temperature and growth, shared live between the
// parents. Contributes a Track panel, two Today cards (running timers, ranked first while one runs; the baby card
// with the quick log), quick actions, and the infant.careEventLogged event (repo.ts).
import type { ModuleManifest, RequirementResult } from '@/core/modules';

import { InfantPanel } from './components/InfantPanel';
import {
  BabyCard,
  babyPriority,
  RunningTimersCard,
  useRunningPriority,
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
  trackHub: { order: 10, Panel: InfantPanel },
  todayWidgets: [
    { id: 'running', Component: RunningTimersCard, usePriority: useRunningPriority },
    { id: 'baby', Component: BabyCard, priority: babyPriority },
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
