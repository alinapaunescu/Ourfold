-- D16 (migration 0025): notify-family checks its caller against the Vault secret, and only the function may ask.
begin;
select plan(7);

select tests.create_user('eeeeeeee-0000-4000-8000-000000000011', 'probe@test.local', 'Probe');

-- A parent can't use the check to probe the secret.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000011');
select throws_ok(
  $$ select public.notify_family_secret_ok('anything-anything-anything-anything') $$,
  '42501', null, 'a parent can''t call the check'
);
select tests.authenticate_anon();
select throws_ok(
  $$ select public.notify_family_secret_ok('anything-anything-anything-anything') $$,
  '42501', null, 'a signed-out caller can''t call the check'
);
reset role;

set local role service_role;
select is(
  public.notify_family_secret_ok('test-only-value-0000000000000000000000000000'),
  false,
  'before the owner makes the secret, nothing matches'
);
reset role;

select vault.create_secret('test-only-value-0000000000000000000000000000', 'notify_family_secret');

set local role service_role;
select is(
  public.notify_family_secret_ok('test-only-value-0000000000000000000000000000'),
  true,
  'the Vault secret matches'
);
select is(
  public.notify_family_secret_ok('test-only-value-0000000000000000000000000001'),
  false,
  'a different value doesn''t'
);
select is(public.notify_family_secret_ok(null), false, 'no value doesn''t');
select is(public.notify_family_secret_ok(''), false, 'an empty value doesn''t');
reset role;

select * from finish();
rollback;
