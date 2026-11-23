-- 0002: one profile per auth user, created automatically on sign-up.
-- Scope: the user themselves. Co-members of a family can read it (policy added in 0003, once
-- family_members exists).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 50),
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  avatar_path text check (char_length(avatar_path) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid
);

comment on table public.profiles is 'Synced. Self + family co-members read; only the owner writes.';

create trigger profiles_audit_insert before insert on public.profiles
  for each row execute function private.audit_insert();
create trigger profiles_audit_update before update on public.profiles
  for each row execute function private.audit_update();

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: insert own" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Create the profile when Supabase Auth creates the user. Apple and Google send the name in the user
-- metadata on first sign-in only, so it is copied here (trimmed to the column limit).
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, created_by)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    ), 50),
    new.id
  )
  on conflict (id) do nothing;
  return new;
end
$$;

revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();
