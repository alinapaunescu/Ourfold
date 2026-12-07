-- D11 (migration 0021): "Skip this time". A skip is the occurrence's one completion row with skipped = true, so a
-- tick and a skip of the same occurrence can't both exist; the first upload wins, and only ticks earn credit.
-- Alice and Bob share Family A; Carol owns Family B. Uploads are PostgREST upserts of the stable id.
begin;
select plan(14);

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

select has_column('public', 'chore_completions', 'skipped', 'chore_completions has skipped');
select col_not_null('public', 'chore_completions', 'skipped', 'skipped is never null');
select col_default_is('public', 'chore_completions', 'skipped', 'false', 'skipped defaults to false');

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
insert into public.chores (id, family_id, title, effort, rrule, dtstart_local, tzid, sort_key)
values ('c4000000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a', 'Bins', 2,
        'FREQ=WEEKLY;BYDAY=MO', '2026-11-30T00:00', 'Europe/Bucharest', 'a0');

-- A tick from an app without the column (or one that leaves it out) is a tick.
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
values ('cc500000-0000-4000-8000-000000000001', 'fd000000-0000-4000-8000-00000000000a',
        'c4000000-0000-4000-8000-000000000001', '2026-11-30', '2026-11-30T08:00:00Z');
select is(
  (select skipped from public.chore_completions where id = 'cc500000-0000-4000-8000-000000000001'),
  false,
  'a completion without skipped is a tick'
);

-- Alice skips the next Monday (online).
select lives_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_by, completed_at,
                                            skipped)
     values ('cc500000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-12-07', 'dddddddd-0000-4000-8000-000000000002',
             '2026-12-07T09:00:00Z', true)
     on conflict (id) do update set family_id = excluded.family_id, chore_id = excluded.chore_id,
       occurrence_date = excluded.occurrence_date, completed_by = excluded.completed_by,
       completed_at = excluded.completed_at, skipped = excluded.skipped $$,
  'a member can skip an occurrence'
);
select is(
  (select completed_by::text || ' ' || skipped::text from public.chore_completions
    where id = 'cc500000-0000-4000-8000-000000000002'),
  'dddddddd-0000-4000-8000-000000000001 true',
  'the skip is the signed-in user''s, whatever the client sends'
);

-- Bob ticked the same Monday offline; his upsert arrives second.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select lives_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_by, completed_at,
                                            skipped)
     values ('cc500000-0000-4000-8000-000000000002', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-12-07', 'dddddddd-0000-4000-8000-000000000002',
             '2026-12-07T09:30:00Z', false)
     on conflict (id) do update set family_id = excluded.family_id, chore_id = excluded.chore_id,
       occurrence_date = excluded.occurrence_date, completed_by = excluded.completed_by,
       completed_at = excluded.completed_at, skipped = excluded.skipped $$,
  'a tick of a skipped occurrence merges without an error'
);
select results_eq(
  $$ select completed_by::text || ' ' || to_char(completed_at at time zone 'UTC', 'HH24:MI') || ' ' || skipped::text
       from public.chore_completions where occurrence_date = '2026-12-07' and deleted_at is null $$,
  array['dddddddd-0000-4000-8000-000000000001 09:00 true'],
  'one row remains: the first (the skip) wins, with its who and when'
);

-- Bob's offline skip of the Monday Alice ticked arrives second: it stays a tick.
select tests.rows_affected(
  $$ update public.chore_completions set skipped = true where id = 'cc500000-0000-4000-8000-000000000001' $$
);
select is(
  (select completed_by::text || ' ' || skipped::text from public.chore_completions
    where id = 'cc500000-0000-4000-8000-000000000001'),
  'dddddddd-0000-4000-8000-000000000001 false',
  'a skip of a ticked occurrence keeps the tick'
);
select throws_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at, skipped)
     values ('cc500000-0000-4000-8000-0000000000ff', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-12-07', now(), false) $$,
  '23505', null, 'a second row for a skipped occurrence (wrong id) is refused: never a tick and a skip'
);

-- Undo the skip (soft delete), then Bob ticks it: an undelete is the new caller's, now a tick.
select tests.rows_affected(
  $$ update public.chore_completions set deleted_at = now() where id = 'cc500000-0000-4000-8000-000000000002' $$
);
select tests.rows_affected(
  $$ update public.chore_completions set deleted_at = null, skipped = false, completed_at = '2026-12-07T10:00:00Z'
     where id = 'cc500000-0000-4000-8000-000000000002' $$
);
select is(
  (select completed_by::text || ' ' || skipped::text from public.chore_completions
    where id = 'cc500000-0000-4000-8000-000000000002' and deleted_at is null),
  'dddddddd-0000-4000-8000-000000000002 false',
  'after an undo, the occurrence can be ticked, and the tick is the new caller''s'
);

-- What Fair Share (Phase 13) may count: ticks only. Skip a third Monday and count.
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at, skipped)
values ('cc500000-0000-4000-8000-000000000003', 'fd000000-0000-4000-8000-00000000000a',
        'c4000000-0000-4000-8000-000000000001', '2026-12-14', now(), true);
select results_eq(
  $$ select occurrence_date::text from public.chore_completions
      where deleted_at is null and not skipped order by occurrence_date $$,
  array['2026-11-30', '2026-12-07'],
  'credit counts only ticks: the skipped Monday earns nobody anything'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select throws_ok(
  $$ insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at, skipped)
     values ('cc500000-0000-4000-8000-000000000004', 'fd000000-0000-4000-8000-00000000000a',
             'c4000000-0000-4000-8000-000000000001', '2026-12-21', now(), true) $$,
  '42501', null, 'a non-member cannot skip the family''s chores'
);
select is_empty(
  $$ select id from public.chore_completions where skipped $$,
  'a non-member cannot read the family''s skips'
);

select * from finish();
rollback;
