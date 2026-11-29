// The adaptive tab shell: all five tabs are always declared; Track and Home are hidden with href: null.
import { render } from '@testing-library/react-native';

import { i18n } from '@/core/i18n';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { ModulesContext, type ModulesValue } from '../context';
import { computeModuleStates, type ModuleSettingRow } from '../enablement';
import AppTabs from '../shell/AppTabs';
import type { ModuleId, ModuleManifest } from '../types';

type ScreenProps = { name: string; options: { title?: string; href?: null } };
// Test-only strings for the example module these tests register (kept out of en.json).
i18n.addResourceBundle(
  'en',
  'translation',
  { test: { name: 'Test module', description: 'A module for tests.', quickAction: 'Test action' } },
  true,
  true,
);

const mockScreens: ScreenProps[] = [];
jest.mock('expo-router', () => {
  function Tabs({ children }: { children: unknown }) {
    return children;
  }
  Tabs.Screen = function Screen(props: ScreenProps) {
    mockScreens.push(props);
    return null;
  };
  return { Tabs, useRouter: () => ({ push: jest.fn() }) };
});
jest.mock('@/core/db/SyncStatusBadge', () => ({ SyncStatusBadge: () => null }));

const Dummy = () => null;

function manifest(id: ModuleId, extra: Partial<ModuleManifest> = {}): ModuleManifest {
  return {
    id,
    nameKey: 'test.name',
    descriptionKey: 'test.description',
    icon: 'pregnancy',
    category: 'life-stage',
    scope: 'family',
    routeGroup: `/${id}`,
    tables: [],
    sensitive: false,
    ...extra,
  };
}

const on = (moduleId: string): ModuleSettingRow => ({
  module_id: moduleId,
  family_id: 'f',
  user_id: null,
  enabled: true,
  hidden: false,
});

async function renderTabs(registry: ModuleManifest[], rows: ModuleSettingRow[]) {
  mockScreens.length = 0;
  const base = {
    userId: 'u',
    familyId: 'f',
    children: [],
    clock: new FixedClock(instant('2027-03-14T10:00:00Z')),
    timeZone: timeZoneId('UTC'),
  };
  const states = computeModuleStates(rows, base, registry);
  const enabled = new Set(states.filter((s) => s.enabled).map((s) => s.id));
  const value: ModulesValue = {
    registry,
    states,
    enabled,
    enabledManifests: registry.filter((m) => enabled.has(m.id)),
    ctx: { ...base, enabledModules: enabled },
    isLoading: false,
    writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
  };
  await render(
    <ModulesContext.Provider value={value}>
      <AppTabs />
    </ModulesContext.Provider>,
  );
  return Object.fromEntries(mockScreens.map((s) => [s.name, s.options]));
}

it('declares all five tabs and hides Track and Home when nothing needs them', async () => {
  const tabs = await renderTabs([manifest('pregnancy')], [on('pregnancy')]);
  expect(Object.keys(tabs)).toEqual(['today', 'calendar', 'track', 'home', 'family']);
  expect(tabs.track?.href).toBeNull();
  expect(tabs.home?.href).toBeNull();
  expect('href' in (tabs.today ?? {})).toBe(false);
});

it('one Track panel: the tab takes the module’s name', async () => {
  const tabs = await renderTabs(
    [manifest('pregnancy', { trackHub: { order: 1, Panel: Dummy } })],
    [on('pregnancy')],
  );
  expect('href' in (tabs.track ?? {})).toBe(false);
  expect(tabs.track?.title).toBe('Test module');
});

it('several Track panels: the generic Track tab', async () => {
  const tabs = await renderTabs(
    [
      manifest('pregnancy', { trackHub: { order: 1, Panel: Dummy } }),
      manifest('infant', { trackHub: { order: 2, Panel: Dummy } }),
    ],
    [on('pregnancy'), on('infant')],
  );
  expect(tabs.track?.title).toBe('Track');
});

it('Home appears while Household is on', async () => {
  const tabs = await renderTabs([manifest('household')], [on('household')]);
  expect('href' in (tabs.home ?? {})).toBe(false);
});
