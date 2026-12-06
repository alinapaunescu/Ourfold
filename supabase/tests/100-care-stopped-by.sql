-- D9 (migration 0019): who stopped a timer. The server stamps stopped_by on a stop, keeps the first stopper when
-- both parents stop the same timer, clears it on undo, and keeps it on other updates. Alice and Bob share Family A.
begin;
select plan(12);

select tests.create_user('dddddddd-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('dddddddd-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');

insert into public.families (id, name, home_timezone) values
  ('fd000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest');
insert into public.family_members (family_id, user_id, role) values
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000001', 'owner'),
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000002', 'adult');
insert into public.children (id, family_id, name, birth_date) values
  ('cd000000-0000-4000-8000-00000000000a', 'fd000000-0000-4000-8000-00000000000a', 'Ada', '2026-10-01');

select has_column('public', 'care_events', 'stopped_by', 'care_events has stopped_by');

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
insert into public.care_events (id, family_id, child_id, type, started_at, logged_tz, stopped_by)
values ('cb000000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
        'cd000000-0000-4000-8000-00000000000a', 'sleep', '2026-12-01T01:00:00Z', 'Europe/Bucharest',
        'dddddddd-0000-4000-8000-000000000002');
select is(
  (select stopped_by from public.care_events where id = 'cb000000-0000-4000-8000-000000000001'),
  null::uuid,
  'a new timer has no stopper, whatever the device sent'
);
insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz)
values ('cb000000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a',
        'cd000000-0000-4000-8000-00000000000a', 'diaper', '2026-12-01T01:00:00Z', '2026-12-01T01:00:00Z',
        'Europe/Bucharest');
select is(
  (select stopped_by from public.care_events where id = 'cb000000-0000-4000-8000-000000000002'),
  null::uuid,
  'a moment is logged, not stopped'
);

-- Bob stops the sleep at 01:21 (online); Alice's offline stop at 01:30 arrives later.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
update public.care_events set ended_at = '2026-12-01T01:21:00Z', stopped_by = 'dddddddd-0000-4000-8000-000000000001'
 where id = 'cb000000-0000-4000-8000-000000000001';
select is(
  (select stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000002',
  'a stop records the signed-in caller, whatever the device sent'
);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
update public.care_events set ended_at = '2026-12-01T01:30:00Z', stopped_by = 'dddddddd-0000-4000-8000-000000000001'
 where id = 'cb000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select ended_at, stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-01T01:21:00Z'::timestamptz, 'dddddddd-0000-4000-8000-000000000002') $$,
  'a later stop arriving last keeps the first stop and its stopper'
);

-- The other order: Alice resumes it, Alice stops at 02:10, then Bob's earlier offline stop (02:05) arrives.
update public.care_events set ended_at = null where id = 'cb000000-0000-4000-8000-000000000001';
select is(
  (select stopped_by from public.care_events where id = 'cb000000-0000-4000-8000-000000000001'),
  null::uuid,
  'undoing a stop clears the stopper'
);
update public.care_events set ended_at = '2026-12-01T02:10:00Z' where id = 'cb000000-0000-4000-8000-000000000001';
select is(
  (select stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000001',
  'Alice''s stop records Alice'
);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
update public.care_events set ended_at = '2026-12-01T02:05:00Z' where id = 'cb000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select ended_at, stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-01T02:05:00Z'::timestamptz, 'dddddddd-0000-4000-8000-000000000002') $$,
  'an earlier stop arriving last wins, with its stopper'
);

-- Other updates keep the stopper.
update public.care_events set data = '{"note":"fussy"}'::jsonb where id = 'cb000000-0000-4000-8000-000000000001';
select is(
  (select stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000002',
  'changing the details keeps the stopper'
);
update public.care_events set ended_at = '2026-12-01T02:40:00Z', edited_at = now(),
  stopped_by = 'dddddddd-0000-4000-8000-000000000001'
 where id = 'cb000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select ended_at, stopped_by::text from public.care_events where id = 'cb000000-0000-4000-8000-000000000001' $$,
  $$ values ('2026-12-01T02:40:00Z'::timestamptz, 'dddddddd-0000-4000-8000-000000000002') $$,
  'an edit of the times moves the end and keeps the stopper'
);

-- The stopper is an account; deleting it clears the column (on delete set null).
select fk_ok('public', 'care_events', 'stopped_by', 'auth', 'users', 'id', 'stopped_by references auth.users');
select is(
  (select confdeltype from pg_constraint
    where conrelid = 'public.care_events'::regclass and contype = 'f'
      and conkey = array[(select attnum from pg_attribute
                           where attrelid = 'public.care_events'::regclass and attname = 'stopped_by')]),
  'n'::"char",
  'deleting the account sets stopped_by to null'
);

select * from finish();
rollback;
