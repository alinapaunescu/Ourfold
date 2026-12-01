-- Infant (Phase 7): care events and growth measurements. RLS, shape checks, "earliest stop wins", delete wins.
-- Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(35);

select tests.create_user('eeeeeeee-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('eeeeeeee-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');
select tests.create_user('eeeeeeee-0000-4000-8000-000000000003', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('fe000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fe000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role) values
  ('fe000000-0000-4000-8000-00000000000a', 'eeeeeeee-0000-4000-8000-000000000001', 'owner'),
  ('fe000000-0000-4000-8000-00000000000a', 'eeeeeeee-0000-4000-8000-000000000002', 'adult'),
  ('fe000000-0000-4000-8000-00000000000b', 'eeeeeeee-0000-4000-8000-000000000003', 'owner');
insert into public.children (id, family_id, name, birth_date) values
  ('ce000000-0000-4000-8000-00000000000a', 'fe000000-0000-4000-8000-00000000000a', 'Ada', '2026-10-01'),
  ('ce000000-0000-4000-8000-00000000000b', 'fe000000-0000-4000-8000-00000000000b', 'Ben', '2026-10-01');

-- care_events -----------------------------------------------------------------------------------------------
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, logged_tz, data, logged_by)
     values ('ca000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'breastfeed', '2026-12-01T10:00:00Z', 'Europe/Bucharest',
             '{"side":"left"}', 'eeeeeeee-0000-4000-8000-000000000002') $$,
  'a member can start a feed timer (ended_at null)'
);
select results_eq(
  $$ select logged_by::text, created_by::text from public.care_events
      where id = 'ca000000-0000-4000-8000-000000000001' $$,
  $$ values ('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-0000-4000-8000-000000000001') $$,
  'logged_by and created_by are the signed-in user, whatever the device sent'
);
select lives_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz, data)
     values ('ca000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'diaper', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'Europe/Bucharest', '{"kind":"wet"}') $$,
  'a member can log a diaper'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000090', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'diaper', '2026-12-01T09:00:00Z', 'Europe/Bucharest') $$,
  '23514', null, 'only feeds, sleep and pumping can be running timers'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000091', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'sleep', '2026-12-01T09:00:00Z', '2026-12-01T08:00:00Z',
             'Europe/Bucharest') $$,
  '23514', null, 'an entry cannot end before it starts'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000092', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'snack', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'Europe/Bucharest') $$,
  '23514', null, 'an unknown care type is refused'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000093', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'bath', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'Mars/Olympus') $$,
  '23514', null, 'logged_tz must be a real time zone'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz, data)
     values ('ca000000-0000-4000-8000-000000000094', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'bath', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'UTC', '[1, 2]') $$,
  '23514', null, 'data is a JSON object'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000095', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000b', 'bath', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'UTC') $$,
  '23503', null, 'an entry cannot be for another family''s child'
);
select throws_ok(
  $$ update public.care_events set family_id = 'fe000000-0000-4000-8000-00000000000b'
     where id = 'ca000000-0000-4000-8000-000000000002' $$,
  '42501', null, 'an entry cannot move to another family'
);

-- Earliest stop wins (§7). Bob stops the feed at 10:25 (online), then Alice's offline stop at 10:20 arrives.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select is(
  (select count(*)::int from public.care_events), 2,
  'the co-parent sees the family''s entries, including the running timer'
);
select lives_ok(
  $$ update public.care_events set ended_at = '2026-12-01T10:25:00Z', data = '{"side":"left","leftSeconds":1500}'
     where id = 'ca000000-0000-4000-8000-000000000001' $$,
  'the co-parent can stop a timer the other parent started'
);
select is(
  (select logged_by::text from public.care_events where id = 'ca000000-0000-4000-8000-000000000001'),
  'eeeeeeee-0000-4000-8000-000000000001',
  'stopping someone else''s timer keeps who logged it'
);
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select lives_ok(
  $$ update public.care_events set ended_at = '2026-12-01T10:20:00Z', data = '{"side":"left","leftSeconds":1200}'
     where id = 'ca000000-0000-4000-8000-000000000001' $$,
  'a second stop uploads without an error'
);
select results_eq(
  $$ select ended_at, data from public.care_events where id = 'ca000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-01T10:20:00Z'::timestamptz, '{"side":"left","leftSeconds":1200}'::jsonb) $$,
  'an earlier stop arriving last wins, with its data'
);
-- ... and the other way round: Bob's later stop arrives after Alice's.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select lives_ok(
  $$ update public.care_events set ended_at = '2026-12-01T10:30:00Z', data = '{"side":"left","leftSeconds":1800}'
     where id = 'ca000000-0000-4000-8000-000000000001' $$,
  'a later stop uploads without an error'
);
select results_eq(
  $$ select ended_at, data from public.care_events where id = 'ca000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-01T10:20:00Z'::timestamptz, '{"side":"left","leftSeconds":1200}'::jsonb) $$,
  'a later stop arriving last is ignored (earliest stop wins)'
);
select lives_ok(
  $$ update public.care_events set ended_at = '2026-12-01T10:40:00Z', edited_at = now(),
       data = '{"side":"left","leftSeconds":2400}'
     where id = 'ca000000-0000-4000-8000-000000000001' $$,
  'a deliberate edit (edited_at set) uploads'
);
select is(
  (select ended_at from public.care_events where id = 'ca000000-0000-4000-8000-000000000001'),
  '2026-12-01T10:40:00Z'::timestamptz,
  'an edit of the times may move the end later'
);
select lives_ok(
  $$ update public.care_events set ended_at = null where id = 'ca000000-0000-4000-8000-000000000001' $$,
  'undoing a stop clears ended_at'
);
select is(
  (select ended_at from public.care_events where id = 'ca000000-0000-4000-8000-000000000001'),
  null::timestamptz,
  'the timer runs again after an undo'
);
select throws_ok(
  $$ delete from public.care_events $$,
  '42501', null, 'entries cannot be hard-deleted (R19)'
);

-- delete wins: Alice deletes the diaper, then Bob's offline edit arrives
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select tests.rows_affected(
  $$ update public.care_events set deleted_at = now() where id = 'ca000000-0000-4000-8000-000000000002' $$
);
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select tests.rows_affected(
  $$ update public.care_events set data = '{"kind":"both"}' where id = 'ca000000-0000-4000-8000-000000000002' $$
);
select results_eq(
  $$ select data, deleted_at is not null from public.care_events where id = 'ca000000-0000-4000-8000-000000000002' $$,
  $$ values ('{"kind":"wet"}'::jsonb, true) $$,
  'an edit to a deleted entry is ignored (delete wins)'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');
select is_empty(
  $$ select id from public.care_events $$,
  'a non-member cannot read the family''s entries'
);
select throws_ok(
  $$ insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
     values ('ca000000-0000-4000-8000-000000000096', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', 'bath', '2026-12-01T09:00:00Z', '2026-12-01T09:00:00Z',
             'UTC') $$,
  '42501', null, 'a non-member cannot log for the family''s child'
);
select is(
  tests.rows_affected($$ update public.care_events set ended_at = '2026-12-01T10:21:00Z'
                         where family_id = 'fe000000-0000-4000-8000-00000000000a' $$),
  0, 'a non-member cannot stop or edit the family''s entries'
);

-- growth_measurements ---------------------------------------------------------------------------------------
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm, head_mm)
     values ('9e000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', '2026-11-30', 4870, 560, 380) $$,
  'a member can add a measurement'
);
select lives_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g)
     values ('9e000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', '2026-12-01', 4900) $$,
  'a measurement may have a weight only'
);
select throws_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on)
     values ('9e000000-0000-4000-8000-000000000090', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', '2026-12-01') $$,
  '23514', null, 'a measurement needs at least one value'
);
select throws_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g)
     values ('9e000000-0000-4000-8000-000000000091', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', '2026-12-01', 487000) $$,
  '23514', null, 'a weight with the decimal point in the wrong place is refused'
);
select throws_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g)
     values ('9e000000-0000-4000-8000-000000000092', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000b', '2026-12-01', 4000) $$,
  '23503', null, 'a measurement cannot be for another family''s child'
);
select throws_ok(
  $$ delete from public.growth_measurements $$,
  '42501', null, 'measurements cannot be hard-deleted (R19)'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select lives_ok(
  $$ update public.growth_measurements set head_mm = 381 where id = '9e000000-0000-4000-8000-000000000001' $$,
  'the co-parent can correct a measurement'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');
select is_empty(
  $$ select id from public.growth_measurements $$,
  'a non-member cannot read the family''s measurements'
);
select throws_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g)
     values ('9e000000-0000-4000-8000-000000000093', 'fe000000-0000-4000-8000-00000000000a',
             'ce000000-0000-4000-8000-00000000000a', '2026-12-01', 4000) $$,
  '42501', null, 'a non-member cannot add a measurement for the family''s child'
);

select * from finish();
rollback;
