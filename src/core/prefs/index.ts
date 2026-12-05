// Per-person preferences (ADR 010): the pinned module, the Home order, and later D12's settings.
export {
  mergePrefs,
  parsePrefs,
  PREFS_MODULE_ID,
  prefsRowId,
  prefsSchema,
  type Prefs,
  type PrefsPatch,
} from './prefs';
export { PrefsContext, PrefsProvider, usePrefs } from './context';
export { useStoredPrefs, writePrefs, type PrefsValue } from './repo';
