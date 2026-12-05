// The ONLY file that imports every module (R11). Order matters: it breaks ties on Today and orders the
// "Life stage & modules" list. Each later phase adds its manifest here, and its tables to `moduleTables`
// (their names also go into SYNCED_MODULE_TABLES in core/db/tables.ts; the registry test checks both match).
import type { Table } from '@powersync/react-native';

import type { ModuleRegistry } from '@/core/modules';

import { calendarManifest } from './calendar/manifest';
import { calendarTables } from './calendar/schema';
import { choresManifest } from './chores/manifest';
import { choresTables } from './chores/schema';
import { infantManifest } from './infant/manifest';
import { infantTables } from './infant/schema';
import { listsManifest } from './lists/manifest';
import { listsTables } from './lists/schema';

export const registry: ModuleRegistry = [calendarManifest, infantManifest, choresManifest, listsManifest];

/** PowerSync client tables contributed by modules (each module's schema.ts). */
export const moduleTables: Record<string, Table> = {
  ...calendarTables,
  ...choresTables,
  ...listsTables,
  ...infantTables,
};
