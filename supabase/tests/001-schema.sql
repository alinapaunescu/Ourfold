-- Schema-wide guarantees that every later migration must keep.
begin;
select plan(13);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table in public has row level security enabled'
);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
            or has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE')) $$,
  'signed-out clients (anon) have no privileges on any public table'
);

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') $$,
  'signed-out clients (anon) cannot call any public function'
);

select ok(
  not has_schema_privilege('anon', 'private', 'usage'),
  'signed-out clients cannot use the private helper schema'
);

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and p.prosecdef
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') $$,
  'every SECURITY DEFINER function pins its search_path'
);

select set_eq(
  $$ select tablename::text from pg_publication_tables where pubname = 'powersync' $$,
  array['profiles', 'families', 'family_members', 'children', 'module_settings', 'consents', 'duty_shifts',
        'chores', 'chore_completions', 'lists', 'list_items', 'calendar_events', 'calendar_event_overrides',
        'care_events', 'growth_measurements', 'child_notes'],
  'the powersync publication lists exactly the synced tables'
);

select is_empty(
  $$ select t.tablename from pg_publication_tables t
     cross join (values ('id'), ('created_at'), ('updated_at'), ('deleted_at'), ('created_by')) as c (col)
     where t.pubname = 'powersync'
       and not exists (select 1 from information_schema.columns ic
                       where ic.table_schema = 'public' and ic.table_name = t.tablename
                         and ic.column_name = c.col) $$,
  'every synced table has id, created_at, updated_at, deleted_at and created_by (R18)'
);

select ok(
  not has_table_privilege('authenticated', 'public.family_invites', 'select')
  and not has_table_privilege('authenticated', 'public.invite_attempts', 'select'),
  'signed-in clients cannot read invites or invite attempts directly'
);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'push_tokens'
       and has_table_privilege('authenticated', c.oid, 'DELETE, TRUNCATE') $$,
  'clients can hard-delete nothing except their own push tokens (R19)'
);

select set_eq(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and has_table_privilege('powersync_role', c.oid, 'SELECT') $$,
  $$ select tablename::text from pg_publication_tables where pubname = 'powersync' $$,
  'powersync_role can read exactly the tables in the powersync publication'
);

select ok(
  (select rolreplication and rolbypassrls from pg_roles where rolname = 'powersync_role')
  and not has_table_privilege('powersync_role', 'public.children', 'INSERT, UPDATE, DELETE'),
  'powersync_role can replicate but never write'
);

-- A table a future migration forgets to grant must be closed to clients, as on the hosted project.
create table public.zz_privilege_probe (id int primary key);
select ok(
  not has_table_privilege('anon', 'public.zz_privilege_probe', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
  and not has_table_privilege('authenticated', 'public.zz_privilege_probe', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE'),
  'new tables get no client privileges unless a migration grants them'
);
select ok(
  has_table_privilege('service_role', 'public.children', 'SELECT, INSERT, UPDATE, DELETE')
  and has_table_privilege('service_role', 'public.zz_privilege_probe', 'SELECT')
  and not has_table_privilege('service_role', 'public.children', 'TRUNCATE'),
  'the service role can read and write tables (existing and new) but not truncate them'
);

select * from finish();
rollback;
