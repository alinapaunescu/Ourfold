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

/**
 * jsonb columns of synced tables. On the device they are TEXT (R20), so an upload must send the parsed value:
 * PostgREST would otherwise store the text as a jsonb *string* (e.g. config "{}" fails the "object" check, 23514).
 * A test checks this list against every jsonb column in the migrations. Modules pass theirs to the connector.
 */
export const JSON_TEXT_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  module_settings: ['config'],
};

/** Tables whose local changes are uploaded. Anything else is refused by the connector. */
export const UPLOADABLE_TABLES: ReadonlySet<string> = new Set(SYNCED_CORE_TABLES);
