-- 0001: extensions and shared trigger helpers used by every later migration.
--
-- Internal helpers live in the `private` schema. The Data API only exposes `public`, so nothing here can be
-- called as an RPC. RLS policies and check constraints still run them as the calling role, which is why
-- `authenticated` gets USAGE on the schema and EXECUTE on the few functions policies need.
--
-- gen_random_uuid() is built into Postgres 13+, so no uuid extension is needed.
-- pgcrypto provides gen_random_bytes() for invite codes; Supabase keeps extensions in `extensions`.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- True for IANA zone names Postgres knows (e.g. 'Europe/Bucharest'). Used by check constraints.
create or replace function private.is_valid_timezone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select tz is not null and exists (select 1 from pg_catalog.pg_timezone_names where name = tz)
$$;

revoke all on function private.is_valid_timezone(text) from public;
grant execute on function private.is_valid_timezone(text) to authenticated;

-- BEFORE INSERT on every synced table: the server owns updated_at and who created the row.
-- Server code with no JWT (seed, service role, migrations) may set created_by itself.
create or replace function private.audit_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end
$$;

-- BEFORE UPDATE on every synced table. Trigger arguments name the columns that may never change
-- (the row's scope, e.g. 'family_id'). It also:
--   * keeps id, created_at and created_by as they were,
--   * applies "delete wins" (execution_plan.md §7): while a row stays soft-deleted, other edits are ignored.
--     Clearing deleted_at (undelete) is allowed and applies the edits in the same statement,
--   * stamps updated_at with the server clock.
create or replace function private.audit_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_row jsonb := to_jsonb(old);
  new_row jsonb := to_jsonb(new);
  col text;
begin
  if new.id is distinct from old.id then
    raise exception 'id is immutable' using errcode = '42501';
  end if;

  foreach col in array coalesce(tg_argv, '{}'::text[]) loop -- tg_argv is null when no columns are listed
    if (new_row -> col) is distinct from (old_row -> col) then
      raise exception '% is immutable', col using errcode = '42501';
    end if;
  end loop;

  if old.deleted_at is not null and new.deleted_at is not null then
    return old; -- delete wins: nothing changes, not even updated_at
  end if;

  new.created_at := old.created_at;
  new.created_by := old.created_by;
  new.updated_at := now();
  return new;
end
$$;

-- Tables that are not synced and have no created_by (push tokens) only need updated_at.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

revoke all on function private.audit_insert() from public;
revoke all on function private.audit_update() from public;
revoke all on function private.set_updated_at() from public;
