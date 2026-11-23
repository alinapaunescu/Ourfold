-- Test helpers for the pgTAP suite. Runs first (files run in name order) and is not rolled back, so the
-- `tests` schema persists in the LOCAL database only. It is never part of a migration.

create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Create an auth user with a fixed id. The on_auth_user_created trigger gives them a profile.
create or replace function tests.create_user(p_id uuid, p_email text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
          jsonb_build_object('full_name', p_name), now(), now());
  return p_id;
end
$$;

-- Act as a signed-in user for the rest of the transaction (what PostgREST does with a JWT).
create or replace function tests.authenticate_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end
$$;

-- Act as a signed-out client.
create or replace function tests.authenticate_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
end
$$;

-- Run a statement as the current role and return how many rows it touched. RLS hides rows from UPDATE
-- and DELETE silently, so "0 rows" is how a denied update shows up.
create or replace function tests.rows_affected(p_sql text)
returns int
language plpgsql
as $$
declare
  n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end
$$;

grant execute on all functions in schema tests to anon, authenticated;

select plan(1);
select ok(true, 'test helpers installed');
select * from finish();
