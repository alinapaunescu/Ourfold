// PowerSync client tables of the Infant module (migrations 0016 and 0020). Column names match Postgres; types follow R20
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
  // D10 (migration 0020): notes about a baby. `pinned` is 0/1 (R20); a weight note links its measurement.
  child_notes: new Table(
    {
      family_id: column.text,
      child_id: column.text,
      kind: column.text,
      text: column.text,
      pinned: column.integer,
      measurement_id: column.text,
      edited_by: column.text,
      ...audit,
    },
    { indexes: { child: ['child_id'], measurement: ['measurement_id'] } },
  ),
};

export const INFANT_TABLES = Object.keys(infantTables);
