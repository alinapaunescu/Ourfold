-- Household (Phase 5): chores, chore completions, lists, list items. RLS, server-side merge rules, checks.
-- Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(36);

select tests.create_user('dddddddd-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('dddddddd-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');
select tests.create_user('dddddddd-0000-4000-8000-000000000003', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('fd000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fd000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role) values
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000001', 'owner'),
  ('fd000000-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-000000000002', 'adult'),
  ('fd000000-0000-4000-8000-00000000000b', 'dddddddd-0000-4000-8000-000000000003', 'owner');

-- Carol's own chore and list in Family B, used for the cross-family checks below.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
insert into public.chores (id, family_id, title, sort_key)
values ('c4000000-0000-4000-8000-0000000000b1', 'fd000000-0000-4000-8000-00000000000b', 'Carol chore', 'a0');
insert into public.lists (id, family_id, name, sort_key)
values ('11500000-0000-4000-8000-0000000000b1', 'fd000000-0000-4000-8000-00000000000b', 'Carol list', 'a0');

-- chores ----------------------------------------------------------------------------------------------------
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.chores (id, family_id, title, effort, rrule, dtstart_local, tzid, sort_key, created_by)
     values ('c4000000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a', 'Bins', 2,
             'FREQ=WEEKLY;BYDAY=MO', '2026-11-30T00:00', 'Europe/Bucharest', 'a0',
             'dddddddd-0000-4000-8000-000000000002') $$,
  'a member can add a repeating chore'
);
select is(
  (select created_by::text from public.chores where id = 'c4000000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000001',
  'a chore''s created_by is the signed-in user'
);
select lives_ok(
  $$ update public.chores set assignee_user_id = 'dddddddd-0000-4000-8000-000000000002'
     where id = 'c4000000-0000-4000-8000-000000000001' $$,
  'a chore can be assigned to a co-parent'
);
select throws_ok(
  $$ update public.chores set assignee_user_id = 'dddddddd-0000-4000-8000-000000000003'
     where id = 'c4000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a chore cannot be assigned to someone outside the family'
);
select throws_ok(
  $$ update public.chores set family_id = 'fd000000-0000-4000-8000-00000000000b'
     where id = 'c4000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a chore cannot move to another family'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, rrule, dtstart_local, tzid, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', 'Bad', 'DTSTART:20261130T000000Z;FREQ=DAILY',
             '2026-11-30T00:00', 'UTC', 'a1') $$,
  '23514', null, 'an rrule with DTSTART is refused (§8.6)'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, rrule, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', 'Bad', 'FREQ=DAILY', 'a1') $$,
  '23514', null, 'a repeating chore needs a start and a time zone'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, effort, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', 'Bad', 4, 'a1') $$,
  '23514', null, 'effort is 1 to 3'
);
select lives_ok(
  $$ insert into public.chores (id, family_id, title, due_date, sort_key)
     values ('c4000000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a', 'Call plumber',
             '2026-12-01', 'a1') $$,
  'a member can add a one-off chore with a due date'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from public.chores), 2,
  'the co-parent sees the family''s chores (and not Family B''s)'
);
select throws_ok(
  $$ delete from public.chores $$,
  '42501', null, 'chores cannot be hard-deleted (R19)'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');

select results_eq(
  $$ select title from public.chores $$, array['Carol chore'],
  'a non-member cannot read the family''s chores'
);
select throws_ok(
  $$ insert into public.chores (family_id, title, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', 'Intruder', 'a2') $$,
  '42501', null, 'a non-member cannot add a chore to the family'
);
select is(
  tests.rows_affected($$ update public.chores set title = 'Changed'
                         where family_id = 'fd000000-0000-4000-8000-00000000000a' $$),
  0, 'a non-member cannot edit the family''s chores'
);

-- delete wins (§7): Bob deletes the one-off chore, then Alice's offline edit arrives
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select tests.rows_affected(
  $$ update public.chores set deleted_at = now() where id = 'c4000000-0000-4000-8000-000000000002' $$
);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select tests.rows_affected(
  $$ update public.chores set title = 'Call the plumber' where id = 'c4000000-0000-4000-8000-000000000002' $$
);
select is(
  (select title from public.chores where id = 'c4000000-0000-4000-8000-000000000002'),
  'Call plumber',
  'an edit to a soft-deleted chore is ignored (delete wins)'
);

-- chore_completions -----------------------------------------------------------------------------------------
-- Both parents complete Monday's bins offline; each upload is a PostgREST upsert of the same deterministic id.

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select lives_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_by, completed_at)
     values ('cc500000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-11-30', 'dddddddd-0000-4000-8000-000000000002',
             '2026-11-30T08:00:00Z')
     on conflict (id) do update set family_id = excluded.family_id, chore_id = excluded.chore_id,
       occurrence_date = excluded.occurrence_date, completed_by = excluded.completed_by,
       completed_at = excluded.completed_at $$,
  'a member can complete a chore occurrence'
);
select is(
  (select completed_by::text from public.chore_completions where id = 'cc500000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000001',
  'completed_by is always the signed-in user, whatever the client sends'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select lives_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_by, completed_at)
     values ('cc500000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-11-30', 'dddddddd-0000-4000-8000-000000000002',
             '2026-11-30T09:30:00Z')
     on conflict (id) do update set family_id = excluded.family_id, chore_id = excluded.chore_id,
       occurrence_date = excluded.occurrence_date, completed_by = excluded.completed_by,
       completed_at = excluded.completed_at $$,
  'the co-parent completing the same occurrence merges without an error (§7)'
);
select results_eq(
  $$ select completed_by::text || ' ' || to_char(completed_at at time zone 'UTC', 'HH24:MI')
       from public.chore_completions where deleted_at is null $$,
  array['dddddddd-0000-4000-8000-000000000001 08:00'],
  'one completion remains, and it keeps the first completion''s who and when'
);
select throws_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
     values ('cc500000-0000-4000-8000-0000000000ff', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-11-30', now()) $$,
  '23505', null, 'a second row for the same occurrence (wrong id) is refused, never doubled'
);
select throws_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
     values ('cc500000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-0000000000b1', '2026-11-30', now()) $$,
  '23503', null, 'a completion must point at a chore of the same family'
);
select throws_ok(
  $$ update public.chore_completions set occurrence_date = '2026-12-07'
     where id = 'cc500000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a completion cannot move to another occurrence'
);

-- Uncomplete (soft delete), then Bob completes it again: it's his now.
select tests.rows_affected(
  $$ update public.chore_completions set deleted_at = now() where id = 'cc500000-0000-4000-8000-000000000001' $$
);
select tests.rows_affected(
  $$ update public.chore_completions set deleted_at = null, completed_at = '2026-11-30T10:00:00Z'
     where id = 'cc500000-0000-4000-8000-000000000001' $$
);
select is(
  (select completed_by::text from public.chore_completions
    where id = 'cc500000-0000-4000-8000-000000000001' and deleted_at is null),
  'dddddddd-0000-4000-8000-000000000002',
  'completing again after an uncomplete records the new completer'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select is_empty(
  $$ select id from public.chore_completions $$,
  'a non-member cannot read the family''s completions'
);
select throws_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
     values ('cc500000-0000-4000-8000-000000000003', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-12-07', now()) $$,
  '42501', null, 'a non-member cannot complete the family''s chores'
);

-- lists -----------------------------------------------------------------------------------------------------
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.lists (id, family_id, name, kind, sort_key)
     values ('11500000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a', 'Groceries',
             'shopping', 'a0') $$,
  'a member can add a list'
);
select throws_ok(
  $$ insert into public.lists (family_id, name, kind, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', 'Bad', 'wishlist', 'a1') $$,
  '23514', null, 'a list kind is todo, shopping or packing'
);

-- list_items ------------------------------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.list_items (id, family_id, list_id, text, sort_key)
     values ('11e00000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
             '11500000-0000-4000-8000-000000000001', 'Milk', 'a0') $$,
  'a member can add an item to a family list'
);
select throws_ok(
  $$ insert into public.list_items (family_id, list_id, text, sort_key)
     values ('fd000000-0000-4000-8000-00000000000a', '11500000-0000-4000-8000-0000000000b1', 'Sneaky', 'a1') $$,
  '23503', null, 'an item must belong to a list of the same family'
);
select throws_ok(
  $$ update public.list_items set list_id = '11500000-0000-4000-8000-0000000000b1'
     where id = '11e00000-0000-4000-8000-000000000001' $$,
  '42501', null, 'an item cannot move to another list'
);

-- Both parents tick "Milk" offline; Alice's patch lands first.
select tests.rows_affected(
  $$ update public.list_items set checked_at = '2026-11-30T08:00:00Z',
            checked_by = 'dddddddd-0000-4000-8000-000000000002'
     where id = '11e00000-0000-4000-8000-000000000001' $$
);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select tests.rows_affected(
  $$ update public.list_items set checked_at = '2026-11-30T08:05:00Z',
            checked_by = 'dddddddd-0000-4000-8000-000000000002'
     where id = '11e00000-0000-4000-8000-000000000001' $$
);
select results_eq(
  $$ select checked_by::text || ' ' || to_char(checked_at at time zone 'UTC', 'HH24:MI') from public.list_items $$,
  array['dddddddd-0000-4000-8000-000000000001 08:00'],
  'checked_by is the caller, and a second check of a checked item keeps the first'
);
select tests.rows_affected(
  $$ update public.list_items set checked_at = null where id = '11e00000-0000-4000-8000-000000000001' $$
);
select is(
  (select checked_by from public.list_items where id = '11e00000-0000-4000-8000-000000000001'),
  null::uuid,
  'unchecking clears who checked it'
);
select throws_ok(
  $$ update public.list_items set assignee_user_id = 'dddddddd-0000-4000-8000-000000000003'
     where id = '11e00000-0000-4000-8000-000000000001' $$,
  '42501', null, 'an item cannot be assigned to someone outside the family'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select results_eq(
  $$ select name from public.lists $$, array['Carol list'],
  'a non-member cannot read the family''s lists'
);
select is_empty(
  $$ select id from public.list_items $$,
  'a non-member cannot read the family''s list items'
);
select is(
  tests.rows_affected($$ update public.list_items set text = 'Changed' $$),
  0, 'a non-member cannot edit the family''s list items'
);

select * from finish();
rollback;
