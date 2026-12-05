// computeEnabledModules (Phase 4 task 8): scopes × overrides × requirements, table-driven.
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { computeEnabledModules, computeModuleStates, type ModuleSettingRow } from '../enablement';
import type {
  ModuleContextBase,
  ModuleId,
  ModuleManifest,
  ModuleScope,
  RequirementResult,
} from '../types';

const ME = 'user-me';
const PARTNER = 'user-partner';
const FAMILY = 'family-1';
const OTHER_FAMILY = 'family-2';

const baseCtx: ModuleContextBase = {
  userId: ME,
  familyId: FAMILY,
  children: [],
  clock: new FixedClock(instant('2027-03-14T10:00:00Z')),
  timeZone: timeZoneId('Europe/Bucharest'),
};

function manifest(
  id: ModuleId,
  scope: ModuleScope,
  requirement?: (ctx: ModuleContextBase) => RequirementResult,
): ModuleManifest {
  return {
    id,
    nameKey: `${id}.name`,
    descriptionKey: `${id}.description`,
    icon: 'pregnancy',
    category: 'life-stage',
    scope,
    routeGroup: `/${id}`,
    ...(requirement ? { requirement } : {}),
    tables: [],
    sensitive: false,
  };
}

const familyRow = (moduleId: string, enabled: boolean, familyId = FAMILY): ModuleSettingRow => ({
  module_id: moduleId,
  family_id: familyId,
  user_id: null,
  enabled,
  hidden: false,
});
const userRow = (
  moduleId: string,
  opts: { enabled?: boolean; hidden?: boolean; userId?: string },
): ModuleSettingRow => ({
  module_id: moduleId,
  family_id: null,
  user_id: opts.userId ?? ME,
  enabled: opts.enabled ?? false,
  hidden: opts.hidden ?? false,
});

const ok = (): RequirementResult => ({ ok: true });
const needsChild = (ctx: ModuleContextBase): RequirementResult =>
  ctx.children.length > 0
    ? { ok: true }
    : { ok: false, reasonKey: 'modules.requirement.needsChild' };

type Case = {
  name: string;
  scope: ModuleScope;
  rows: ModuleSettingRow[];
  requirement?: (ctx: ModuleContextBase) => RequirementResult;
  ctx?: Partial<ModuleContextBase>;
  status: 'on' | 'off' | 'hidden' | 'blocked';
};

const child = { id: 'c1', name: 'Robin', birthDate: null, dueDate: null };

const cases: Case[] = [
  // always-on
  { name: 'always-on with no rows', scope: 'always-on', rows: [], status: 'on' },
  {
    name: 'always-on ignores a family row turning it off',
    scope: 'always-on',
    rows: [familyRow('m', false)],
    status: 'on',
  },
  {
    name: 'always-on ignores "hide for me"',
    scope: 'always-on',
    rows: [userRow('m', { hidden: true })],
    status: 'on',
  },
  {
    name: 'always-on ignores a failing requirement',
    scope: 'always-on',
    rows: [],
    requirement: needsChild,
    status: 'on',
  },
  // family scope
  { name: 'family: no rows → off', scope: 'family', rows: [], status: 'off' },
  { name: 'family: enabled row → on', scope: 'family', rows: [familyRow('m', true)], status: 'on' },
  {
    name: 'family: disabled row → off',
    scope: 'family',
    rows: [familyRow('m', false)],
    status: 'off',
  },
  {
    name: 'family: another family’s row does not count',
    scope: 'family',
    rows: [familyRow('m', true, OTHER_FAMILY)],
    status: 'off',
  },
  {
    name: 'family: a row for another module does not count',
    scope: 'family',
    rows: [familyRow('other', true)],
    status: 'off',
  },
  {
    name: 'family: a personal "enabled" row cannot switch a family module on',
    scope: 'family',
    rows: [userRow('m', { enabled: true })],
    status: 'off',
  },
  {
    name: 'family: hidden for me → hidden',
    scope: 'family',
    rows: [familyRow('m', true), userRow('m', { hidden: true })],
    status: 'hidden',
  },
  {
    name: 'family: the partner hiding it does not hide it for me',
    scope: 'family',
    rows: [familyRow('m', true), userRow('m', { hidden: true, userId: PARTNER })],
    status: 'on',
  },
  {
    name: 'family: hidden while off stays off',
    scope: 'family',
    rows: [userRow('m', { hidden: true })],
    status: 'off',
  },
  {
    name: 'family: requirement unmet → blocked',
    scope: 'family',
    rows: [familyRow('m', true)],
    requirement: needsChild,
    status: 'blocked',
  },
  {
    name: 'family: requirement met → on',
    scope: 'family',
    rows: [familyRow('m', true)],
    requirement: needsChild,
    ctx: { children: [child] },
    status: 'on',
  },
  {
    name: 'family: hidden wins over blocked',
    scope: 'family',
    rows: [familyRow('m', true), userRow('m', { hidden: true })],
    requirement: needsChild,
    status: 'hidden',
  },
  {
    name: 'family: a throwing requirement keeps it off',
    scope: 'family',
    rows: [familyRow('m', true)],
    requirement: () => {
      throw new Error('boom');
    },
    status: 'blocked',
  },
  // user scope
  { name: 'user: no rows → off', scope: 'user', rows: [], status: 'off' },
  {
    name: 'user: my enabled row → on',
    scope: 'user',
    rows: [userRow('m', { enabled: true })],
    status: 'on',
  },
  {
    name: 'user: the partner’s row does not switch it on for me',
    scope: 'user',
    rows: [userRow('m', { enabled: true, userId: PARTNER })],
    status: 'off',
  },
  {
    name: 'user: a family row cannot switch a personal module on',
    scope: 'user',
    rows: [familyRow('m', true)],
    status: 'off',
  },
  {
    name: 'user: enabled and hidden → hidden',
    scope: 'user',
    rows: [userRow('m', { enabled: true, hidden: true })],
    status: 'hidden',
  },
  {
    name: 'user: requirement unmet → blocked',
    scope: 'user',
    rows: [userRow('m', { enabled: true })],
    requirement: needsChild,
    status: 'blocked',
  },
  {
    name: 'user: requirement passes → on',
    scope: 'user',
    rows: [userRow('m', { enabled: true })],
    requirement: ok,
    status: 'on',
  },
];

describe('computeModuleStates', () => {
  it.each(cases)('$name', ({ scope, rows, requirement, ctx, status }) => {
    const registry = [manifest('pregnancy', scope, requirement)];
    const renamed = rows.map((row) =>
      row.module_id === 'm' ? { ...row, module_id: 'pregnancy' } : row,
    );
    const [state] = computeModuleStates(renamed, { ...baseCtx, ...ctx }, registry);
    expect(state?.status).toBe(status);
    expect(state?.enabled).toBe(status === 'on');
    expect(computeEnabledModules(renamed, { ...baseCtx, ...ctx }, registry).has('pregnancy')).toBe(
      status === 'on',
    );
  });

  it('reports the requirement reason for a blocked module', () => {
    const [state] = computeModuleStates([familyRow('pregnancy', true)], baseCtx, [
      manifest('pregnancy', 'family', needsChild),
    ]);
    expect(state?.requirement).toEqual({ ok: false, reasonKey: 'modules.requirement.needsChild' });
    expect(state?.switchedOn).toBe(true);
  });

  it('keeps registry order and handles several modules at once', () => {
    const registry = [
      manifest('calendar', 'always-on'),
      manifest('chores', 'family'),
      manifest('cycle', 'user'),
      manifest('infant', 'family', needsChild),
    ];
    const rows = [
      familyRow('chores', true),
      userRow('cycle', { enabled: true }),
      familyRow('infant', true),
    ];
    const states = computeModuleStates(rows, baseCtx, registry);
    expect(states.map((s) => [s.id, s.status])).toEqual([
      ['calendar', 'on'],
      ['chores', 'on'],
      ['cycle', 'on'],
      ['infant', 'blocked'],
    ]);
    expect([...computeEnabledModules(rows, baseCtx, registry)]).toEqual([
      'calendar',
      'chores',
      'cycle',
    ]);
  });
});

// D4: Household split into Chores and Lists. Families that turned on 'household' keep both, with no migration:
// a module with no rows of its own in a scope reads the legacy module's rows in that scope.
type LegacyCase = { name: string; rows: ModuleSettingRow[]; chores: string; lists: string };

const legacyCases: LegacyCase[] = [
  { name: 'household on → both on', rows: [familyRow('household', true)], chores: 'on', lists: 'on' },
  { name: 'household off → both off', rows: [familyRow('household', false)], chores: 'off', lists: 'off' },
  { name: 'no rows at all → both off', rows: [], chores: 'off', lists: 'off' },
  {
    name: 'a new row wins over the legacy one',
    rows: [familyRow('household', true), familyRow('chores', false)],
    chores: 'off',
    lists: 'on',
  },
  {
    name: 'turning one on after household was off',
    rows: [familyRow('household', false), familyRow('lists', true)],
    chores: 'off',
    lists: 'on',
  },
  {
    name: '"hide household for me" hides both',
    rows: [familyRow('household', true), userRow('household', { hidden: true })],
    chores: 'hidden',
    lists: 'hidden',
  },
  {
    name: 'a personal row of its own replaces the legacy personal row',
    rows: [
      familyRow('household', true),
      userRow('household', { hidden: true }),
      userRow('lists', { hidden: false }),
    ],
    chores: 'hidden',
    lists: 'on',
  },
  {
    name: 'the partner hiding household does not hide it for me',
    rows: [familyRow('household', true), userRow('household', { hidden: true, userId: PARTNER })],
    chores: 'on',
    lists: 'on',
  },
  {
    name: 'another family’s household row is ignored',
    rows: [familyRow('household', true, OTHER_FAMILY)],
    chores: 'off',
    lists: 'off',
  },
];

describe('legacy household fallback', () => {
  const registry = [manifest('chores', 'family'), manifest('lists', 'family')];

  it.each(legacyCases)('$name', ({ rows, chores, lists }) => {
    const states = computeModuleStates(rows, baseCtx, registry);
    expect(states.map((s) => s.status)).toEqual([chores, lists]);
  });

  it('ignores rows that are not modules (prefs, unknown ids)', () => {
    const rows = [
      familyRow('chores', true),
      userRow('prefs', { enabled: false }),
      familyRow('household', true),
      familyRow('someday', true),
    ];
    const states = computeModuleStates(rows, baseCtx, [manifest('chores', 'family')]);
    expect(states.map((s) => [s.id, s.status])).toEqual([['chores', 'on']]);
    expect([...computeEnabledModules(rows, baseCtx, [manifest('chores', 'family')])]).toEqual(['chores']);
  });
});
