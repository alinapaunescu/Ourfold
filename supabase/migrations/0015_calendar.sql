-- 0015: the shared calendar (Phase 6): events and per-occurrence changes of repeating events. Family scope.
--
-- Time (execution_plan.md §8.6, R21):
--   * timed events store wall-clock dtstart_local / dtend_local ('YYYY-MM-DDTHH:mm') + the IANA tzid they were
--     planned in; every device converts them to its own zone, so 09:00 in Bucharest shows as 02:00 in New York.
--   * all-day events store start_date / end_date (inclusive) and no time or zone.
--   * repeating events add an RRULE without DTSTART/TZID (the start is dtstart_local or start_date).
-- Conflict rules (§7):
--   * calendar_events: field-level PATCH, last upload wins per field; delete wins (audit_update).
--   * calendar_event_overrides: one row per changed or cancelled occurrence, keyed by original_occurrence (the
--     occurrence's original local date-time, or date for all-day events). id = uuidv5(event_id, occurrence)
--     computed on the device, so two parents changing the same occurrence offline write the same row.
-- source_module says which module made the event ('calendar' for the calendar's own; pregnancy appointments
-- will be 'pregnancy', §6.6).

-- children get a family-qualified key, so an event's child must be in the event's family (FKs bypass RLS).
alter table public.children add constraint children_family_row unique (family_id, id);

-- Helpers ---------------------------------------------------------------------------------------------------

-- BEFORE INSERT/UPDATE: everyone added to attendee_user_ids must be an active member of the row's family. Only
-- newly added people are checked, so an event still listing someone who left can be edited. Server code
-- without a JWT (seed, service role) is trusted.
create or replace function private.check_attendees()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  added jsonb;
begin
  -- Not a JSON array: the table's check constraint refuses it (23514).
  if auth.uid() is null or new.attendee_user_ids is null or jsonb_typeof(new.attendee_user_ids) <> 'array' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.attendee_user_ids is not distinct from old.attendee_user_ids then
    return new;
  end if;
  select coalesce(jsonb_agg(e), '[]'::jsonb) into added
    from jsonb_array_elements(new.attendee_user_ids) e
   where tg_op = 'INSERT' or old.attendee_user_ids is null or not (old.attendee_user_ids @> jsonb_build_array(e));
  if exists (
    select 1 from jsonb_array_elements(added) e
     where case
             when jsonb_typeof(e) <> 'string' then true
             when (e #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then true
             else not private.family_has_member(new.family_id, (e #>> '{}')::uuid)
           end
  ) then
    raise exception 'attendees must be family members' using errcode = '42501';
  end if;
  return new;
end
$$;

revoke all on function private.check_attendees() from public;

-- calendar_events -------------------------------------------------------------------------------------------

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  source_module text not null default 'calendar' check (source_module in (
    'calendar', 'household', 'infant', 'development', 'cycle', 'pregnancy', 'handoff', 'fairshare')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  notes text check (char_length(notes) <= 2000),
  location text check (char_length(location) <= 200),
  all_day boolean not null default false,
  start_date date,
  end_date date,
  dtstart_local text check (dtstart_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  dtend_local text check (dtend_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  tzid text check (tzid is null or private.is_valid_timezone(tzid)),
  rrule text check (char_length(rrule) <= 500 and rrule !~* '(DTSTART|TZID)'),
  attendee_user_ids jsonb not null default '[]'::jsonb
    check (jsonb_typeof(attendee_user_ids) = 'array' and jsonb_array_length(attendee_user_ids) <= 20),
  child_id uuid,
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Minutes before the start (all-day: before 00:00 of the first day; negative = later that day, e.g. -540 is
  -- 09:00 on the day). null = no reminder.
  reminder_minutes integer check (reminder_minutes between -1440 and 40320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint calendar_events_family_row unique (family_id, id),
  constraint calendar_events_child foreign key (family_id, child_id)
    references public.children (family_id, id) on delete set null (child_id),
  -- An all-day event has dates only; a timed one has a local start and a zone.
  constraint calendar_events_shape check (
    (all_day and start_date is not null and dtstart_local is null and dtend_local is null
      and (end_date is null or end_date >= start_date))
    or (not all_day and dtstart_local is not null and tzid is not null and start_date is null and end_date is null
      and (dtend_local is null or dtend_local >= dtstart_local))
  )
);

comment on table public.calendar_events is 'Synced. Family scope; field-level last-write-wins; soft delete only.';

create index calendar_events_family on public.calendar_events (family_id) where deleted_at is null;

create trigger calendar_events_audit_insert before insert on public.calendar_events
  for each row execute function private.audit_insert();
create trigger calendar_events_audit_update before update on public.calendar_events
  for each row execute function private.audit_update('family_id', 'source_module');
create trigger calendar_events_check_attendees before insert or update on public.calendar_events
  for each row execute function private.check_attendees();

alter table public.calendar_events enable row level security;

revoke all on table public.calendar_events from anon, authenticated;
grant select, insert, update on table public.calendar_events to authenticated;

create policy "calendar_events: members read" on public.calendar_events
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "calendar_events: members insert" on public.calendar_events
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "calendar_events: members update" on public.calendar_events
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- calendar_event_overrides ----------------------------------------------------------------------------------
-- "This event" edits of a repeating event. cancelled = the occurrence is skipped. Every other field is null
-- when the occurrence keeps the series' value. A moved timed occurrence keeps the series' zone (tzid).

create table public.calendar_event_overrides (
  id uuid primary key,
  family_id uuid not null,
  event_id uuid not null,
  original_occurrence text not null check (original_occurrence ~ '^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$'),
  cancelled boolean not null default false,
  title text check (char_length(trim(title)) between 1 and 120),
  notes text check (char_length(notes) <= 2000),
  location text check (char_length(location) <= 200),
  start_date date,
  end_date date,
  dtstart_local text check (dtstart_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  dtend_local text check (dtend_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  attendee_user_ids jsonb
    check (jsonb_typeof(attendee_user_ids) = 'array' and jsonb_array_length(attendee_user_ids) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  -- The event must belong to the same family.
  constraint calendar_event_overrides_event foreign key (family_id, event_id)
    references public.calendar_events (family_id, id) on delete cascade,
  -- A client that computed a random id instead of the deterministic one is refused (23505), never doubled.
  constraint calendar_event_overrides_one_per_occurrence unique (event_id, original_occurrence),
  constraint calendar_event_overrides_moved check (
    (start_date is null or dtstart_local is null)
    and (end_date is null or start_date is null or end_date >= start_date)
    and (dtend_local is null or dtstart_local is null or dtend_local >= dtstart_local)
  )
);

comment on table public.calendar_event_overrides is
  'Synced. Family scope; id = uuidv5(event_id, original_occurrence) so concurrent edits of one occurrence merge.';

create index calendar_event_overrides_event on public.calendar_event_overrides (event_id) where deleted_at is null;
create index calendar_event_overrides_family on public.calendar_event_overrides (family_id)
  where deleted_at is null;

create trigger calendar_event_overrides_audit_insert before insert on public.calendar_event_overrides
  for each row execute function private.audit_insert();
create trigger calendar_event_overrides_audit_update before update on public.calendar_event_overrides
  for each row execute function private.audit_update('family_id', 'event_id', 'original_occurrence');
create trigger calendar_event_overrides_check_attendees before insert or update on public.calendar_event_overrides
  for each row execute function private.check_attendees();

alter table public.calendar_event_overrides enable row level security;

revoke all on table public.calendar_event_overrides from anon, authenticated;
grant select, insert, update on table public.calendar_event_overrides to authenticated;

create policy "calendar_event_overrides: members read" on public.calendar_event_overrides
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "calendar_event_overrides: members insert" on public.calendar_event_overrides
  for insert to authenticated
  with check (private.is_family_member(family_id));

create policy "calendar_event_overrides: members update" on public.calendar_event_overrides
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.is_family_member(family_id));

-- Sync (§6.8): publication + powersync_role, kept in step with powersync/sync-config.yaml and the client lists.

alter publication powersync add table public.calendar_events;
alter publication powersync add table public.calendar_event_overrides;

grant select on table public.calendar_events, public.calendar_event_overrides to powersync_role;

-- 0011 gives the service role read/write on future tables by default; nothing else to grant.
