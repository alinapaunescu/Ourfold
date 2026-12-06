// The synced tables. Kept in lists that a test checks against the `powersync` publication (0010),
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
 * Synced tables that feature modules define (each module's schema.ts, collected in src/modules/registry.ts).
 * Only the names live here, so core never imports a module (R11); the registry test checks they match.
 */
export const SYNCED_MODULE_TABLES = [
  // chores and lists (migration 0014)
  'chores',
  'chore_completions',
  'lists',
  'list_items',
  // calendar (migration 0015)
  'calendar_events',
  'calendar_event_overrides',
  // infant (migration 0016)
  'care_events',
  'growth_measurements',
  // infant notes (migration 0020)
  'child_notes',
] as const;

/** Every synced table. A test checks it against the publication, the grants and the Sync Streams (§6.8). */
export const SYNCED_TABLES: readonly string[] = [...SYNCED_CORE_TABLES, ...SYNCED_MODULE_TABLES];

/**
 * jsonb columns of synced tables. On the device they are TEXT (R20), so an upload must send the parsed value:
 * PostgREST would otherwise store the text as a jsonb *string* (e.g. config "{}" fails the "object" check, 23514).
 * A test checks this list against every jsonb column of a synced table in the migrations (modules' tables too).
 */
export const JSON_TEXT_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  module_settings: ['config'],
  chores: ['reminders'],
  calendar_events: ['attendee_user_ids', 'reminders'],
  calendar_event_overrides: ['attendee_user_ids'],
  care_events: ['data'],
};

/** Tables whose local changes are uploaded. Anything else is refused by the connector. */
export const UPLOADABLE_TABLES: ReadonlySet<string> = new Set(SYNCED_TABLES);
