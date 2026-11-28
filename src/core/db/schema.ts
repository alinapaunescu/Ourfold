// Client-side (SQLite) schema for the core tables. Column names match Postgres exactly; types follow R20:
// booleans are INTEGER 0/1, JSON and timestamps are TEXT. PowerSync adds the text `id` column itself.
// Module tables are added in Phase 4 through src/modules/registry.ts (passed into buildAppSchema).
import { column, Schema, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const coreTables = {
  profiles: new Table({
    display_name: column.text,
    color: column.text,
    avatar_path: column.text,
    ...audit,
  }),
  families: new Table({
    name: column.text,
    home_timezone: column.text,
    ...audit,
  }),
  family_members: new Table(
    {
      family_id: column.text,
      user_id: column.text,
      role: column.text,
      color: column.text,
      joined_at: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'], user: ['user_id'] } },
  ),
  children: new Table(
    {
      family_id: column.text,
      name: column.text,
      birth_date: column.text,
      due_date: column.text,
      birth_tz: column.text,
      sex: column.text,
      photo_path: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'] } },
  ),
  module_settings: new Table(
    {
      module_id: column.text,
      family_id: column.text,
      user_id: column.text,
      enabled: column.integer,
      hidden: column.integer,
      config: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'], user: ['user_id'] } },
  ),
  consents: new Table(
    {
      user_id: column.text,
      kind: column.text,
      granted_at: column.text,
      revoked_at: column.text,
      policy_version: column.text,
      ...audit,
    },
    { indexes: { user: ['user_id'] } },
  ),
  duty_shifts: new Table(
    {
      family_id: column.text,
      user_id: column.text,
      starts_at: column.text,
      ends_at: column.text,
      recurrence: column.text,
      tzid: column.text,
      ...audit,
    },
    { indexes: { family: ['family_id'] } },
  ),
  /** Device-only log of uploads the server rejected for good (§7). Never uploaded. */
  sync_errors: new Table(
    {
      table_name: column.text,
      row_id: column.text,
      op: column.text,
      code: column.text,
      message: column.text,
      op_data: column.text,
      created_at: column.text,
    },
    { localOnly: true },
  ),
};

export function buildAppSchema(moduleTables: Record<string, Table> = {}): Schema {
  return new Schema({ ...coreTables, ...moduleTables });
}
