// The ONLY file that imports every module (R11). Order matters: it breaks ties on Today and orders the
// "Life stage & modules" list. Each later phase adds its manifest here, and its tables to `moduleTables`.
import type { Table } from '@powersync/react-native';

import type { ModuleRegistry } from '@/core/modules';

import { calendarManifest } from './calendar/manifest';

export const registry: ModuleRegistry = [calendarManifest];

/** PowerSync client tables contributed by modules (each module's schema.ts). */
export const moduleTables: Record<string, Table> = {};
