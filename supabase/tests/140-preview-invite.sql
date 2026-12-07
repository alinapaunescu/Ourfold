-- D15 (migration 0023): preview_invite() shows who is in a family before joining, without joining or using the
-- code up. Failed previews count toward accept_invite()'s 10-an-hour limit.
-- Olive owns Family A (with a baby, Robin) and invites; Adam previews and joins; Eve guesses.
begin;
select plan(12);

select tests.create_user('dddddddd-0000-4000-8000-000000000001', 'olive@test.local', 'Olive');
select tests.create_user('dddddddd-0000-4000-8000-000000000002', 'adam@test.local', 'Adam');
select tests.create_user('dddddddd-0000-4000-8000-000000000003', 'eve@test.local', 'Eve');

update public.profiles set color = '#9B6BC2' where id = 'dddddddd-0000-4000-8000-000000000001';

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000001');
select set_config('tests.family', public.create_family('The Os', 'Europe/Bucharest')::text, true);
insert into public.children (id, family_id, name, birth_date, birth_tz, due_date, created_by)
values ('c1400000-0000-4000-8000-000000000001', current_setting('tests.family')::uuid, 'Robin', '2026-10-15',
        'Europe/Bucharest', '2026-11-12', 'dddddddd-0000-4000-8000-000000000001');
select set_config('tests.code', public.create_invite(current_setting('tests.family')::uuid), true);

select tests.authenticate_anon();
select throws_ok(
  format('select public.preview_invite(%L)', current_setting('tests.code')),
  '42501', null, 'a signed-out client cannot preview an invite'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is(
  (public.preview_invite(lower(current_setting('tests.code'))) -> 'family' ->> 'name'),
  'The Os',
  'a live code shows the family name (lower case is fine)'
);
select is(
  (public.preview_invite(current_setting('tests.code')) -> 'members'),
  '[{"display_name": "Olive", "color": "#9B6BC2", "role": "owner"}]'::jsonb,
  'it shows the members with their colours and roles'
);
select is(
  (public.preview_invite(current_setting('tests.code')) -> 'children'),
  '[{"name": "Robin", "birth_date": "2026-10-15", "due_date": "2026-11-12"}]'::jsonb,
  'it shows the children with their dates'
);

reset role;
select is(
  (select accepted_at from public.family_invites where code = current_setting('tests.code')),
  null,
  'previewing does not use the code up'
);
select is(
  (select count(*)::int from public.family_members
    where user_id = 'dddddddd-0000-4000-8000-000000000002' and deleted_at is null),
  0,
  'previewing does not join'
);
select is(
  (select count(*)::int from public.invite_attempts where user_id = 'dddddddd-0000-4000-8000-000000000002'),
  0,
  'a successful preview records no attempt'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select is(
  public.preview_invite('ZZZZZZ'),
  '{"ok": false, "error": "invalid_code"}'::jsonb,
  'a wrong code says invalid_code'
);
reset role;
select is(
  (select count(*)::int from public.invite_attempts
    where user_id = 'dddddddd-0000-4000-8000-000000000003' and not succeeded),
  1,
  'a failed preview counts as a failed attempt'
);
insert into public.invite_attempts (user_id, succeeded)
select 'dddddddd-0000-4000-8000-000000000003', false from generate_series(1, 9);
select tests.authenticate_as('dddddddd-0000-4000-8000-000000000003');
select is(
  public.preview_invite(current_setting('tests.code')) ->> 'error',
  'too_many_attempts',
  'after 10 failures in an hour even a live code is refused'
);

select tests.authenticate_as('dddddddd-0000-4000-8000-000000000002');
select is(public.accept_invite(current_setting('tests.code')) ->> 'ok', 'true', 'Adam joins with the code');
select is(
  public.preview_invite(current_setting('tests.code')) ->> 'error',
  'invite_used',
  'a used code says invite_used'
);

select * from finish();
rollback;
