-- 0020: notes about a baby (D10, docs/design/ourfold-baby.html "Notes"). Family scope, shared by both parents,
-- editable, pinnable, soft delete only.
--
-- * kind: weight | health | feeding | sleep | other. A weight note writes one growth_measurements row in the same
--   transaction on the device and links to it with measurement_id, so Growth and Notes show the same record.
--   The link must point at a measurement of the same family and child.
-- * text: up to 2,000 characters. It may be empty only on the device's say-so for a weight note (the numbers are
--   the note); the app blocks an empty note of any other kind.
-- * edited_by is stamped by the server, like care_events.logged_by: an insert has no editor, and an update that
--   writes edited_by records the signed-in caller, whatever the device sent. Pinning doesn't write it.
-- * Conflicts (§7): field-level last write wins; delete wins (audit_update); no client hard delete (R19).
-- * Today's care_events "note" type stays for quick timed notes.

-- growth_measurements: a key a note can point at with its family and child ------------------------------------

alter table public.growth_measurements
  add constraint growth_measurements_family_child_row unique (family_id, child_id, id);

-- Helpers -------------------------------------------------------------------------------------------------------

create or replace function private.child_note_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.edited_by := null;
    return new;
  end if;
  if new.edited_by is distinct from old.edited_by and auth.uid() is not null then
    new.edited_by := auth.uid();
  end if;
  return new;
end
$$;

revoke all on function private.child_note_rules() from public;

-- child_notes ---------------------------------------------------------------------------------------------------

create table public.child_notes (
  id uuid primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null,
  kind text not null check (kind in ('weight', 'health', 'feeding', 'sleep', 'other')),
  text text not null default '' check (char_length(text) <= 2000),
  pinned boolean not null default false,
  measurement_id uuid,
  edited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint child_notes_child foreign key (family_id, child_id)
    references public.children (family_id, id) on delete cascade,
  constraint child_notes_measurement foreign key (family_id, child_id, measurement_id)
    references public.growth_measurements (family_id, child_id, id) on delete set null (measurement_id)
);

comment on table public.child_notes is
  'Synced. Family scope; notes about a child, field-level last-write-wins; soft delete only.';

create index child_notes_child on public.child_notes (child_id, created_at) where deleted_at is null;
create index child_notes_family on public.child_notes (family_id) where deleted_at is null;
create index child_notes_measurement on public.child_notes (measurement_id) where measurement_id is not null;

create trigger child_notes_audit_insert before insert on public.child_notes
  for each row execute function private.audit_insert();
-- A note stays with its family and its child.
create trigger child_notes_audit_update before update on public.child_notes
  for each row execute function private.audit_update('family_id', 'child_id');
-- Runs after the audit triggers (same timing, name order).
create trigger child_notes_rules before insert or update on public.child_notes
  for each row execute function private.child_note_rules();

alter table public.child_notes enable row level security;

revoke all on table public.child_notes from anon, authenticated;
grant select, insert, update on table public.child_notes to authenticated;

create policy "child_notes: members read" on public.child_notes
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "child_notes: members insert" on public.child_notes
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "child_notes: members update" on public.child_notes
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- Sync (§6.8): publication + powersync_role, kept in step with powersync/sync-config.yaml and the client lists.

alter publication powersync add table public.child_notes;

grant select on table public.child_notes to powersync_role;
