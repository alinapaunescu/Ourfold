// PowerSync client tables of the Lists module (migration 0014). Column names match Postgres; types follow R20
// (timestamps TEXT). PowerSync adds the text `id` column itself.
// The table names are also listed in core/db/tables.ts (SYNCED_MODULE_TABLES); the registry test keeps them equal.
import { column, Table } from '@powersync/react-native';

const audit = {
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
  created_by: column.text,
};

export const listsTables = {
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

export const LISTS_TABLES = Object.keys(listsTables);
