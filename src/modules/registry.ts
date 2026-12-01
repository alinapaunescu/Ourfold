// The ONLY file that imports every module (R11). Order matters: it breaks ties on Today and orders the
// "Life stage & modules" list. Each later phase adds its manifest here, and its tables to `moduleTables`
// (their names also go into SYNCED_MODULE_TABLES in core/db/tables.ts; the registry test checks both match).
import type { Table } from '@powersync/react-native';

import type { ModuleRegistry } from '@/core/modules';

import { calendarManifest } from './calendar/manifest';
import { calendarTables } from './calendar/schema';
import { householdManifest } from './household/manifest';
import { householdTables } from './household/schema';
import { infantManifest } from './infant/manifest';
import { infantTables } from './infant/schema';

export const registry: ModuleRegistry = [calendarManifest, householdManifest, infantManifest];

/** PowerSync client tables contributed by modules (each module's schema.ts). */
export const moduleTables: Record<string, Table> = { ...calendarTables, ...householdTables, ...infantTables };
