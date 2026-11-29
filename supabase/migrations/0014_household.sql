-- 0014: the Household module (Phase 5): chores, chore completions, lists and list items. All family scope.
--
-- Conflict rules (execution_plan.md §7):
--   * chores, lists, list_items: field-level PATCH, last upload wins per field. Delete wins (audit_update).
--   * chore_completions: id = uuidv5(chore_id, occurrence_date), computed on the device. Two parents completing
--     the same occurrence offline both upsert the same row, which merges. The first completion is kept.
--   * sort_key: fractional-indexing keys from the device; ties sort by id on the device.
-- Who completed or checked something is always the signed-in caller (like created_by), never what a client
-- sends, so Fair Share (Phase 13) can trust it.

-- Helpers ---------------------------------------------------------------------------------------------------

-- BEFORE INSERT/UPDATE: an assignee must be an active member of the row's family. Checked only when the
-- assignee is set or changed, so a chore still assigned to someone who left can be edited (and reassigned).
-- Server code without a JWT (seed, service role) is trusted.
create or replace function private.check_assignee()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assignee_user_id is not null
     and auth.uid() is not null
     and (tg_op = 'INSERT' or new.assignee_user_id is distinct from old.assignee_user_id)
     and not private.family_has_member(new.family_id, new.assignee_user_id) then
    raise exception 'assignee must be a family member' using errcode = '42501';
  end if;
  return new;
end
$$;

-- BEFORE INSERT/UPDATE on chore_completions. A new or undeleted completion is the caller's; while it stays
-- completed, a second completion (the other parent's offline upsert) keeps the first one's who and when.
create or replace function private.completion_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.deleted_at is null and new.deleted_at is null then
    new.completed_by := old.completed_by;
    new.completed_at := old.completed_at;
  elsif new.deleted_at is null and auth.uid() is not null then
    new.completed_by := auth.uid();
  end if;
  return new;
end
$$;

-- BEFORE INSERT/UPDATE on list_items. Checking stamps the caller; unchecking clears who checked it. Checking
-- an item that is already checked (both parents offline) keeps the first check.
create or replace function private.list_item_checker()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.checked_at is null then
    new.checked_by := null;
  elsif tg_op = 'UPDATE' and old.checked_at is not null then
    new.checked_at := old.checked_at;
    new.checked_by := old.checked_by;
  elsif auth.uid() is not null then
    new.checked_by := auth.uid();
  end if;
  return new;
end
$$;

revoke all on function private.check_assignee() from public;
revoke all on function private.completion_owner() from public;
revoke all on function private.list_item_checker() from public;

-- chores ----------------------------------------------------------------------------------------------------
-- One-off chores have an optional due_date (null = "any time") and no rrule. Repeating chores have rrule +
-- dtstart_local + tzid (R21, §8.6: no DTSTART inside the rule); their occurrences are calendar dates.

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  notes text check (char_length(notes) <= 2000),
  assignee_user_id uuid references auth.users (id) on delete set null,
  effort smallint not null default 1 check (effort between 1 and 3),
  rrule text check (char_length(rrule) <= 500 and rrule !~* '(DTSTART|TZID)'),
  dtstart_local text check (dtstart_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  tzid text check (tzid is null or private.is_valid_timezone(tzid)),
  due_date date,
  sort_key text not null check (char_length(sort_key) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint chores_family_row unique (family_id, id),
  constraint chores_repeat_has_start check (rrule is null or (dtstart_local is not null and tzid is not null)),
  constraint chores_one_date_kind check (rrule is null or due_date is null)
);

comment on table public.chores is 'Synced. Family scope; field-level last-write-wins; soft delete only.';

create index chores_family on public.chores (family_id) where deleted_at is null;

create trigger chores_audit_insert before insert on public.chores
  for each row execute function private.audit_insert();
create trigger chores_audit_update before update on public.chores
  for each row execute function private.audit_update('family_id');
create trigger chores_check_assignee before insert or update on public.chores
  for each row execute function private.check_assignee();

alter table public.chores enable row level security;

revoke all on table public.chores from anon, authenticated;
grant select, insert, update on table public.chores to authenticated;

create policy "chores: members read" on public.chores
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "chores: members insert" on public.chores
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "chores: members update" on public.chores
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- chore_completions -----------------------------------------------------------------------------------------
-- One row per chore occurrence, ever: uncompleting soft-deletes it, completing again undeletes it.

create table public.chore_completions (
  id uuid primary key,
  family_id uuid not null,
  chore_id uuid not null,
  occurrence_date date not null,
  completed_by uuid references auth.users (id) on delete set null,
  completed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  -- The chore must belong to the same family (and the family must exist).
  constraint chore_completions_chore foreign key (family_id, chore_id)
    references public.chores (family_id, id) on delete cascade,
  -- A client that computed a random id instead of the deterministic one is refused (23505), never doubled.
  constraint chore_completions_one_per_occurrence unique (chore_id, occurrence_date)
);

comment on table public.chore_completions is
  'Synced. Family scope; id = uuidv5(chore_id, occurrence_date) so concurrent completions merge.';

create index chore_completions_family on public.chore_completions (family_id, occurrence_date)
  where deleted_at is null;

create trigger chore_completions_audit_insert before insert on public.chore_completions
  for each row execute function private.audit_insert();
create trigger chore_completions_audit_update before update on public.chore_completions
  for each row execute function private.audit_update('family_id', 'chore_id', 'occurrence_date');
create trigger chore_completions_owner before insert or update on public.chore_completions
  for each row execute function private.completion_owner();

alter table public.chore_completions enable row level security;

revoke all on table public.chore_completions from anon, authenticated;
grant select, insert, update on table public.chore_completions to authenticated;

create policy "chore_completions: members read" on public.chore_completions
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "chore_completions: members insert" on public.chore_completions
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "chore_completions: members update" on public.chore_completions
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- lists -----------------------------------------------------------------------------------------------------

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  kind text not null default 'todo' check (kind in ('todo', 'shopping', 'packing')),
  sort_key text not null check (char_length(sort_key) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint lists_family_row unique (family_id, id)
);

comment on table public.lists is 'Synced. Family scope; field-level last-write-wins; soft delete only.';

create index lists_family on public.lists (family_id) where deleted_at is null;

create trigger lists_audit_insert before insert on public.lists
  for each row execute function private.audit_insert();
create trigger lists_audit_update before update on public.lists
  for each row execute function private.audit_update('family_id');

alter table public.lists enable row level security;

revoke all on table public.lists from anon, authenticated;
grant select, insert, update on table public.lists to authenticated;

create policy "lists: members read" on public.lists
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "lists: members insert" on public.lists
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "lists: members update" on public.lists
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- list_items ------------------------------------------------------------------------------------------------

create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  list_id uuid not null,
  text text not null check (char_length(trim(text)) between 1 and 200),
  checked_at timestamptz,
  checked_by uuid references auth.users (id) on delete set null,
  assignee_user_id uuid references auth.users (id) on delete set null,
  sort_key text not null check (char_length(sort_key) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  -- The list must belong to the same family.
  constraint list_items_list foreign key (family_id, list_id)
    references public.lists (family_id, id) on delete cascade
);

comment on table public.list_items is 'Synced. Family scope; field-level last-write-wins; soft delete only.';

create index list_items_list on public.list_items (list_id) where deleted_at is null;

create trigger list_items_audit_insert before insert on public.list_items
  for each row execute function private.audit_insert();
create trigger list_items_audit_update before update on public.list_items
  for each row execute function private.audit_update('family_id', 'list_id');
create trigger list_items_check_assignee before insert or update on public.list_items
  for each row execute function private.check_assignee();
create trigger list_items_checker before insert or update on public.list_items
  for each row execute function private.list_item_checker();

alter table public.list_items enable row level security;

revoke all on table public.list_items from anon, authenticated;
grant select, insert, update on table public.list_items to authenticated;

create policy "list_items: members read" on public.list_items
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "list_items: members insert" on public.list_items
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "list_items: members update" on public.list_items
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- Sync (§6.8): publication + powersync_role, kept in step with powersync/sync-config.yaml and the client lists.

alter publication powersync add table public.chores;
alter publication powersync add table public.chore_completions;
alter publication powersync add table public.lists;
alter publication powersync add table public.list_items;

grant select on table public.chores, public.chore_completions, public.lists, public.list_items to powersync_role;

-- 0011 gives the service role read/write on future tables by default; nothing else to grant.
