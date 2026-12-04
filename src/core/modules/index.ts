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
  type ModuleSettingRow,
  type ModuleState,
  type ModuleStatus,
} from './enablement';
export { MINUTE_MS, SECOND_MS, useNow, useToday, useTodayOn } from './useNow';
export {
  PRESET_IDS,
  PRESET_MODULES,
  presetChanges,
  type ModuleChange,
  type PresetId,
} from './presets';
export type {
  CalendarItem,
  CalendarRange,
  CalendarSource,
  ChildSummary,
  ModuleCategory,
  ModuleContext,
  ModuleContextBase,
  ModuleId,
  ModuleManifest,
  ModuleNotificationRequest,
  ModuleRegistry,
  ModuleScope,
  QuickAction,
  RequirementResult,
  TodayWidget,
} from './types';
