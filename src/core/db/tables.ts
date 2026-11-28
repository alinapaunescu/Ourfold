// The synced core tables. Kept in one list that a test checks against the `powersync` publication (0010),
// the powersync_role grants (0012) and powersync/sync-config.yaml, so they can't drift apart (§6.8).
export const SYNCED_CORE_TABLES = [
  'profiles',
  'families',
  'family_members',
  'children',
  'module_settings',
  'consents',
  'duty_shifts',
] as const;

/** Tables whose local changes are uploaded. Anything else is refused by the connector. */
export const UPLOADABLE_TABLES: ReadonlySet<string> = new Set(SYNCED_CORE_TABLES);
