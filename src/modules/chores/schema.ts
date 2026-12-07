// PowerSync client tables of the Chores module (migration 0014; the Lists module has the other two). Column names match Postgres; types follow
// R20 (booleans INTEGER, dates and timestamps TEXT). PowerSync adds the text `id` column itself.
// The table names are also listed in core/db/tables.ts (SYNCED_MODULE_TABLES); the registry test keeps them equal.
import { column, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const choresTables = {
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
      // D7 (migration 0018): who gave it, its reminders (JSON), the creator's switches, a due time, a baby.
      assigned_by: column.text,
      reminders: column.text,
      notify_when_done: column.integer,
      notify_if_not_done_by: column.text,
      due_time: column.text,
      child_id: column.text,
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
      // D11 (migration 0021): 1 = "Skip this time" (moved on, no credit). Rows synced before 0021 read null (= 0).
      skipped: column.integer,
      ...audit,
    },
    { indexes: { family_date: ['family_id', 'occurrence_date'], chore: ['chore_id'] } },
  ),
};

export const CHORES_TABLES = Object.keys(choresTables);
