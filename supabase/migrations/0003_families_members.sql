-- 0003: families, their members, the membership helpers every family-scoped policy uses, and the
-- online-only membership RPCs (create_family, leave_family, remove_member).
--
-- Clients never insert or delete these rows directly. They may only rename the family / change its home
-- time zone (owner or adult) and change their own member colour. Column-level grants enforce that.

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  home_timezone text not null check (private.is_valid_timezone(home_timezone)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'adult', 'caregiver')),
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid
);

comment on table public.families is 'Synced. Members read; owner/adult may rename. Created via create_family().';
comment on table public.family_members is 'Synced. Members read; own colour editable. Changed only via RPCs.';

-- One active membership per user per family. Leaving soft-deletes the row; re-joining adds a new one.
create unique index family_members_active_member on public.family_members (family_id, user_id)
  where deleted_at is null;
create index family_members_user on public.family_members (user_id) where deleted_at is null;

create trigger families_audit_insert before insert on public.families
  for each row execute function private.audit_insert();
create trigger families_audit_update before update on public.families
  for each row execute function private.audit_update();
create trigger family_members_audit_insert before insert on public.family_members
  for each row execute function private.audit_insert();
create trigger family_members_audit_update before update on public.family_members
  for each row execute function private.audit_update('family_id', 'user_id');

-- ---------------------------------------------------------------------------------------------------
-- Membership helpers. SECURITY DEFINER so they read family_members without triggering its own RLS
-- (the classic recursive-policy pitfall). A deleted family counts as having no members.
-- ---------------------------------------------------------------------------------------------------

create or replace function private.family_role(fid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.family_members m
  join public.families f on f.id = m.family_id
  where m.family_id = fid
    and m.user_id = (select auth.uid())
    and m.deleted_at is null
    and f.deleted_at is null
  limit 1
$$;

create or replace function private.is_family_member(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.family_role(fid) is not null
$$;

-- True when `uid` is an active member of `fid`, and only answered for members of that family.
create or replace function private.family_has_member(fid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_family_member(fid) and exists (
    select 1 from public.family_members m
    where m.family_id = fid and m.user_id = uid and m.deleted_at is null
  )
$$;

-- True when the caller and `uid` share at least one active family.
create or replace function private.shares_family_with(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members mine
    join public.family_members theirs on theirs.family_id = mine.family_id
    join public.families f on f.id = mine.family_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = uid
      and mine.deleted_at is null
      and theirs.deleted_at is null
      and f.deleted_at is null
  )
$$;

revoke all on function private.family_role(uuid) from public;
revoke all on function private.is_family_member(uuid) from public;
revoke all on function private.family_has_member(uuid, uuid) from public;
revoke all on function private.shares_family_with(uuid) from public;
grant execute on function private.family_role(uuid) to authenticated;
grant execute on function private.is_family_member(uuid) to authenticated;
grant execute on function private.family_has_member(uuid, uuid) to authenticated;
grant execute on function private.shares_family_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------------

alter table public.families enable row level security;
alter table public.family_members enable row level security;

revoke all on table public.families from anon, authenticated;
revoke all on table public.family_members from anon, authenticated;
grant select on table public.families to authenticated;
grant update (name, home_timezone) on table public.families to authenticated;
grant select on table public.family_members to authenticated;
grant update (color) on table public.family_members to authenticated;

create policy "families: members read" on public.families
  for select to authenticated
  using (private.is_family_member(id));

create policy "families: owner or adult update" on public.families
  for update to authenticated
  using (private.family_role(id) in ('owner', 'adult'))
  with check (private.family_role(id) in ('owner', 'adult'));

create policy "family_members: members read" on public.family_members
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "family_members: update own colour" on public.family_members
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- Profiles of co-members are readable (0002 only allowed your own).
create policy "profiles: co-members read" on public.profiles
  for select to authenticated
  using (private.shares_family_with(id));

-- ---------------------------------------------------------------------------------------------------
-- Membership RPCs. Errors are raised with a stable message key that src/core/family/api.ts maps.
-- Every RPC locks the family row first so concurrent membership changes are serialised.
-- ---------------------------------------------------------------------------------------------------

create or replace function public.create_family(p_name text, p_home_timezone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean_name text := trim(p_name);
  new_family_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if clean_name is null or char_length(clean_name) not between 1 and 60 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  if not private.is_valid_timezone(p_home_timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;

  insert into public.families (name, home_timezone)
  values (clean_name, p_home_timezone)
  returning id into new_family_id;

  insert into public.family_members (family_id, user_id, role)
  values (new_family_id, uid, 'owner');

  return new_family_id;
end
$$;

create or replace function public.leave_family(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_role text;
  owner_count int;
  other_count int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform 1 from public.families where id = p_family_id and deleted_at is null for update;

  select role into my_role
  from public.family_members
  where family_id = p_family_id and user_id = uid and deleted_at is null;
  if my_role is null then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;

  select count(*) filter (where role = 'owner'), count(*) filter (where user_id <> uid)
  into owner_count, other_count
  from public.family_members
  where family_id = p_family_id and deleted_at is null;

  if my_role = 'owner' and owner_count = 1 and other_count > 0 then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;

  update public.family_members
  set deleted_at = now()
  where family_id = p_family_id and user_id = uid and deleted_at is null;

  -- The last person out closes the family.
  if other_count = 0 then
    update public.families set deleted_at = now() where id = p_family_id;
  end if;
end
$$;

create or replace function public.remove_member(p_family_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_role text;
  owner_count int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_user_id = uid then
    perform public.leave_family(p_family_id);
    return;
  end if;

  perform 1 from public.families where id = p_family_id and deleted_at is null for update;

  if private.family_role(p_family_id) is distinct from 'owner' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select role into target_role
  from public.family_members
  where family_id = p_family_id and user_id = p_user_id and deleted_at is null;
  if target_role is null then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;

  select count(*) into owner_count
  from public.family_members
  where family_id = p_family_id and role = 'owner' and deleted_at is null;
  if target_role = 'owner' and owner_count = 1 then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;

  update public.family_members
  set deleted_at = now()
  where family_id = p_family_id and user_id = p_user_id and deleted_at is null;
end
$$;

revoke all on function public.create_family(text, text) from public, anon;
revoke all on function public.leave_family(uuid) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.leave_family(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
