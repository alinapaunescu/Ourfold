-- 0005: which modules are on, per family (shared) or per user (personal overrides and private modules).
-- Exactly one of family_id / user_id is set (R18).
-- Clients should use a deterministic id (uuidv5 of module_id + scope id) so two parents switching the same
-- module on while offline write the same row instead of colliding on the unique indexes below.

create table public.module_settings (
  id uuid primary key default gen_random_uuid(),
  module_id text not null check (module_id ~ '^[a-z][a-z0-9_]{1,31}$'),
  family_id uuid references public.families (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  hidden boolean not null default false, -- a user hiding a family-enabled module for themselves
  config jsonb not null default '{}'::jsonb
    check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 16384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint module_settings_one_scope check (num_nonnulls(family_id, user_id) = 1)
);

comment on table public.module_settings is 'Synced. Family-scope rows: members. User-scope rows: owner only.';

create unique index module_settings_family_module on public.module_settings (family_id, module_id)
  where family_id is not null and deleted_at is null;
create unique index module_settings_user_module on public.module_settings (user_id, module_id)
  where user_id is not null and deleted_at is null;

create trigger module_settings_audit_insert before insert on public.module_settings
  for each row execute function private.audit_insert();
create trigger module_settings_audit_update before update on public.module_settings
  for each row execute function private.audit_update('family_id', 'user_id');

alter table public.module_settings enable row level security;

revoke all on table public.module_settings from anon, authenticated;
grant select, insert, update on table public.module_settings to authenticated;

create policy "module_settings: read own scope" on public.module_settings
  for select to authenticated
  using (
    (family_id is not null and private.is_family_member(family_id))
    or (user_id is not null and user_id = (select auth.uid()))
  );

create policy "module_settings: insert own scope" on public.module_settings
  for insert to authenticated
  with check (
    (family_id is not null and private.is_family_member(family_id))
    or (user_id is not null and user_id = (select auth.uid()))
  );

create policy "module_settings: update own scope" on public.module_settings
  for update to authenticated
  using (
    (family_id is not null and private.is_family_member(family_id))
    or (user_id is not null and user_id = (select auth.uid()))
  )
  with check (
    (family_id is not null and private.is_family_member(family_id))
    or (user_id is not null and user_id = (select auth.uid()))
  );
