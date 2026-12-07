// Per-person preferences (ADR 010): the pinned module, the Home order, and D12's Settings (look, units, week start,
// night look, notifications).
export {
  DEFAULT_NIGHT_LOOK_CHOICE,
  DEFAULT_NOTIFICATIONS,
  mergePrefs,
  nightLookPrefsOf,
  parsePrefs,
  PREFS_MODULE_ID,
  prefsRowId,
  prefsSchema,
  resolvePrefs,
  type NightLookChoice,
  type NotificationPrefs,
  type Prefs,
  type PrefsPatch,
  type ResolvedPrefs,
  type ThemeChoice,
  type VolumeUnit,
  type WeekStart,
  type WeightUnit,
} from './prefs';
export { PrefsContext, PrefsProvider, usePrefs } from './context';
export { useStoredPrefs, writePrefs, type PrefsValue } from './repo';
export {
  flOzToMl,
  formatLength,
  formatVolume,
  formatWeight,
  formatWeightChange,
  gramsToPounds,
  inchesToMm,
  mlToFlOz,
  mmToInches,
  poundsAndOunces,
  poundsToGrams,
  trimNumber,
  type UnitText,
} from './units';
export { useResolvedPrefs, useUnits, type Units } from './useUnits';
