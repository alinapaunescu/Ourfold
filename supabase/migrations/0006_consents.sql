-- 0006: consent records (health-data processing, cycle sync, ...). User scope: only the user sees them.
-- A consent is a record of what was agreed and when, so after insert only revoked_at (once, null → time)
-- and deleted_at may change. Granting again after a revoke inserts a new row.

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z][a-z0-9_]{1,39}$'), -- e.g. health_data, cycle_sync
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  policy_version text not null check (char_length(policy_version) between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid
);

comment on table public.consents is 'Synced (user_private bucket). Owner only. Effectively append-only.';

create index consents_user on public.consents (user_id) where deleted_at is null;

create or replace function private.consents_keep_record()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.kind := old.kind;
  new.granted_at := old.granted_at;
  new.policy_version := old.policy_version;
  if old.revoked_at is not null then
    new.revoked_at := old.revoked_at; -- a revoke is permanent
  end if;
  return new;
end
$$;

revoke all on function private.consents_keep_record() from public;

-- Trigger names fire in alphabetical order: keep the record first, then the shared audit rules.
create trigger consents_audit_insert before insert on public.consents
  for each row execute function private.audit_insert();
create trigger consents_a_keep_record before update on public.consents
  for each row execute function private.consents_keep_record();
create trigger consents_audit_update before update on public.consents
  for each row execute function private.audit_update('user_id');

alter table public.consents enable row level security;

revoke all on table public.consents from anon, authenticated;
grant select, insert, update on table public.consents to authenticated;

create policy "consents: read own" on public.consents
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "consents: insert own" on public.consents
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "consents: update own" on public.consents
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
