// ModulesProvider: enablement follows module_settings live (no restart), lifecycle hooks and events fire on
// changes only, and a preset picked in onboarding is applied once the family is here.
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import '@/core/i18n';
import { useAuthStore } from '@/core/auth/store';
import { events } from '@/core/events';

import { useEnabledModules, useModuleEnabled } from '../context';
import type { ModuleSettingRow } from '../enablement';
import { ModulesProvider } from '../ModulesProvider';
import { usePresetStore } from '../presetStore';
import type { ModuleManifest } from '../types';

jest.mock('@/core/auth/supabase', () => ({ getSupabase: jest.fn() }));

let mockRows: ModuleSettingRow[] = [];
const mockWrites = {
  setEnabled: jest.fn(async () => undefined),
  setHiddenForMe: jest.fn(async () => undefined),
  applyChanges: jest.fn(async () => undefined),
};
jest.mock('../repo', () => ({
  useModuleSettingRows: () => ({ rows: mockRows, isLoading: false }),
  useModuleWrites: () => mockWrites,
}));
jest.mock('@/core/family/repo', () => ({
  useActiveFamily: () => ({
    family: { id: 'family-1', name: 'F', home_timezone: 'UTC', role: 'owner' },
    isLoading: false,
  }),
  useChildren: () => ({ rows: [], isLoading: false, error: undefined }),
}));

const onEnable = jest.fn(async () => undefined);
const onDisable = jest.fn(async () => undefined);
const pregnancy: ModuleManifest = {
  id: 'pregnancy',
  nameKey: 'test.name',
  descriptionKey: 'test.description',
  icon: 'pregnancy',
  category: 'collaboration',
  scope: 'family',
  routeGroup: '/pregnancy',
  onEnable,
  onDisable,
  tables: [],
  sensitive: false,
};
const calendar: ModuleManifest = {
  ...pregnancy,
  id: 'calendar',
  scope: 'always-on',
  routeGroup: '/calendar',
};
const registry = [calendar, pregnancy];

function Probe() {
  const enabled = useEnabledModules();
  const pregnancyOn = useModuleEnabled('pregnancy');
  return <Text testID="probe">{`${[...enabled].join(',')}|${pregnancyOn ? 'on' : 'off'}`}</Text>;
}

const pregnancyRow = (enabled: boolean): ModuleSettingRow => ({
  module_id: 'pregnancy',
  family_id: 'family-1',
  user_id: null,
  enabled,
  hidden: false,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRows = [];
  usePresetStore.setState({ pendingPreset: null });
  useAuthStore.setState({ status: 'signedIn', userId: 'user-1', pendingEmail: null });
});

it('follows module_settings live and runs lifecycle hooks only on changes', async () => {
  const seen: string[] = [];
  const offEnabled = events.on('module.enabled', (e) => seen.push(`on:${e.moduleId}`));
  const offDisabled = events.on('module.disabled', (e) => seen.push(`off:${e.moduleId}`));

  const tree = () => (
    <ModulesProvider registry={registry}>
      <Probe />
    </ModulesProvider>
  );
  const view = await render(tree());
  expect(screen.getByTestId('probe').props.children).toBe('calendar|off');
  expect(onEnable).not.toHaveBeenCalled();

  // The partner switches the module on: the row syncs in, the provider re-renders.
  mockRows = [pregnancyRow(true)];
  await act(async () => {
    await view.rerender(tree());
  });
  expect(screen.getByTestId('probe').props.children).toBe('calendar,pregnancy|on');
  expect(onEnable).toHaveBeenCalledTimes(1);

  mockRows = [pregnancyRow(false)];
  await act(async () => {
    await view.rerender(tree());
  });
  expect(screen.getByTestId('probe').props.children).toBe('calendar|off');
  expect(onDisable).toHaveBeenCalledTimes(1);
  expect(seen).toEqual(['on:pregnancy', 'off:pregnancy']);
  offEnabled();
  offDisabled();
});

it('applies the onboarding preset once the family is there', async () => {
  usePresetStore.setState({ pendingPreset: 'newBaby' });
  await render(
    <ModulesProvider registry={registry}>
      <Probe />
    </ModulesProvider>,
  );
  expect(mockWrites.applyChanges).toHaveBeenCalledWith([
    { moduleId: 'pregnancy', scope: 'family', enabled: false },
  ]);
  expect(usePresetStore.getState().pendingPreset).toBeNull();
});
