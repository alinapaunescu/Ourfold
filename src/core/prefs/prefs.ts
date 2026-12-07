// Per-person preferences (ADR 010): one user-scope module_settings row with module_id 'prefs', which syncs only to
// its owner (the user_private stream). It is not a module: enablement, Home and Settings › Modules skip it.
// Pure parts (schema, merge, row id, defaults) live here so they can be tested without a database.
// D12 adds the Settings keys: look, units, week start, night look and notifications. Each key is read on its own
// and falls back to its default, so a bad value in one never resets the others.
import { z } from 'zod';

import { stableId } from '@/core/sync';
import { DEFAULT_NIGHT_LOOK, parseWallTime, type NightLookPrefs, type WallTime } from '@/core/time';

export const PREFS_MODULE_ID = 'prefs';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const nightLookSchema = z.object({
  /** 'window': every night from `from` until `to` (this phone's family zone); 'off': only by hand. */
  mode: z.enum(['window', 'off']),
  from: z.string().regex(HHMM),
  to: z.string().regex(HHMM),
});

const notificationsSchema = z.object({
  /** Tasks someone else gave you, with the reminders they set. */
  tasks: z.boolean(),
  /** Your own reminders (your tasks and events). */
  reminders: z.boolean(),
  /** When a night shift passes to you (Phase 12). */
  handoverBrief: z.boolean(),
  /** When the other parent logs for the baby (off by default: logs sync quietly). */
  partnerLogs: z.boolean(),
  /** Every notification reads "You have an update in Ourfold" (cycle and pregnancy always do, R33). */
  hideDetails: z.boolean(),
});

/**
 * The config. Module ids are plain strings here (core/modules interprets them), so this folder doesn't depend on
 * the module system. `pinned`: undefined = never chosen (the default pin applies), null = nothing pinned.
 * Unknown keys from a newer app version are kept when writing.
 */
export const prefsSchema = z
  .object({
    pinned: z.string().nullable().optional().catch(undefined),
    homeOrder: z.array(z.string()).optional().catch(undefined),
    theme: z.enum(['system', 'light', 'dark']).optional().catch(undefined),
    /** Display only: stored weights and lengths stay grams and millimetres. */
    weightUnit: z.enum(['kg', 'lb']).optional().catch(undefined),
    /** Display only: stored volumes stay millilitres. */
    volumeUnit: z.enum(['ml', 'oz']).optional().catch(undefined),
    weekStart: z.enum(['mon', 'sun']).optional().catch(undefined),
    nightLook: nightLookSchema.optional().catch(undefined),
    notifications: notificationsSchema.partial().optional().catch(undefined),
  })
  .passthrough();

export type Prefs = z.infer<typeof prefsSchema>;
export type PrefsPatch = Partial<
  Pick<
    Prefs,
    'pinned' | 'homeOrder' | 'theme' | 'weightUnit' | 'volumeUnit' | 'weekStart' | 'nightLook' | 'notifications'
  >
>;

export type ThemeChoice = NonNullable<Prefs['theme']>;
export type WeightUnit = NonNullable<Prefs['weightUnit']>;
export type VolumeUnit = NonNullable<Prefs['volumeUnit']>;
export type WeekStart = NonNullable<Prefs['weekStart']>;
export type NightLookChoice = z.infer<typeof nightLookSchema>;
export type NotificationPrefs = z.infer<typeof notificationsSchema>;

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  tasks: true,
  reminders: true,
  handoverBrief: true,
  partnerLogs: false,
  hideDetails: false,
};

export const DEFAULT_NIGHT_LOOK_CHOICE: NightLookChoice = {
  mode: 'window',
  from: DEFAULT_NIGHT_LOOK.window?.from ?? '22:00',
  to: DEFAULT_NIGHT_LOOK.window?.to ?? '06:00',
};

/** Every Settings preference with its default filled in. */
export interface ResolvedPrefs {
  theme: ThemeChoice;
  weightUnit: WeightUnit;
  volumeUnit: VolumeUnit;
  weekStart: WeekStart;
  nightLook: NightLookChoice;
  notifications: NotificationPrefs;
}

function resolveNotifications(stored: Prefs['notifications']): NotificationPrefs {
  const keys = Object.keys(DEFAULT_NOTIFICATIONS) as (keyof NotificationPrefs)[];
  return Object.fromEntries(keys.map((key) => [key, stored?.[key] ?? DEFAULT_NOTIFICATIONS[key]])) as NotificationPrefs;
}

export function resolvePrefs(prefs: Prefs): ResolvedPrefs {
  return {
    theme: prefs.theme ?? 'system',
    weightUnit: prefs.weightUnit ?? 'kg',
    volumeUnit: prefs.volumeUnit ?? 'ml',
    weekStart: prefs.weekStart ?? 'mon',
    nightLook: prefs.nightLook ?? DEFAULT_NIGHT_LOOK_CHOICE,
    notifications: resolveNotifications(prefs.notifications),
  };
}

/** The night look choice as `shouldShowNightLook` reads it. */
export function nightLookPrefsOf(choice: NightLookChoice): NightLookPrefs {
  const from = parseWallTime(choice.from);
  const to = parseWallTime(choice.to);
  if (choice.mode === 'off' || from === null || to === null) return { window: null };
  return { window: { from: from as WallTime, to: to as WallTime } };
}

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
