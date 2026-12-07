// Public API of the module system for feature modules and routes.
export { CalendarSourcesProvider, useCalendarItems } from './components/CalendarSourcesProvider';
export {
  useEnabledManifests,
  useEnabledModules,
  useModuleContext,
  useModuleEnabled,
  useModules,
  useModuleState,
  type ModulesValue,
} from './context';
export {
  computeEnabledModules,
  computeModuleState,
  computeModuleStates,
  LEGACY_MODULE_IDS,
  type ModuleSettingRow,
  type ModuleState,
  type ModuleStatus,
} from './enablement';
export { moveHomeRow, pinnedModule, planHomeRows, planPin, visiblePinnedTab, type PinChange } from './home';
export { tabName, useHomeNotice, useOpenModule, usePinning, type Pinning } from './pinning';
export { ModuleRootScreen, type ModuleRootScreenProps } from './shell/ModuleRootScreen';
export { useIsTabRoot } from './shell/pinnedTab';
export { useAppHeader, type AppHeaderOptions } from './shell/useAppHeader';
export { MINUTE_MS, SECOND_MS, useDayPart, useNow, useToday, useTodayOn } from './useNow';
export {
  PRESET_IDS,
  PRESET_MODULES,
  presetChanges,
  type ModuleChange,
  type PresetId,
} from './presets';
export { usePresetStore } from './presetStore';
export type {
  CalendarItem,
  CalendarItemKind,
  CalendarRange,
  CalendarSource,
  ChildSummary,
  HomeRow,
  ModuleCategory,
  ModuleContext,
  ModuleContextBase,
  ModuleId,
  ModuleManifest,
  ModuleNotificationRequest,
  ModuleRegistry,
  ModuleScope,
  PinnedTabRoute,
  QuickAction,
  RequirementResult,
  TodayRank,
  TodayTier,
  TodayWidget,
} from './types';
