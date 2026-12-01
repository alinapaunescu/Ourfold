-- Calendar (Phase 6): events and per-occurrence overrides. RLS, shape checks, attendees, merge rules.
-- Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(33);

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
insert into public.children (id, family_id, name, due_date) values
  ('ce000000-0000-4000-8000-00000000000a', 'fe000000-0000-4000-8000-00000000000a', 'Ada', '2027-03-01'),
  ('ce000000-0000-4000-8000-00000000000b', 'fe000000-0000-4000-8000-00000000000b', 'Ben', '2027-03-01');

-- Carol's own event in Family B, used for the cross-family checks below.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');
insert into public.calendar_events (id, family_id, title, dtstart_local, tzid)
values ('e4000000-0000-4000-8000-0000000000b1', 'fe000000-0000-4000-8000-00000000000b', 'Carol event',
        '2026-12-01T10:00', 'UTC');

-- calendar_events -------------------------------------------------------------------------------------------
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.calendar_events (id, family_id, title, dtstart_local, dtend_local, tzid, rrule,
                                         attendee_user_ids, child_id, reminder_minutes, created_by)
     values ('e4000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a', 'Swimming',
             '2026-12-07T09:00', '2026-12-07T10:00', 'Europe/Bucharest', 'FREQ=WEEKLY;BYDAY=MO',
             '["eeeeeeee-0000-4000-8000-000000000002"]', 'ce000000-0000-4000-8000-00000000000a', 30,
             'eeeeeeee-0000-4000-8000-000000000002') $$,
  'a member can add a repeating timed event with an attendee and a child'
);
select is(
  (select created_by::text from public.calendar_events where id = 'e4000000-0000-4000-8000-000000000001'),
  'eeeeeeee-0000-4000-8000-000000000001',
  'an event''s created_by is the signed-in user'
);
select is(
  (select source_module from public.calendar_events where id = 'e4000000-0000-4000-8000-000000000001'),
  'calendar',
  'source_module defaults to the calendar'
);
select lives_ok(
  $$ insert into public.calendar_events (id, family_id, title, all_day, start_date, end_date)
     values ('e4000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a', 'Holiday', true,
             '2026-12-24', '2026-12-27') $$,
  'a member can add a multi-day all-day event'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, all_day, dtstart_local, tzid)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', true, '2026-12-24T10:00', 'UTC') $$,
  '23514', null, 'an all-day event has dates, not a local time'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00') $$,
  '23514', null, 'a timed event needs a time zone'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, dtend_local, tzid)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', '2026-12-24T09:00', 'UTC') $$,
  '23514', null, 'a timed event cannot end before it starts'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid, rrule)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', 'UTC',
             'DTSTART:20261224T100000Z;FREQ=DAILY') $$,
  '23514', null, 'an rrule with DTSTART is refused (§8.6)'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', 'Mars/Olympus') $$,
  '23514', null, 'an unknown time zone is refused'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid, attendee_user_ids)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', 'UTC',
             '["eeeeeeee-0000-4000-8000-000000000003"]') $$,
  '42501', null, 'an attendee must be a family member'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid, attendee_user_ids)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', 'UTC', '"nobody"') $$,
  '23514', null, 'attendee_user_ids is a JSON array'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid, child_id)
     values ('fe000000-0000-4000-8000-00000000000a', 'Bad', '2026-12-24T10:00', 'UTC',
             'ce000000-0000-4000-8000-00000000000b') $$,
  '23503', null, 'an event cannot link another family''s child'
);
select throws_ok(
  $$ update public.calendar_events set family_id = 'fe000000-0000-4000-8000-00000000000b'
     where id = 'e4000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'an event cannot move to another family'
);
select throws_ok(
  $$ update public.calendar_events set source_module = 'pregnancy'
     where id = 'e4000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'an event''s source module cannot change'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from public.calendar_events), 2,
  'the co-parent sees the family''s events (and not Family B''s)'
);
select lives_ok(
  $$ update public.calendar_events set title = 'Swimming lesson'
     where id = 'e4000000-0000-4000-8000-000000000001' $$,
  'the co-parent can edit an event'
);
select throws_ok(
  $$ delete from public.calendar_events $$,
  '42501', null, 'events cannot be hard-deleted (R19)'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');

select results_eq(
  $$ select title from public.calendar_events $$, array['Carol event'],
  'a non-member cannot read the family''s events'
);
select throws_ok(
  $$ insert into public.calendar_events (family_id, title, dtstart_local, tzid)
     values ('fe000000-0000-4000-8000-00000000000a', 'Intruder', '2026-12-24T10:00', 'UTC') $$,
  '42501', null, 'a non-member cannot add an event to the family'
);
select is(
  tests.rows_affected($$ update public.calendar_events set title = 'Changed'
                         where family_id = 'fe000000-0000-4000-8000-00000000000a' $$),
  0, 'a non-member cannot edit the family''s events'
);

-- delete wins (§7): Bob deletes the holiday, then Alice's offline edit arrives
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select tests.rows_affected(
  $$ update public.calendar_events set deleted_at = now() where id = 'e4000000-0000-4000-8000-000000000002' $$
);
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select tests.rows_affected(
  $$ update public.calendar_events set title = 'Ski trip' where id = 'e4000000-0000-4000-8000-000000000002' $$
);
select is(
  (select title from public.calendar_events where id = 'e4000000-0000-4000-8000-000000000002'),
  'Holiday',
  'an edit to a soft-deleted event is ignored (delete wins)'
);

-- calendar_event_overrides ----------------------------------------------------------------------------------
-- Both parents change the 14 Dec swimming lesson offline; each upload is a PostgREST upsert of the same id.

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select lives_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, title)
     values ('0e000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2026-12-14T09:00', 'Swimming (Grandma takes her)')
     on conflict (id) do update set family_id = excluded.family_id, event_id = excluded.event_id,
       original_occurrence = excluded.original_occurrence, title = excluded.title,
       dtstart_local = excluded.dtstart_local, dtend_local = excluded.dtend_local $$,
  'a member can change one occurrence'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select lives_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, title,
                                                  dtstart_local, dtend_local)
     values ('0e000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2026-12-14T09:00', 'Swimming (Grandma takes her)',
             '2026-12-14T11:00', '2026-12-14T12:00')
     on conflict (id) do update set family_id = excluded.family_id, event_id = excluded.event_id,
       original_occurrence = excluded.original_occurrence, title = excluded.title,
       dtstart_local = excluded.dtstart_local, dtend_local = excluded.dtend_local $$,
  'the co-parent''s upsert of the same occurrence merges with no error'
);
select results_eq(
  $$ select count(*)::int, max(dtstart_local) from public.calendar_event_overrides
      where event_id = 'e4000000-0000-4000-8000-000000000001' $$,
  $$ values (1, '2026-12-14T11:00') $$,
  'one override row per occurrence; the last upload wins'
);
select throws_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, cancelled)
     values ('0e000000-0000-4000-8000-000000000099', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2026-12-14T09:00', true) $$,
  '23505', null, 'a second row for the same occurrence (wrong id) is refused'
);
select lives_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, cancelled)
     values ('0e000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2026-12-21T09:00', true) $$,
  'a member can cancel one occurrence'
);
select throws_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, cancelled)
     values ('0e000000-0000-4000-8000-000000000003', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-0000000000b1', '2026-12-01T10:00', true) $$,
  '23503', null, 'an override cannot point at another family''s event'
);
select throws_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, attendee_user_ids)
     values ('0e000000-0000-4000-8000-000000000004', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2026-12-28T09:00',
             '["eeeeeeee-0000-4000-8000-000000000003"]') $$,
  '42501', null, 'an occurrence''s attendees must be family members'
);
select throws_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence)
     values ('0e000000-0000-4000-8000-000000000005', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', 'next monday') $$,
  '23514', null, 'original_occurrence is a local date-time or a date'
);
select throws_ok(
  $$ update public.calendar_event_overrides set original_occurrence = '2026-12-28T09:00'
     where id = '0e000000-0000-4000-8000-000000000002' $$,
  '42501', null, 'an override''s occurrence key cannot change'
);
select throws_ok(
  $$ delete from public.calendar_event_overrides $$,
  '42501', null, 'overrides cannot be hard-deleted (R19)'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');
select is_empty(
  $$ select id from public.calendar_event_overrides $$,
  'a non-member cannot read the family''s overrides'
);
select throws_ok(
  $$ insert into public.calendar_event_overrides (id, family_id, event_id, original_occurrence, cancelled)
     values ('0e000000-0000-4000-8000-000000000006', 'fe000000-0000-4000-8000-00000000000a',
             'e4000000-0000-4000-8000-000000000001', '2027-01-04T09:00', true) $$,
  '42501', null, 'a non-member cannot change the family''s occurrences'
);

select * from finish();
rollback;
