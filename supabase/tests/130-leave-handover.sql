-- D12 (migration 0022): leaving a family hands it over. The last owner's leaving makes the adult who joined first
-- the owner; with only caregivers left it is still refused; the leaver's open chores become "for anyone"; what
-- they logged stays (shown as "a former member" in the apps).
-- Olive owns Family A with Adam (adult, joined first), Bea (adult) and Cara (caregiver). Family B: Dora and Cleo.
begin;
select plan(9);

select tests.create_user('dddddddd-0000-4000-8000-000000000001', 'olive@test.local', 'Olive');
select tests.create_user('dddddddd-0000-4000-8000-000000000002', 'adam@test.local', 'Adam');
select tests.create_user('dddddddd-0000-4000-8000-000000000003', 'bea@test.local', 'Bea');
select tests.create_user('dddddddd-0000-4000-8000-000000000004', 'cara@test.local', 'Cara');
select tests.create_user('dddddddd-0000-4000-8000-000000000005', 'dora@test.local', 'Dora');
select tests.create_user('dddddddd-0000-4000-8000-000000000006', 'cleo@test.local', 'Cleo');

insert into public.families (id, name, home_timezone) values
  ('fd000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fd000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role, joined_at) values
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000001', 'owner', '2026-10-01T00:00Z'),
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000002', 'adult', '2026-10-02T00:00Z'),
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000003', 'adult', '2026-10-03T00:00Z'),
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000004', 'caregiver', '2026-10-01T12:00Z'),
  ('fd000000-0000-4000-8000-00000000000b', 'dddddddd-0000-4000-8000-000000000005', 'owner', '2026-10-01T00:00Z'),
  ('fd000000-0000-4000-8000-00000000000b', 'dddddddd-0000-4000-8000-000000000006', 'caregiver', '2026-10-02T00:00Z');

-- Olive's chores: one hers (she gave it herself), one she gave Adam, one for anyone.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
insert into public.chores (id, family_id, title, effort, rrule, dtstart_local, tzid, sort_key, assignee_user_id,
                           assigned_by)
values
  ('c4100000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a', 'Bins', 1,
   'FREQ=WEEKLY;BYDAY=MO', '2026-11-30T00:00', 'Europe/Bucharest', 'a0', 'dddddddd-0000-4000-8000-000000000001',
   null),
  ('c4100000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a', 'Laundry', 2,
   'FREQ=DAILY', '2026-11-30T00:00', 'Europe/Bucharest', 'a1', 'dddddddd-0000-4000-8000-000000000002',
   'dddddddd-0000-4000-8000-000000000001');
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
values ('cc510000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
        'c4100000-0000-4000-8000-000000000001', '2026-11-30', '2026-11-30T08:00:00Z');

select lives_ok(
  $$ select public.leave_family('fd000000-0000-4000-8000-00000000000a') $$,
  'the last owner can leave while adults remain'
);

reset role;
select is(
  (select user_id::text from public.family_members
    where family_id = 'fd000000-0000-4000-8000-00000000000a' and role = 'owner' and deleted_at is null),
  'dddddddd-0000-4000-8000-000000000002',
  'the adult who joined first (Adam, not the caregiver who joined earlier) becomes the owner'
);
select is(
  (select role from public.family_members
    where user_id = 'dddddddd-0000-4000-8000-000000000003' and deleted_at is null),
  'adult',
  'the other adult stays an adult'
);
select is(
  (select count(*)::int from public.family_members
    where user_id = 'dddddddd-0000-4000-8000-000000000001' and deleted_at is null),
  0,
  'the leaver is no longer a member'
);
select is(
  (select assignee_user_id from public.chores where id = 'c4100000-0000-4000-8000-000000000001'),
  null,
  'the leaver''s own chore is now for anyone'
);
select is(
  (select assignee_user_id::text || ' ' || coalesce(assigned_by::text, 'none') from public.chores
    where id = 'c4100000-0000-4000-8000-000000000002'),
  'dddddddd-0000-4000-8000-000000000002 dddddddd-0000-4000-8000-000000000001',
  'a chore the leaver gave someone else stays theirs'
);
select is(
  (select completed_by::text from public.chore_completions where id = 'cc510000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000001',
  'what the leaver did stays, still theirs (shown as "a former member")'
);

-- Family B: only a caregiver would be left, so the owner can't leave.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000005');
select throws_ok(
  $$ select public.leave_family('fd000000-0000-4000-8000-00000000000b') $$,
  'P0001', 'last_owner', 'the last owner cannot leave only caregivers behind'
);

-- The new owner sees the family; the leaver doesn't.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select is_empty(
  $$ select id from public.families where id = 'fd000000-0000-4000-8000-00000000000a' $$,
  'the leaver no longer sees the family'
);

select * from finish();
rollback;
