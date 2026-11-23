-- Who can see and change families, memberships and profiles.
-- Alice owns Family A, Bob is an adult in Family A, Carol owns Family B and is a stranger to A.
begin;
select plan(17);

select tests.create_user('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('aaaaaaaa-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');
select tests.create_user('aaaaaaaa-0000-4000-8000-000000000003', 'carol@test.local', 'Carol');

insert into public.families (id, name, home_timezone) values
  ('fa000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest'),
  ('fa000000-0000-4000-8000-00000000000b', 'Family B', 'America/New_York');
insert into public.family_members (family_id, user_id, role) values
  ('fa000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', 'owner'),
  ('fa000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000002', 'adult'),
  ('fa000000-0000-4000-8000-00000000000b', 'aaaaaaaa-0000-4000-8000-000000000003', 'owner');

-- Alice (member) ------------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000001');

select results_eq(
  $$ select name from public.families $$, array['Family A'],
  'a member sees her own family and no other'
);
select is(
  (select count(*)::int from public.family_members), 2,
  'a member sees every member of her family and nobody else'
);
select set_eq(
  $$ select display_name from public.profiles $$, array['Alice', 'Bob'],
  'a member reads her own profile and co-members'' profiles, not strangers'''
);

-- Carol (non-member of A) ------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000003');

select is_empty(
  $$ select id from public.families where id = 'fa000000-0000-4000-8000-00000000000a' $$,
  'a non-member cannot read the family'
);
select is_empty(
  $$ select id from public.family_members where family_id = 'fa000000-0000-4000-8000-00000000000a' $$,
  'a non-member cannot read the family''s members'
);
select is_empty(
  $$ select id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'a non-member cannot read a stranger''s profile'
);
select is(
  tests.rows_affected($$ update public.families set name = 'Hacked'
                         where id = 'fa000000-0000-4000-8000-00000000000a' $$),
  0, 'a non-member cannot rename the family'
);
select throws_ok(
  $$ insert into public.family_members (family_id, user_id, role)
     values ('fa000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000003', 'owner') $$,
  '42501', null, 'a non-member cannot add herself to a family directly'
);

-- Bob (adult member) ---------------------------------------------------------------------------------
select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000002');

select is(
  tests.rows_affected($$ update public.families set name = 'The A Team'
                         where id = 'fa000000-0000-4000-8000-00000000000a' $$),
  1, 'an adult member can rename the family'
);
select throws_ok(
  $$ update public.family_members set role = 'owner' where user_id = 'aaaaaaaa-0000-4000-8000-000000000002' $$,
  '42501', null, 'a member cannot change his own role'
);
select is(
  tests.rows_affected($$ update public.family_members set color = '#22C55E'
                         where user_id = 'aaaaaaaa-0000-4000-8000-000000000002' $$),
  1, 'a member can change his own colour'
);
select is(
  tests.rows_affected($$ update public.family_members set color = '#22C55E'
                         where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$),
  0, 'a member cannot change another member''s colour'
);
select throws_ok(
  $$ delete from public.family_members where family_id = 'fa000000-0000-4000-8000-00000000000a' $$,
  '42501', null, 'a member cannot hard-delete memberships'
);
select throws_ok(
  $$ insert into public.families (name, home_timezone) values ('Sneaky', 'UTC') $$,
  '42501', null, 'families can only be created through create_family()'
);

-- Signed out -----------------------------------------------------------------------------------------
select tests.authenticate_anon();

select throws_ok(
  $$ select * from public.families $$,
  '42501', null, 'a signed-out client cannot read families at all'
);

-- Bob after he is removed ------------------------------------------------------------------------------
reset role;
update public.family_members set deleted_at = now()
where user_id = 'aaaaaaaa-0000-4000-8000-000000000002';

select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000002');

select is_empty(
  $$ select id from public.families $$,
  'a removed member loses access to the family immediately'
);
select is_empty(
  $$ select id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'a removed member can no longer read former co-members'' profiles'
);

select * from finish();
rollback;
