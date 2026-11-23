-- 0009: on-duty shifts (Shift Handoff, Phase 12). Family scope; user_id is the parent on duty, who must be
-- an active member of the same family.
-- tzid is the IANA zone the shift's wall-clock times belong to. It is required when the shift repeats,
-- because a recurrence like "every night 22:00-02:00" has to be expanded in local time (R21).

create table public.duty_shifts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  recurrence text check (char_length(recurrence) <= 500), -- RFC 5545 RRULE, null = one-off
  tzid text check (tzid is null or private.is_valid_timezone(tzid)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_by uuid,
  constraint duty_shifts_ends_after_start check (ends_at > starts_at),
  constraint duty_shifts_recurrence_has_zone check (recurrence is null or tzid is not null)
);

comment on table public.duty_shifts is 'Synced. Family scope; the on-duty user must be a member.';

create index duty_shifts_family on public.duty_shifts (family_id, starts_at) where deleted_at is null;

create trigger duty_shifts_audit_insert before insert on public.duty_shifts
  for each row execute function private.audit_insert();
create trigger duty_shifts_audit_update before update on public.duty_shifts
  for each row execute function private.audit_update('family_id');

alter table public.duty_shifts enable row level security;

revoke all on table public.duty_shifts from anon, authenticated;
grant select, insert, update on table public.duty_shifts to authenticated;

create policy "duty_shifts: members read" on public.duty_shifts
  for select to authenticated
  using (private.is_family_member(family_id));

create policy "duty_shifts: members insert" on public.duty_shifts
  for insert to authenticated
  with check (private.family_has_member(family_id, user_id));

create policy "duty_shifts: members update" on public.duty_shifts
  for update to authenticated
  using (private.is_family_member(family_id))
  with check (private.family_has_member(family_id, user_id));
