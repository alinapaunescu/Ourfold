// PowerSync client tables of the Calendar module (migration 0015). Column names match Postgres; types follow
// R20 (booleans INTEGER 0/1, dates, timestamps and jsonb as TEXT). PowerSync adds the text `id` column itself.
// The table names are also listed in core/db/tables.ts (SYNCED_MODULE_TABLES); the registry test keeps them equal.
import { column, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const calendarTables = {
  calendar_events: new Table(
    {
      family_id: column.text,
      source_module: column.text,
      title: column.text,
      notes: column.text,
      location: column.text,
      all_day: column.integer,
      start_date: column.text,
      end_date: column.text,
      dtstart_local: column.text,
      dtend_local: column.text,
      tzid: column.text,
      rrule: column.text,
      attendee_user_ids: column.text,
      child_id: column.text,
      color: column.text,
      reminder_minutes: column.integer,
      // D7 (migration 0018): "Whole family" (0/1) and up to two reminders (JSON).
      whole_family: column.integer,
      reminders: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'] } },
  ),
  calendar_event_overrides: new Table(
    {
      family_id: column.text,
      event_id: column.text,
      original_occurrence: column.text,
      cancelled: column.integer,
      title: column.text,
      notes: column.text,
      location: column.text,
      start_date: column.text,
      end_date: column.text,
      dtstart_local: column.text,
      dtend_local: column.text,
      attendee_user_ids: column.text,
      ...audit,
    },
    { indexes: { event: ['event_id'], family: ['family_id'] } },
  ),
};

export const CALENDAR_TABLES = Object.keys(calendarTables);
