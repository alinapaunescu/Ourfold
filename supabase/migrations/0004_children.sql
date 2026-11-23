-- 0004: children. Family scope. Rows are created on the client (offline) with a client-generated id.
-- Children are the subjects of data, never users.

create table public.children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  birth_date date, -- null before birth
  due_date date, -- drives corrected age; may be unknown for older children
  birth_tz text check (birth_tz is null or private.is_valid_timezone(birth_tz)),
  sex text check (sex in ('female', 'male')), -- optional; only used for growth-chart references
  photo_path text check (char_length(photo_path) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint children_has_a_date check (birth_date is not null or due_date is not null)
);

comment on table public.children is 'Synced. Family scope: members read and write; soft delete only.';

create index children_family on public.children (family_id) where deleted_at is null;

create trigger children_audit_insert before insert on public.children
  for each row execute function private.audit_insert();
create trigger children_audit_update before update on public.children
  for each row execute function private.audit_update('family_id');

alter table public.children enable row level security;

revoke all on table public.children from anon, authenticated;
grant select, insert, update on table public.children to authenticated;

create policy "children: members read" on public.children
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "children: members insert" on public.children
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "children: members update" on public.children
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));
