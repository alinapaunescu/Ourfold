-- create_family, create_invite, accept_invite, leave_family, remove_member.
-- Olive creates a family; Adam joins by invite; Cara is a caregiver; Eve and Fay are outsiders.
-- Values produced along the way are kept in custom settings (tests.family, tests.code_*) for later steps.
begin;
select plan(27);

select tests.create_user('dddddddd-0000-4000-8000-000000000001', 'olive@test.local', 'Olive');
select tests.create_user('dddddddd-0000-4000-8000-000000000002', 'adam@test.local', 'Adam');
select tests.create_user('dddddddd-0000-4000-8000-000000000003', 'cara@test.local', 'Cara');
select tests.create_user('dddddddd-0000-4000-8000-000000000004', 'eve@test.local', 'Eve');
select tests.create_user('dddddddd-0000-4000-8000-000000000005', 'fay@test.local', 'Fay');

-- create_family -------------------------------------------------------------------------------------
select tests.authenticate_anon();
select throws_ok(
  $$ select public.create_family('Nope', 'UTC') $$,
  '42501', null, 'a signed-out client cannot create a family'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select throws_ok(
  $$ select public.create_family('Ok', 'Mars/Olympus_Mons') $$,
  '22023', 'invalid_timezone', 'create_family rejects an unknown time zone'
);
select throws_ok(
  $$ select public.create_family('   ', 'UTC') $$,
  '22023', 'invalid_name', 'create_family rejects a blank name'
);

select set_config('tests.family', public.create_family('  The Os  ', 'Europe/Bucharest')::text, true);

select is(
  (select name || '|' || home_timezone from public.families where id = current_setting('tests.family')::uuid),
  'The Os|Europe/Bucharest',
  'create_family creates the family with a trimmed name'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('tests.family')::uuid and user_id = 'dddddddd-0000-4000-8000-000000000001'),
  'owner',
  'the creator becomes the owner'
);

-- create_invite ---------------------------------------------------------------------------------------
select set_config('tests.code_1', public.create_invite(current_setting('tests.family')::uuid), true);

select matches(
  current_setting('tests.code_1'), '^[A-HJ-NP-Z2-9]{6}$',
  'invite codes are 6 characters without 0, O, 1 or I'
);

reset role;
select is(
  (select expires_at - created_at from public.family_invites where code = current_setting('tests.code_1')),
  interval '72 hours',
  'invites expire after 72 hours'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000004');
select throws_ok(
  format('select public.create_invite(%L)', current_setting('tests.family')),
  '42501', 'not_allowed', 'a non-member cannot create an invite'
);

-- accept_invite --------------------------------------------------------------------------------------
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is(
  public.accept_invite('  ' || lower(current_setting('tests.code_1')) || ' '),
  jsonb_build_object('ok', true, 'family_id', current_setting('tests.family')),
  'accept_invite works with lower case and stray spaces and returns the family'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('tests.family')::uuid and user_id = 'dddddddd-0000-4000-8000-000000000002'),
  'adult',
  'the invited person joins as an adult'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000004');
select is(
  public.accept_invite(current_setting('tests.code_1')),
  '{"ok": false, "error": "invite_used"}'::jsonb,
  'an invite can only be used once'
);
select is(
  public.accept_invite('ZZZZZZ'),
  '{"ok": false, "error": "invalid_code"}'::jsonb,
  'an unknown code is rejected'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select set_config('tests.code_2', public.create_invite(current_setting('tests.family')::uuid), true);
select set_config('tests.code_3', public.create_invite(current_setting('tests.family')::uuid), true);
select set_config('tests.code_4', public.create_invite(current_setting('tests.family')::uuid), true);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is(
  public.accept_invite(current_setting('tests.code_2')),
  '{"ok": false, "error": "already_member"}'::jsonb,
  'someone already in the family cannot accept another invite to it'
);

reset role;
select is(
  (select accepted_at from public.family_invites where code = current_setting('tests.code_2')),
  null,
  'a rejected accept does not use up the invite'
);
update public.family_invites set expires_at = now() - interval '1 minute'
where code = current_setting('tests.code_3');

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000005');
select is(
  public.accept_invite(current_setting('tests.code_3')),
  '{"ok": false, "error": "invite_expired"}'::jsonb,
  'an expired invite is rejected'
);

-- Eve has already failed twice above; eight more failures hit the limit of ten per hour.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000004');
select public.accept_invite('WRONG' || n) from generate_series(2, 9) as n;
select is(
  public.accept_invite(current_setting('tests.code_4')),
  '{"ok": false, "error": "too_many_attempts"}'::jsonb,
  'after 10 failed attempts in an hour even a valid code is refused'
);

reset role;
select is(
  (select accepted_at from public.family_invites where code = current_setting('tests.code_4')),
  null,
  'a throttled attempt does not use up the invite'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000005');
select is(
  public.accept_invite(current_setting('tests.code_4')) ->> 'ok',
  'true',
  'the guessing limit is per user: someone else can still join'
);

-- caregiver ----------------------------------------------------------------------------------------
reset role;
insert into public.family_members (family_id, user_id, role)
values (current_setting('tests.family')::uuid, 'dddddddd-0000-4000-8000-000000000003', 'caregiver');

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select throws_ok(
  format('select public.create_invite(%L)', current_setting('tests.family')),
  '42501', 'not_allowed', 'a caregiver cannot invite people'
);

-- remove_member / leave_family -------------------------------------------------------------------------
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select throws_ok(
  format('select public.remove_member(%L, %L)', current_setting('tests.family'), 'dddddddd-0000-4000-8000-000000000003'),
  '42501', 'not_allowed', 'only an owner can remove members'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select lives_ok(
  format('select public.remove_member(%L, %L)', current_setting('tests.family'), 'dddddddd-0000-4000-8000-000000000002'),
  'an owner can remove a member'
);
select throws_ok(
  format('select public.leave_family(%L)', current_setting('tests.family')),
  'P0001', 'last_owner', 'the last owner cannot leave while others are still in the family'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is_empty(
  $$ select id from public.families $$,
  'a removed member no longer sees the family'
);
select throws_ok(
  format('select public.leave_family(%L)', current_setting('tests.family')),
  'P0001', 'not_a_member', 'leaving a family you are not in is an error'
);

-- With a second owner, the first owner may leave.
reset role;
update public.family_members set role = 'owner'
where family_id = current_setting('tests.family')::uuid and user_id = 'dddddddd-0000-4000-8000-000000000003';

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select lives_ok(
  format('select public.leave_family(%L)', current_setting('tests.family')),
  'an owner can leave when another owner remains'
);

-- Fay (adult) and Cara (owner) remain. Fay leaves, then Cara is alone and leaves: the family closes.
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000005');
select public.leave_family(current_setting('tests.family')::uuid);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select public.leave_family(current_setting('tests.family')::uuid);

reset role;
select isnt(
  (select deleted_at from public.families where id = current_setting('tests.family')::uuid),
  null,
  'when the last member leaves, the family is closed'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is(
  public.accept_invite(current_setting('tests.code_2')),
  '{"ok": false, "error": "invalid_code"}'::jsonb,
  'invites to a closed family stop working'
);

select * from finish();
rollback;
