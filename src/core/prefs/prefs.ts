// Per-person preferences (ADR 010): one user-scope module_settings row with module_id 'prefs', which syncs only to
// its owner (the user_private stream). It is not a module: enablement, Home and Settings › Modules skip it.
// Pure parts (schema, merge, row id) live here so they can be tested without a database.
import { z } from 'zod';

import { stableId } from '@/core/sync';

export const PREFS_MODULE_ID = 'prefs';

/**
 * The config. Module ids are plain strings here (core/modules interprets them), so this folder doesn't depend on
 * the module system. `pinned`: undefined = never chosen (the default pin applies), null = nothing pinned.
 * Later D-phases add keys; unknown keys from a newer app version are kept when writing.
 */
export const prefsSchema = z
  .object({
    pinned: z.string().nullable().optional(),
    homeOrder: z.array(z.string()).optional(),
  })
  .passthrough();

export type Prefs = z.infer<typeof prefsSchema>;
export type PrefsPatch = Partial<Pick<Prefs, 'pinned' | 'homeOrder'>>;

/** Reads a stored config; anything unreadable counts as "nothing chosen yet" rather than breaking the app. */
export function parsePrefs(config: string | null | undefined): Prefs {
  if (!config) return {};
  try {
    const parsed = prefsSchema.safeParse(JSON.parse(config));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** The config after a patch: the patched keys replace the old values, every other key is kept. */
export function mergePrefs(current: Prefs, patch: PrefsPatch): Prefs {
  return { ...current, ...patch };
}

/** Same formula as every other user-scope module_settings row, so two devices creating it offline merge. */
export function prefsRowId(userId: string): string {
  return stableId('module_settings', 'user', userId, PREFS_MODULE_ID);
}
