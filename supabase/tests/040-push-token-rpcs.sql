-- register_push_token / unregister_push_token (0013).
-- Pia and Quinn share one phone (sign out, sign in); Rex is someone else entirely.
begin;
select plan(10);

select tests.create_user('eeeeeeee-0000-4000-8000-000000000001', 'pia@test.local', 'Pia');
select tests.create_user('eeeeeeee-0000-4000-8000-000000000002', 'quinn@test.local', 'Quinn');
select tests.create_user('eeeeeeee-0000-4000-8000-000000000003', 'rex@test.local', 'Rex');

select tests.authenticate_anon();
select throws_ok(
  $$ select public.register_push_token('ExponentPushToken[shared]', 'android') $$,
  '42501', null, 'a signed-out client cannot register a token'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select throws_ok(
  $$ select public.register_push_token('ExponentPushToken[shared]', 'windows') $$,
  '22023', 'invalid_platform', 'only ios and android tokens are accepted'
);
select throws_ok(
  $$ select public.register_push_token('', 'android') $$,
  '22023', 'invalid_token', 'an empty token is rejected'
);

select public.register_push_token('ExponentPushToken[shared]', 'android');
select public.register_push_token('ExponentPushToken[shared]', 'android');
select is(
  (select count(*)::int from public.push_tokens where token = 'ExponentPushToken[shared]'),
  1,
  'registering the same token twice keeps one row'
);

-- Quinn signs in on the same phone: the token moves to Quinn.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select public.register_push_token('ExponentPushToken[shared]', 'android');
select is(
  (select user_id from public.push_tokens where token = 'ExponentPushToken[shared]'),
  'eeeeeeee-0000-4000-8000-000000000002'::uuid,
  'the token now belongs to the account signed in on the phone'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select is_empty(
  $$ select id from public.push_tokens where token = 'ExponentPushToken[shared]' $$,
  'the previous account no longer has the token'
);

-- Rex can't remove Quinn's token.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000003');
select public.unregister_push_token('ExponentPushToken[shared]');
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
select is(
  (select count(*)::int from public.push_tokens where token = 'ExponentPushToken[shared]'),
  1,
  'unregister only touches the caller''s own token'
);

select public.unregister_push_token('ExponentPushToken[shared]');
select is_empty(
  $$ select id from public.push_tokens where token = 'ExponentPushToken[shared]' $$,
  'sign-out removes the device token'
);

select tests.authenticate_anon();
select throws_ok(
  $$ select public.unregister_push_token('ExponentPushToken[shared]') $$,
  '42501', null, 'a signed-out client cannot unregister'
);

select ok(
  not has_function_privilege('anon', 'public.register_push_token(text, text)', 'execute'),
  'anon has no execute privilege on register_push_token'
);

select * from finish();
rollback;
