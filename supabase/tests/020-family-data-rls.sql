-- Family-scoped and user-scoped data: children, module settings, consents, duty shifts, push tokens.
-- Alice and Bob share Family A; Carol owns Family B.
begin;
select plan(23);

select tests.create_user('bbbbbbbb-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');
select tests.create_user('bbbbbbbb-0000-4000-8000-000000000003', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('fb000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fb000000-0000-4000-8000-00000000000b', 'Family B', 'UTC');
insert into public.family_members (family_id, user_id, role) values
  ('fb000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000001', 'owner'),
  ('fb000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000002', 'adult'),
  ('fb000000-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-000000000003', 'owner');

-- children -------------------------------------------------------------------------------------------
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.children (id, family_id, name, due_date, created_by)
     values ('cc000000-0000-4000-8000-000000000001', 'fb000000-0000-4000-8000-00000000000a', 'Robin',
             '2027-03-01', 'bbbbbbbb-0000-4000-8000-000000000002') $$,
  'a member can add a child to her family'
);
select is(
  (select created_by::text from public.children where id = 'cc000000-0000-4000-8000-000000000001'),
  'bbbbbbbb-0000-4000-8000-000000000001',
  'created_by is always the signed-in user, whatever the client sends'
);
select throws_ok(
  $$ update public.children set family_id = 'fb000000-0000-4000-8000-00000000000b'
     where id = 'cc000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'a row cannot be moved to another family'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from public.children), 1,
  'the co-parent sees the child'
);
select throws_ok(
  $$ delete from public.children $$,
  '42501', null, 'children cannot be hard-deleted (soft delete only, R19)'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000003');

select is_empty(
  $$ select id from public.children $$,
  'a non-member cannot read the family''s children'
);
select throws_ok(
  $$ insert into public.children (family_id, name, due_date)
     values ('fb000000-0000-4000-8000-00000000000a', 'Intruder', '2027-01-01') $$,
  '42501', null, 'a non-member cannot add a child to the family'
);
select is(
  tests.rows_affected($$ update public.children set name = 'Changed' $$),
  0, 'a non-member cannot edit the family''s children'
);

-- delete wins (§7): Bob deletes, then Alice's offline edit arrives
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000002');
select tests.rows_affected($$ update public.children set deleted_at = now() $$);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000001');
select tests.rows_affected($$ update public.children set name = 'Robin Jr' $$);

select is(
  (select name from public.children where id = 'cc000000-0000-4000-8000-000000000001'),
  'Robin',
  'an edit to a soft-deleted row is ignored (delete wins)'
);
select lives_ok(
  $$ update public.children set deleted_at = null, name = 'Robin Jr'
     where id = 'cc000000-0000-4000-8000-000000000001' $$,
  'undelete is allowed'
);
select is(
  (select name from public.children where id = 'cc000000-0000-4000-8000-000000000001' and deleted_at is null),
  'Robin Jr',
  'undelete applies the edits sent with it'
);

-- module_settings --------------------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.module_settings (module_id, family_id, enabled)
     values ('household', 'fb000000-0000-4000-8000-00000000000a', true);
     insert into public.module_settings (module_id, user_id, enabled)
     values ('cycle', 'bbbbbbbb-0000-4000-8000-000000000001', true) $$,
  'a member can save family-scope and personal module settings'
);
select throws_ok(
  $$ insert into public.module_settings (module_id, family_id, user_id)
     values ('infant', 'fb000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000001') $$,
  '23514', null, 'a module setting cannot be both family- and user-scoped'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000002');

select results_eq(
  $$ select module_id from public.module_settings $$, array['household'],
  'the partner sees family module settings but not the other parent''s personal ones'
);
select throws_ok(
  $$ insert into public.module_settings (module_id, user_id)
     values ('cycle', 'bbbbbbbb-0000-4000-8000-000000000001') $$,
  '42501', null, 'nobody can write personal settings for someone else'
);

-- consents (user scope) ----------------------------------------------------------------------------------
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000001');
insert into public.consents (id, user_id, kind, policy_version)
values ('c0000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'health_data', '2026-11');
select tests.rows_affected(
  $$ update public.consents set revoked_at = now(), kind = 'something_else' $$
);

select is(
  (select kind || ':' || (revoked_at is not null)::text from public.consents),
  'health_data:true',
  'a consent can be revoked but what was agreed cannot be rewritten'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000002');

select is_empty(
  $$ select id from public.consents $$,
  'the partner cannot read the other parent''s consents'
);

-- duty_shifts ------------------------------------------------------------------------------------------
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.duty_shifts (family_id, user_id, starts_at, ends_at)
     values ('fb000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000002',
             '2026-12-01T20:00:00Z', '2026-12-02T00:00:00Z') $$,
  'a member can put a co-parent on duty'
);
select throws_ok(
  $$ insert into public.duty_shifts (family_id, user_id, starts_at, ends_at)
     values ('fb000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000003',
             '2026-12-01T20:00:00Z', '2026-12-02T00:00:00Z') $$,
  '42501', null, 'nobody outside the family can be put on duty'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000003');

select is_empty(
  $$ select id from public.duty_shifts $$,
  'a non-member cannot read the family''s duty shifts'
);

-- push_tokens ------------------------------------------------------------------------------------------
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000001');
insert into public.push_tokens (token, platform) values ('ExponentPushToken[alice-test]', 'ios');

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-000000000002');

select is_empty(
  $$ select id from public.push_tokens $$,
  'a co-parent cannot read the other parent''s push tokens'
);
select throws_ok(
  $$ insert into public.push_tokens (user_id, token, platform)
     values ('bbbbbbbb-0000-4000-8000-000000000001', 'ExponentPushToken[bob-fake]', 'android') $$,
  '42501', null, 'nobody can register a push token for someone else'
);

-- family_invites ----------------------------------------------------------------------------------------
select throws_ok(
  $$ select * from public.family_invites $$,
  '42501', null, 'invites cannot be read directly, even by members'
);

select * from finish();
rollback;
