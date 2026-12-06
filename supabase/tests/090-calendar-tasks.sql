-- Calendar data (D7, migration 0018): task reminders, "asked by", the creator's switches, baby tasks, and events
-- with "Whole family" and up to two reminders. Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(24);

select tests.create_user('99999999-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('99999999-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');
select tests.create_user('99999999-0000-4000-8000-000000000003', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('f9000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('f9000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role) values
  ('f9000000-0000-4000-8000-00000000000a', '99999999-0000-4000-8000-000000000001', 'owner'),
  ('f9000000-0000-4000-8000-00000000000a', '99999999-0000-4000-8000-000000000002', 'adult'),
  ('f9000000-0000-4000-8000-00000000000b', '99999999-0000-4000-8000-000000000003', 'owner');
insert into public.children (id, family_id, name, due_date) values
  ('c9000000-0000-4000-8000-00000000000a', 'f9000000-0000-4000-8000-00000000000a', 'Robin', '2026-09-01'),
  ('c9000000-0000-4000-8000-00000000000b', 'f9000000-0000-4000-8000-00000000000b', 'Ben', '2026-09-01');

-- chores: defaults and the new columns ----------------------------------------------------------------------
select tests.authenticate_as('99999999-0000-4000-8000-000000000001');

insert into public.chores (id, family_id, title, sort_key)
values ('a9000000-0000-4000-8000-000000000001', 'f9000000-0000-4000-8000-00000000000a', 'Old chore', 'a0');
select is(
  (select reminders from public.chores where id = 'a9000000-0000-4000-8000-000000000001'),
  '[]'::jsonb,
  'a chore saved without reminders has none'
);
select is(
  (select notify_when_done from public.chores where id = 'a9000000-0000-4000-8000-000000000001'),
  false,
  'notify_when_done defaults to false'
);

select lives_ok(
  $$ insert into public.chores (id, family_id, title, assignee_user_id, assigned_by, due_date, due_time,
                                reminders, notify_when_done, notify_if_not_done_by, sort_key)
     values ('a9000000-0000-4000-8000-000000000002', 'f9000000-0000-4000-8000-00000000000a', 'Buy nappies',
             '99999999-0000-4000-8000-000000000002', '99999999-0000-4000-8000-000000000001', '2026-12-04',
             '18:00', '[{"kind":"morning"},{"kind":"1h"}]', true, '17:00', 'a1') $$,
  'Alice gives Bob a task with two reminders and both switches'
);
select lives_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Set time', '[{"kind":"time","time":"07:30"}]', 'a2') $$,
  'a reminder at a set time'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Too many',
             '[{"kind":"morning"},{"kind":"1h"},{"kind":"at"}]', 'a3') $$,
  '23514', null, 'at most two reminders'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Bad kind', '[{"kind":"2h"}]', 'a3') $$,
  '23514', null, 'an unknown reminder kind is refused'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'No time', '[{"kind":"time"}]', 'a3') $$,
  '23514', null, 'a set-time reminder needs a time'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Bad time', '[{"kind":"time","time":"25:00"}]', 'a3') $$,
  '23514', null, 'a reminder time must be HH:mm'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, reminders, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Not a list', '{"kind":"at"}', 'a3') $$,
  '23514', null, 'reminders must be a list'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, notify_if_not_done_by, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Bad', '6pm', 'a3') $$,
  '23514', null, '"not done by" must be HH:mm'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, due_time, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Bad', '18:00:00', 'a3') $$,
  '23514', null, 'a due time must be HH:mm'
);

-- "asked by" is the person saving
select throws_ok(
  $$ insert into public.chores (family_id, title, assignee_user_id, assigned_by, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Forged', '99999999-0000-4000-8000-000000000001',
             '99999999-0000-4000-8000-000000000002', 'a3') $$,
  '42501', null, 'nobody can give a task in someone else''s name'
);
select tests.authenticate_as('99999999-0000-4000-8000-000000000002');
select lives_ok(
  $$ update public.chores set title = 'Buy nappies (big pack)'
      where id = 'a9000000-0000-4000-8000-000000000002' $$,
  'the doer can edit a task they were given (assigned_by unchanged)'
);
select throws_ok(
  $$ update public.chores set assigned_by = '99999999-0000-4000-8000-000000000001'
      where id = 'a9000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'nor change it to someone else'
);
select lives_ok(
  $$ update public.chores set assignee_user_id = '99999999-0000-4000-8000-000000000001',
                              assigned_by = '99999999-0000-4000-8000-000000000002'
      where id = 'a9000000-0000-4000-8000-000000000001' $$,
  'giving a task in your own name works'
);

-- baby tasks
select lives_ok(
  $$ insert into public.chores (id, family_id, title, rrule, dtstart_local, tzid, child_id, sort_key)
     values ('a9000000-0000-4000-8000-000000000003', 'f9000000-0000-4000-8000-00000000000a', 'Vitamin drops',
             'FREQ=DAILY', '2026-12-01T00:00', 'Europe/Bucharest', 'c9000000-0000-4000-8000-00000000000a',
             'a4') $$,
  'a repeating baby task for the family''s child'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, child_id, sort_key)
     values ('f9000000-0000-4000-8000-00000000000a', 'Wrong child', 'c9000000-0000-4000-8000-00000000000b',
             'a5') $$,
  '23503', null, 'a task cannot name another family''s child'
);

-- RLS still covers the rows (new columns included)
select tests.authenticate_as('99999999-0000-4000-8000-000000000003');
select is(
  (select count(*)::int from public.chores where family_id = 'f9000000-0000-4000-8000-00000000000a'),
  0,
  'another family sees none of the tasks'
);
select is_empty(
  $$ update public.chores set reminders = '[]' where id = 'a9000000-0000-4000-8000-000000000002' returning id $$,
  'another family cannot change a task''s reminders'
);

-- calendar_events ---------------------------------------------------------------------------------------------
select tests.authenticate_as('99999999-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.calendar_events (id, family_id, title, dtstart_local, tzid, whole_family, reminders)
     values ('e9000000-0000-4000-8000-000000000001', 'f9000000-0000-4000-8000-00000000000a', 'Baby swimming',
             '2026-12-05T10:00', 'Europe/Bucharest', true, '[{"kind":"1h"},{"kind":"time","time":"08:00"}]') $$,
  'a whole-family event with two reminders'
);
select is(
  (select whole_family from public.calendar_events where id = 'e9000000-0000-4000-8000-000000000001'),
  true,
  'whole_family is stored'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid, reminders)
     values ('f9000000-0000-4000-8000-00000000000a', 'Too many', '2026-12-05T10:00', 'UTC',
             '[{"kind":"at"},{"kind":"1h"},{"kind":"morning"}]') $$,
  '23514', null, 'an event has at most two reminders'
);
select lives_ok(
  $$ insert into public.calendar_events (id, family_id, title, dtstart_local, tzid, reminder_minutes)
     values ('e9000000-0000-4000-8000-000000000002', 'f9000000-0000-4000-8000-00000000000a', 'Old build',
             '2026-12-05T10:00', 'UTC', 1440) $$,
  'an older build can still write reminder_minutes'
);
select is(
  (select reminders from public.calendar_events where id = 'e9000000-0000-4000-8000-000000000002'),
  '[]'::jsonb,
  'and its new reminders stay empty'
);

select * from finish();
rollback;
