-- Local development seed only (`supabase db reset` / `supabase start`). Never pushed to a hosted project.
--
-- Two demo parents in "Demo Family" and one child who was due 6 weeks ago and born 2 weeks early.
-- Sign-in (local stack only): alex@example.com / sam@example.com, password ourfold-local-demo
-- Pattern for seeding auth users follows Supabase's local-development docs.

do $$
declare
  alex constant uuid := '11111111-1111-4111-8111-111111111111';
  sam constant uuid := '22222222-2222-4222-8222-222222222222';
  demo_family constant uuid := '33333333-3333-4333-8333-333333333333';
  demo_child constant uuid := '44444444-4444-4444-8444-444444444444';
  person record;
begin
  for person in
    select * from (values (alex, 'alex@example.com', 'Alex'), (sam, 'sam@example.com', 'Sam')) as p (id, email, name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', person.id, 'authenticated', 'authenticated', person.email,
      extensions.crypt('ourfold-local-demo', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', jsonb_build_object('full_name', person.name), now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), person.id, person.id::text,
      jsonb_build_object('sub', person.id::text, 'email', person.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;

  -- Profiles were created by the on_auth_user_created trigger; give them colours.
  update public.profiles set color = '#3B82F6' where id = alex;
  update public.profiles set color = '#F97316' where id = sam;

  insert into public.families (id, name, home_timezone, created_by)
  values (demo_family, 'Demo Family', 'Europe/Bucharest', alex);

  insert into public.family_members (family_id, user_id, role, color, created_by) values
    (demo_family, alex, 'owner', '#3B82F6', alex),
    (demo_family, sam, 'adult', '#F97316', alex);

  insert into public.children (id, family_id, name, due_date, birth_date, birth_tz, created_by)
  values (demo_child, demo_family, 'Robin', current_date - 42, current_date - 56, 'Europe/Bucharest', alex);

  -- Household (Phase 5): the module on, two chores and a shopping list.
  insert into public.module_settings (module_id, family_id, enabled, created_by)
  values ('household', demo_family, true, alex);

  insert into public.chores (id, family_id, title, assignee_user_id, effort, rrule, dtstart_local, tzid, sort_key,
                             created_by) values
    ('55555555-5555-4555-8555-555555555551', demo_family, 'Take out the bins', sam, 1, 'FREQ=WEEKLY;BYDAY=MO',
     to_char(current_date - 14, 'YYYY-MM-DD') || 'T00:00', 'Europe/Bucharest', 'a0', alex),
    ('55555555-5555-4555-8555-555555555552', demo_family, 'Wash the bottles', null, 2, 'FREQ=DAILY',
     to_char(current_date - 7, 'YYYY-MM-DD') || 'T00:00', 'Europe/Bucharest', 'a1', alex);

  insert into public.lists (id, family_id, name, kind, sort_key, created_by)
  values ('66666666-6666-4666-8666-666666666661', demo_family, 'Groceries', 'shopping', 'a0', alex);

  insert into public.list_items (family_id, list_id, text, sort_key, created_by) values
    (demo_family, '66666666-6666-4666-8666-666666666661', 'Nappies', 'a0', alex),
    (demo_family, '66666666-6666-4666-8666-666666666661', 'Milk', 'a1', alex);

  -- Calendar (Phase 6): a weekly swimming lesson for Robin with Sam, and a family day out.
  insert into public.calendar_events (id, family_id, title, dtstart_local, dtend_local, tzid, rrule,
                                      attendee_user_ids, child_id, reminder_minutes, created_by)
  values ('77777777-7777-4777-8777-777777777771', demo_family, 'Baby swimming',
          to_char(current_date - 7, 'YYYY-MM-DD') || 'T10:00', to_char(current_date - 7, 'YYYY-MM-DD') || 'T10:45',
          'Europe/Bucharest', 'FREQ=WEEKLY', jsonb_build_array(sam), demo_child, 30, alex);
  insert into public.calendar_events (id, family_id, title, all_day, start_date, end_date, created_by)
  values ('77777777-7777-4777-8777-777777777772', demo_family, 'Grandparents visit', true, current_date + 3,
          current_date + 4, alex);

  -- Infant (Phase 7): the module on, a night's sleep, two feeds, a diaper and one measurement for Robin.
  insert into public.module_settings (module_id, family_id, enabled, created_by)
  values ('infant', demo_family, true, alex);

  insert into public.care_events (id, family_id, child_id, type, started_at, ended_at, logged_tz, data, logged_by,
                                  created_by) values
    ('88888888-8888-4888-8888-888888888881', demo_family, demo_child, 'sleep', now() - interval '10 hours',
     now() - interval '3 hours', 'Europe/Bucharest', '{}', sam, sam),
    ('88888888-8888-4888-8888-888888888882', demo_family, demo_child, 'breastfeed', now() - interval '5 hours',
     now() - interval '5 hours' + interval '18 minutes', 'Europe/Bucharest',
     '{"side":"both","leftSeconds":600,"rightSeconds":480}', alex, alex),
    ('88888888-8888-4888-8888-888888888883', demo_family, demo_child, 'bottle', now() - interval '2 hours',
     now() - interval '2 hours', 'Europe/Bucharest', '{"ml":120,"content":"breastmilk"}', sam, sam),
    ('88888888-8888-4888-8888-888888888884', demo_family, demo_child, 'diaper', now() - interval '90 minutes',
     now() - interval '90 minutes', 'Europe/Bucharest', '{"kind":"wet"}', alex, alex);

  insert into public.growth_measurements (id, family_id, child_id, measured_on, weight_g, length_mm, head_mm,
                                          created_by)
  values ('99999999-9999-4999-8999-999999999991', demo_family, demo_child, current_date - 3, 4870, 560, 380, alex);
end
$$;
