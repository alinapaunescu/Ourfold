-- 0016: the Infant module (Phase 7): care events (feeds, sleep, diapers, medication, ...) and growth
-- measurements. Family scope.
--
-- Time (R21): started_at / ended_at are instants; logged_tz is the zone the entry was logged in. Days are
-- grouped in the *viewer's* zone on the device, so the server never needs a local date.
-- Running timers (§7): a breastfeed, sleep or pump entry with ended_at null is a running timer, visible on both
-- phones. Every other type is a moment (ended_at = started_at).
-- Conflict rules (§7):
--   * care_events are insert-only rows; edits are rare field PATCHes. Both parents' rows are kept (the app shows a
--     duplicate hint).
--   * stopping a timer is a PATCH of ended_at. When both parents stop the same timer (e.g. both offline), the
--     EARLIEST stop wins, together with the data it wrote (per-side seconds), whichever upload arrives last.
--     A deliberate edit of an entry's times (History) also sets edited_at; such an update is not a stop, so it
--     may move the end later. Clearing ended_at (undoing a stop) is allowed.
--   * delete wins (audit_update); no client hard delete (R19).
-- logged_by is the signed-in caller, stamped by the server like created_by (Fair Share counts care events).

-- Helpers ---------------------------------------------------------------------------------------------------

-- BEFORE INSERT/UPDATE on care_events: who logged it, and "earliest stop wins".
create or replace function private.care_event_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.logged_by := auth.uid();
    end if;
    return new;
  end if;

  new.logged_by := old.logged_by;
  if old.ended_at is not null
     and new.ended_at is not null
     and new.ended_at > old.ended_at
     and new.edited_at is not distinct from old.edited_at then
    -- A later stop of a timer someone already stopped: keep the first stop and what it recorded.
    new.ended_at := old.ended_at;
    new.data := old.data;
  end if;
  return new;
end
$$;

revoke all on function private.care_event_rules() from public;

-- care_events -----------------------------------------------------------------------------------------------

create table public.care_events (
  id uuid primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null,
  type text not null check (type in (
    'breastfeed', 'bottle', 'solids', 'pump', 'sleep', 'diaper', 'medication', 'temperature', 'bath', 'note')),
  started_at timestamptz not null,
  ended_at timestamptz, -- null = a running timer
  logged_tz text not null check (private.is_valid_timezone(logged_tz)),
  -- Per-type details, validated with zod on the device (src/modules/infant/logic/dataSchemas.ts).
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 4000),
  logged_by uuid,
  -- Set by the device when someone edits the entry's times (see "earliest stop wins" above).
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint care_events_child foreign key (family_id, child_id)
    references public.children (family_id, id) on delete cascade,
  constraint care_events_ends_after_start check (ended_at is null or ended_at >= started_at),
  constraint care_events_only_timers_run check (ended_at is not null or type in ('breastfeed', 'sleep', 'pump'))
);

comment on table public.care_events is
  'Synced. Family scope; insert-only rows, field PATCH edits; earliest timer stop wins; soft delete only.';

create index care_events_family_started on public.care_events (family_id, started_at) where deleted_at is null;
create index care_events_child_started on public.care_events (child_id, started_at) where deleted_at is null;

create trigger care_events_audit_insert before insert on public.care_events
  for each row execute function private.audit_insert();
create trigger care_events_audit_update before update on public.care_events
  for each row execute function private.audit_update('family_id');
-- Runs after the audit triggers (same timing, name order).
create trigger care_events_rules before insert or update on public.care_events
  for each row execute function private.care_event_rules();

alter table public.care_events enable row level security;

revoke all on table public.care_events from anon, authenticated;
grant select, insert, update on table public.care_events to authenticated;

create policy "care_events: members read" on public.care_events
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "care_events: members insert" on public.care_events
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "care_events: members update" on public.care_events
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- growth_measurements ---------------------------------------------------------------------------------------
-- Weight in grams, length and head circumference in millimetres; any of them may be missing, not all. The
-- ranges only catch typing mistakes (a decimal point in the wrong place); they are not reference values.

create table public.growth_measurements (
  id uuid primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null,
  measured_on date not null,
  weight_g integer check (weight_g between 300 and 40000),
  length_mm integer check (length_mm between 200 and 1500),
  head_mm integer check (head_mm between 150 and 700),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint growth_measurements_child foreign key (family_id, child_id)
    references public.children (family_id, id) on delete cascade,
  constraint growth_measurements_something check (
    weight_g is not null or length_mm is not null or head_mm is not null)
);

comment on table public.growth_measurements is 'Synced. Family scope; field-level last-write-wins; soft delete only.';

create index growth_measurements_child on public.growth_measurements (child_id, measured_on)
  where deleted_at is null;
create index growth_measurements_family on public.growth_measurements (family_id) where deleted_at is null;

create trigger growth_measurements_audit_insert before insert on public.growth_measurements
  for each row execute function private.audit_insert();
create trigger growth_measurements_audit_update before update on public.growth_measurements
  for each row execute function private.audit_update('family_id');

alter table public.growth_measurements enable row level security;

revoke all on table public.growth_measurements from anon, authenticated;
grant select, insert, update on table public.growth_measurements to authenticated;

create policy "growth_measurements: members read" on public.growth_measurements
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "growth_measurements: members insert" on public.growth_measurements
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "growth_measurements: members update" on public.growth_measurements
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- Sync (§6.8): publication + powersync_role, kept in step with powersync/sync-config.yaml and the client lists.

alter publication powersync add table public.care_events;
alter publication powersync add table public.growth_measurements;

grant select on table public.care_events, public.growth_measurements to powersync_role;

-- 0011 gives the service role read/write on future tables by default; nothing else to grant.
