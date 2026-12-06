-- D10 (migration 0020): notes about a baby. RLS (members read and write, a non-member can't), the shape checks,
-- the link to a growth measurement of the same child, edited_by stamped by the server, delete wins, no hard
-- delete. Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(23);

select tests.create_user('aaaaaaaa-0000-4000-8000-0000000000a1', 'alice@test.local', 'Alice');
select tests.create_user('aaaaaaaa-0000-4000-8000-0000000000a2', 'bob@test.local', 'Bob');
select tests.create_user('aaaaaaaa-0000-4000-8000-0000000000a3', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('fa000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fa000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role) values
  ('fa000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'owner'),
  ('fa000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-0000000000a2', 'adult'),
  ('fa000000-0000-4000-8000-00000000000b', 'aaaaaaaa-0000-4000-8000-0000000000a3', 'owner');
insert into public.children (id, family_id, name, birth_date) values
  ('ca000000-0000-4000-8000-0000000000a1', 'fa000000-0000-4000-8000-00000000000a', 'Ada', '2026-10-01'),
  ('ca000000-0000-4000-8000-0000000000a2', 'fa000000-0000-4000-8000-00000000000a', 'Ben', '2026-10-01'),
  ('ca000000-0000-4000-8000-0000000000b1', 'fa000000-0000-4000-8000-00000000000b', 'Cy', '2026-10-01');

select has_table('public', 'child_notes', 'child_notes exists');

-- Alice writes ------------------------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-0000000000a1');

select lives_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text, pinned, edited_by)
     values ('a0000000-0000-4000-8000-000000000001', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'other', 'Paediatrician: Dr Lee.', true,
             'aaaaaaaa-0000-4000-8000-0000000000a2') $$,
  'a member can add a pinned note'
);
select results_eq(
  $$ select created_by::text, edited_by::text, pinned from public.child_notes
      where id = 'a0000000-0000-4000-8000-000000000001' $$,
  $$ values ('aaaaaaaa-0000-4000-8000-0000000000a1', null::text, true) $$,
  'created_by is the signed-in user and a new note has no editor, whatever the device sent'
);

-- A weight note and its measurement, in one transaction on the device.
select lives_ok(
  $$ insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm)
     values ('9a000000-0000-4000-8000-000000000001', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', '2026-12-06', 4900, 560) $$,
  'a member can add the measurement of a weight note'
);
select lives_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text, measurement_id)
     values ('a0000000-0000-4000-8000-000000000002', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'weight', '', '9a000000-0000-4000-8000-000000000001') $$,
  'a weight note links to its measurement, with no words'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, measurement_id)
     values ('a0000000-0000-4000-8000-000000000090', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a2', 'weight', '9a000000-0000-4000-8000-000000000001') $$,
  '23503', null, 'a note cannot link to another child''s measurement'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, measurement_id)
     values ('a0000000-0000-4000-8000-000000000091', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'weight', '9a000000-0000-4000-8000-0000000000ff') $$,
  '23503', null, 'a note cannot link to a measurement that does not exist'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text)
     values ('a0000000-0000-4000-8000-000000000092', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'mood', 'Happy') $$,
  '23514', null, 'an unknown kind is refused'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text)
     values ('a0000000-0000-4000-8000-000000000093', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'other', repeat('a', 2001)) $$,
  '23514', null, 'a note longer than 2,000 characters is refused'
);
select lives_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text)
     values ('a0000000-0000-4000-8000-000000000003', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'sleep', repeat('z', 2000)) $$,
  'a note of exactly 2,000 characters is kept'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text)
     values ('a0000000-0000-4000-8000-000000000094', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000b1', 'other', 'Not ours') $$,
  '23503', null, 'a note cannot be about another family''s child'
);
select throws_ok(
  $$ update public.child_notes set child_id = 'ca000000-0000-4000-8000-0000000000a2'
      where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a note stays with its child'
);
select throws_ok(
  $$ update public.child_notes set family_id = 'fa000000-0000-4000-8000-00000000000b'
      where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a note cannot move to another family'
);

-- Bob reads and edits -----------------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-0000000000a2');

select is(
  (select count(*)::int from public.child_notes), 3,
  'the co-parent sees the family''s notes'
);
select lives_ok(
  $$ update public.child_notes set text = 'Paediatrician: Dr Lee, Tuesdays.',
       edited_by = 'aaaaaaaa-0000-4000-8000-0000000000a1'
      where id = 'a0000000-0000-4000-8000-000000000001' $$,
  'the co-parent can edit a note'
);
select results_eq(
  $$ select edited_by::text, created_by::text from public.child_notes
      where id = 'a0000000-0000-4000-8000-000000000001' $$,
  $$ values ('aaaaaaaa-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-0000000000a1') $$,
  'edited_by is the signed-in editor, whatever the device sent; created_by stays'
);
select lives_ok(
  $$ update public.child_notes set pinned = false where id = 'a0000000-0000-4000-8000-000000000001' $$,
  'the co-parent can unpin a note'
);
select is(
  (select edited_by::text from public.child_notes where id = 'a0000000-0000-4000-8000-000000000001'),
  'aaaaaaaa-0000-4000-8000-0000000000a2',
  'pinning leaves edited_by as it was'
);

-- Delete wins: Bob deletes the sleep note, then Alice's offline edit arrives.
select tests.rows_affected(
  $$ update public.child_notes set deleted_at = now() where id = 'a0000000-0000-4000-8000-000000000003' $$
);
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-0000000000a1');
select tests.rows_affected(
  $$ update public.child_notes set text = 'Changed' where id = 'a0000000-0000-4000-8000-000000000003' $$
);
select results_eq(
  $$ select left(text, 1), deleted_at is not null from public.child_notes
      where id = 'a0000000-0000-4000-8000-000000000003' $$,
  $$ values ('z', true) $$,
  'an edit to a deleted note is ignored (delete wins)'
);
select throws_ok(
  $$ delete from public.child_notes $$,
  '42501', null, 'notes cannot be hard-deleted (R19)'
);

-- Carol is not a member ---------------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-0000000000a3');

select is_empty(
  $$ select id from public.child_notes $$,
  'a non-member cannot read the family''s notes'
);
select throws_ok(
  $$ insert into public.child_notes (id, family_id, child_id, kind, text)
     values ('a0000000-0000-4000-8000-000000000095', 'fa000000-0000-4000-8000-00000000000a',
             'ca000000-0000-4000-8000-0000000000a1', 'other', 'Hello') $$,
  '42501', null, 'a non-member cannot add a note about the family''s child'
);
select is(
  tests.rows_affected($$ update public.child_notes set text = 'Hi', pinned = true
                         where family_id = 'fa000000-0000-4000-8000-00000000000a' $$),
  0, 'a non-member cannot edit or pin the family''s notes'
);

select * from finish();
rollback;
