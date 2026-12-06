// PowerSync client tables of the Infant module (migration 0016). Column names match Postgres; types follow R20
// (JSON and timestamps TEXT, numbers INTEGER). PowerSync adds the text `id` column itself.
// The table names are also listed in core/db/tables.ts (SYNCED_MODULE_TABLES); the registry test keeps them equal.
import { column, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const infantTables = {
  care_events: new Table(
    {
      family_id: column.text,
      child_id: column.text,
      type: column.text,
      started_at: column.text,
      ended_at: column.text,
      logged_tz: column.text,
      data: column.text,
      logged_by: column.text,
      edited_at: column.text,
      stopped_by: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'], child: ['child_id'] } },
  ),
  growth_measurements: new Table(
    {
      family_id: column.text,
      child_id: column.text,
      measured_on: column.text,
      weight_g: column.integer,
      length_mm: column.integer,
      head_mm: column.integer,
      ...audit,
    },
    { indexes: { child: ['child_id'] } },
  ),
};

export const INFANT_TABLES = Object.keys(infantTables);
