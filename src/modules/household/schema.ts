// PowerSync client tables of the Household module (migration 0014). Column names match Postgres; types follow
// R20 (booleans INTEGER, dates and timestamps TEXT). PowerSync adds the text `id` column itself.
// The table names are also listed in core/db/tables.ts (SYNCED_MODULE_TABLES); the registry test keeps them equal.
import { column, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const householdTables = {
  chores: new Table(
    {
      family_id: column.text,
      title: column.text,
      notes: column.text,
      assignee_user_id: column.text,
      effort: column.integer,
      rrule: column.text,
      dtstart_local: column.text,
      tzid: column.text,
      due_date: column.text,
      sort_key: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'] } },
  ),
  chore_completions: new Table(
    {
      family_id: column.text,
      chore_id: column.text,
      occurrence_date: column.text,
      completed_by: column.text,
      completed_at: column.text,
      ...audit,
    },
    { indexes: { family_date: ['family_id', 'occurrence_date'], chore: ['chore_id'] } },
  ),
  lists: new Table(
    {
      family_id: column.text,
      name: column.text,
      kind: column.text,
      sort_key: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'] } },
  ),
  list_items: new Table(
    {
      family_id: column.text,
      list_id: column.text,
      text: column.text,
      checked_at: column.text,
      checked_by: column.text,
      assignee_user_id: column.text,
      sort_key: column.text,
      ...audit,
    },
    { indexes: { list: ['list_id'] } },
  ),
};

export const HOUSEHOLD_TABLES = Object.keys(householdTables);
