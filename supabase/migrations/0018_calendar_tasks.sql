-- 0018: calendar data for the D7 design (docs/design/ourfold-calendar.html): tasks with reminders, "asked by" and
-- the creator's switches, baby tasks, and events with an explicit "Whole family" and up to two reminders.
--
-- * The RLS policies on chores and calendar_events are per row, so they cover the new columns unchanged.
-- * Sync Streams select `*`, so the new columns sync without a stream change.
-- * Existing rows get the defaults ('[]', false), so older app builds keep working.
-- * calendar_events.reminder_minutes stays readable for one release. It is copied into `reminders` below where a
--   reminder kind says the same thing; the app keeps honouring an old value it could not copy ("1 day before").

-- Reminders -----------------------------------------------------------------------------------------------------
-- At most two, each { "kind": "morning" | "1h" | "at" | "time", "time"?: "HH:mm" }. "time" needs a time.

create or replace function private.valid_reminders(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(value) = 'array'
     and jsonb_array_length(value) <= 2
     and not exists (
       select 1
         from jsonb_array_elements(value) as r(item)
        where jsonb_typeof(r.item) <> 'object'
           or coalesce(r.item ->> 'kind', '') not in ('morning', '1h', 'at', 'time')
           or (r.item ? 'time' and coalesce(r.item ->> 'time', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
           or (r.item ->> 'kind' = 'time' and not r.item ? 'time')
     )
$$;
revoke all on function private.valid_reminders(jsonb) from public;
-- Check constraints run as the writing user (like private.is_valid_timezone in 0001).
grant execute on function private.valid_reminders(jsonb) to authenticated;

-- chores --------------------------------------------------------------------------------------------------------
-- due_time: "by 18:00" on the day (null = any time that day). The reminders "1 hour before" and "at the time"
-- count from it; it is the doer's local time, like the chore's day.

alter table public.chores
  add column assigned_by uuid references auth.users (id) on delete set null,
  add column reminders jsonb not null default '[]',
  add column notify_when_done boolean not null default false,
  add column notify_if_not_done_by text,
  add column due_time text,
  add column child_id uuid,
  add constraint chores_reminders_shape check (private.valid_reminders(reminders)),
  add constraint chores_not_done_by_shape
    check (notify_if_not_done_by is null or notify_if_not_done_by ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add constraint chores_due_time_shape
    check (due_time is null or due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add constraint chores_child foreign key (family_id, child_id)
    references public.children (family_id, id) on delete set null (child_id);

-- "Asked by" is always the person saving: nobody can give a task in someone else's name.
create or replace function private.check_assigned_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assigned_by is not null
     and auth.uid() is not null
     and (tg_op = 'INSERT' or new.assigned_by is distinct from old.assigned_by)
     and new.assigned_by <> auth.uid() then
    raise exception 'assigned_by must be the signed-in user' using errcode = '42501';
  end if;
  return new;
end
$$;
revoke all on function private.check_assigned_by() from public;

create trigger chores_check_assigned_by before insert or update on public.chores
  for each row execute function private.check_assigned_by();

-- calendar_events -----------------------------------------------------------------------------------------------

alter table public.calendar_events
  add column whole_family boolean not null default false,
  add column reminders jsonb not null default '[]',
  add constraint calendar_events_reminders_shape check (private.valid_reminders(reminders));

-- Until now an event with no one added was for the whole family: say so explicitly.
update public.calendar_events
   set whole_family = true
 where jsonb_array_length(attendee_user_ids) = 0;

-- Copy the old single reminder where a kind says the same thing:
--   0 → at the time; 60 → 1 hour before; all-day −540 (09:00 on the day) → morning of;
--   timed, earlier the same day (10 or 30 minutes) → a set time.
-- "1 day before" (1440) and all-day "the evening before" (360) have no kind: they stay in reminder_minutes only.
update public.calendar_events
   set reminders = case
         when not all_day and reminder_minutes = 0 then '[{"kind":"at"}]'::jsonb
         when not all_day and reminder_minutes = 60 then '[{"kind":"1h"}]'::jsonb
         when all_day and reminder_minutes = -540 then '[{"kind":"morning"}]'::jsonb
         else jsonb_build_array(jsonb_build_object(
                'kind', 'time',
                'time', to_char(dtstart_local::timestamp - make_interval(mins => reminder_minutes), 'HH24:MI')))
       end
 where reminder_minutes is not null
   and reminders = '[]'::jsonb
   and (
     (not all_day and reminder_minutes in (0, 60))
     or (all_day and reminder_minutes = -540)
     or (not all_day
         and reminder_minutes > 0
         and (dtstart_local::timestamp - make_interval(mins => reminder_minutes))::date
             = dtstart_local::timestamp::date)
   );
