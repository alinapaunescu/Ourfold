-- The retired member colour clay (#C9845B) is stored as slate (#607D8B), migration 0017.
-- Alice owns Family A; she writes clay through the app's normal paths (her profile and her membership).
begin;
select plan(5);

select tests.create_user('aaaaaaaa-0000-4000-8000-000000000081', 'alice-colour@test.local', 'Alice');

insert into public.families (id, name, home_timezone) values
  ('fa000000-0000-4000-8000-000000000081', 'Family A', 'Europe/Bucharest');
-- Seeded with clay, as rows from before the migration were.
insert into public.family_members (family_id, user_id, role, color) values
  ('fa000000-0000-4000-8000-000000000081', 'aaaaaaaa-0000-4000-8000-000000000081', 'owner', '#C9845B');

select is(
  (select color from public.family_members where user_id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  '#607D8B', 'a membership seeded with clay is stored as slate'
);

select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000081');

update public.profiles set color = '#c9845b' where id = 'aaaaaaaa-0000-4000-8000-000000000081';
select is(
  (select color from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  '#607D8B', 'an old app that picks clay (any case) for its profile gets slate'
);

update public.family_members set color = '#C9845B' where user_id = 'aaaaaaaa-0000-4000-8000-000000000081';
select is(
  (select color from public.family_members where user_id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  '#607D8B', 'an old app that picks clay for its membership gets slate'
);

update public.profiles set color = '#3E8E7E' where id = 'aaaaaaaa-0000-4000-8000-000000000081';
select is(
  (select color from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  '#3E8E7E', 'other colours are kept as chosen'
);

update public.profiles set display_name = 'Alexandra' where id = 'aaaaaaaa-0000-4000-8000-000000000081';
select is(
  (select display_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  'Alexandra', 'updates that don''t touch the colour still work'
);

select * from finish();
rollback;
