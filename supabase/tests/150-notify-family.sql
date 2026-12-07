-- D16 (migration 0024): push between parents. Triggers queue the partner messages in push_outbox with who did it;
-- the notify-family Edge Function claims them. Alice and Bob share Family A.
begin;
select plan(22);

select tests.create_user('eeeeeeee-0000-4000-8000-000000000001', 'alice@test.local', 'Alice');
select tests.create_user('eeeeeeee-0000-4000-8000-000000000002', 'bob@test.local', 'Bob');

insert into public.families (id, name, home_timezone) values
  ('fe000000-0000-4000-8000-00000000000a', 'Family A', 'Europe/Bucharest');
insert into public.family_members (family_id, user_id, role) values
  ('fe000000-0000-4000-8000-00000000000a', 'eeeeeeee-0000-4000-8000-000000000001', 'owner'),
  ('fe000000-0000-4000-8000-00000000000a', 'eeeeeeee-0000-4000-8000-000000000002', 'adult');

-- Without the owner's Vault secrets the kick does nothing (nothing waits in pg_net's queue).
create temporary table queued_before on commit drop as select count(*) as n from net.http_request_queue;
grant select on queued_before to authenticated, service_role;

-- The outbox is server only ---------------------------------------------------------------------------------------

select ok(
  (select relrowsecurity from pg_class where oid = 'public.push_outbox'::regclass),
  'push_outbox has RLS on'
);
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
select throws_ok($$ select count(*) from public.push_outbox $$, '42501', null, 'a parent can''t read the outbox');
select throws_ok(
  $$ select * from public.claim_push_outbox(10) $$, '42501', null, 'a parent can''t claim messages'
);

-- "Sam asked you…" ------------------------------------------------------------------------------------------------

insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id, assigned_by,
                           notify_when_done, notify_if_not_done_by, due_time)
values ('ce000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a', 'Buy nappies', 1,
        '2026-12-04', 'a0', 'eeeeeeee-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000001',
        true, '18:00', '18:00');
insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id)
values ('ce000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a', 'Call nursery', 1,
        '2026-12-04', 'a1', 'eeeeeeee-0000-4000-8000-000000000001');

reset role;
select is(
  (select count(*)::integer from public.push_outbox where kind = 'asked'),
  1,
  'a task given to someone else queues one ask; your own task none'
);
select is(
  (select recipient::text || ' ' || actor::text from public.push_outbox where kind = 'asked'),
  'eeeeeeee-0000-4000-8000-000000000002 eeeeeeee-0000-4000-8000-000000000001',
  'the ask goes to the doer, from the asker'
);
select is(
  (select count(*)::integer from net.http_request_queue),
  (select n::integer from queued_before),
  'without the Vault secrets nothing is sent'
);

-- Editing the title or the time doesn't ask again.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
update public.chores set title = 'Buy nappies (size 3)' where id = 'ce000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select count(*)::integer from public.push_outbox where kind = 'asked'),
  1,
  'an edit that keeps the doer doesn''t ask again'
);

-- "Alex finished…" ------------------------------------------------------------------------------------------------

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
values ('cf000000-0000-4000-8000-000000000001', 'fe000000-0000-4000-8000-00000000000a',
        'ce000000-0000-4000-8000-000000000001', '2026-12-04', '2026-12-04T15:00:00Z');
reset role;
select is(
  (select recipient::text || ' ' || actor::text || ' ' || occurrence_date::text
     from public.push_outbox where kind = 'finished'),
  'eeeeeeee-0000-4000-8000-000000000001 eeeeeeee-0000-4000-8000-000000000002 2026-12-04',
  'a tick tells the creator who asked, naming who did it'
);

-- Unticking and ticking again tells once.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
update public.chore_completions set deleted_at = now() where id = 'cf000000-0000-4000-8000-000000000001';
update public.chore_completions set deleted_at = null where id = 'cf000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select count(*)::integer from public.push_outbox where kind = 'finished'),
  1,
  'untick and tick again: still one message'
);

-- A skip isn't a finish; the creator's own tick tells nobody.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at, skipped)
values ('cf000000-0000-4000-8000-000000000002', 'fe000000-0000-4000-8000-00000000000a',
        'ce000000-0000-4000-8000-000000000001', '2026-12-05', '2026-12-05T15:00:00Z', true);
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
values ('cf000000-0000-4000-8000-000000000003', 'fe000000-0000-4000-8000-00000000000a',
        'ce000000-0000-4000-8000-000000000001', '2026-12-06', '2026-12-06T15:00:00Z');
reset role;
select is(
  (select count(*)::integer from public.push_outbox where kind = 'finished'),
  1,
  'a skip, or the creator''s own tick, queues nothing'
);

-- Without "Tell me when it's done" a tick tells nobody.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id, assigned_by)
values ('ce000000-0000-4000-8000-000000000003', 'fe000000-0000-4000-8000-00000000000a', 'Bins', 1,
        '2026-12-04', 'a2', 'eeeeeeee-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000001');
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
insert into public.chore_completions (id, family_id, chore_id, occurrence_date, completed_at)
values ('cf000000-0000-4000-8000-000000000004', 'fe000000-0000-4000-8000-00000000000a',
        'ce000000-0000-4000-8000-000000000003', '2026-12-04', '2026-12-04T15:00:00Z');
reset role;
select is(
  (select count(*)::integer from public.push_outbox
    where kind = 'finished' and chore_id = 'ce000000-0000-4000-8000-000000000003'),
  0,
  'no "tell me when it''s done": no message'
);

-- "Alex handed back…" ---------------------------------------------------------------------------------------------

-- Bob gives Bins back to Anyone.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
update public.chores set assignee_user_id = null where id = 'ce000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select recipient::text || ' ' || actor::text from public.push_outbox where kind = 'handed_back'),
  'eeeeeeee-0000-4000-8000-000000000001 eeeeeeee-0000-4000-8000-000000000002',
  'the doer handing a task back tells the asker'
);

-- Alice gives it to Bob again (an ask); Bob hands it straight back to her.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
update public.chores
   set assignee_user_id = 'eeeeeeee-0000-4000-8000-000000000002',
       assigned_by = 'eeeeeeee-0000-4000-8000-000000000001'
 where id = 'ce000000-0000-4000-8000-000000000003';
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000002');
update public.chores
   set assignee_user_id = 'eeeeeeee-0000-4000-8000-000000000001',
       assigned_by = 'eeeeeeee-0000-4000-8000-000000000002'
 where id = 'ce000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select count(*)::integer from public.push_outbox
    where chore_id = 'ce000000-0000-4000-8000-000000000003' and kind = 'handed_back'),
  2,
  'handing it back to the asker is a hand-back too'
);
select is(
  (select count(*)::integer from public.push_outbox
    where chore_id = 'ce000000-0000-4000-8000-000000000003' and kind = 'asked'),
  2,
  'the second ask is queued, and the hand-back to the asker isn''t also "Bob asked you"'
);

-- The asker moving their own task to someone else is a new ask, not a hand-back.
select is(
  (select count(*)::integer from public.push_outbox
    where kind = 'handed_back' and actor = 'eeeeeeee-0000-4000-8000-000000000001'),
  0,
  'only the doer can hand back'
);

-- A deleted task queues nothing.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
update public.chores
   set deleted_at = now(), assignee_user_id = 'eeeeeeee-0000-4000-8000-000000000002'
 where id = 'ce000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select count(*)::integer from public.push_outbox
    where chore_id = 'ce000000-0000-4000-8000-000000000003'),
  4,
  'deleting a task queues nothing'
);

-- The function's claim ---------------------------------------------------------------------------------------------

set local role service_role;
select is(
  (select count(*)::integer from public.claim_push_outbox(100)),
  (select count(*)::integer from public.push_outbox),
  'the function claims every waiting message'
);
select is(
  (select count(*)::integer from public.claim_push_outbox(100)),
  0,
  'a claimed message isn''t claimed twice'
);
select is(
  (select min(attempts)::integer from public.push_outbox),
  1,
  'a claim counts as a try'
);
reset role;

-- With the Vault secrets set, a new message kicks the function ---------------------------------------------------

select vault.create_secret('http://notify.test/functions/v1/notify-family', 'notify_family_url');
select vault.create_secret('test-only-not-a-secret', 'notify_family_secret');

select tests.authenticate_as('eeeeeeee-0000-4000-8000-000000000001');
insert into public.chores (id, family_id, title, effort, due_date, sort_key, assignee_user_id, assigned_by)
values ('ce000000-0000-4000-8000-000000000004', 'fe000000-0000-4000-8000-00000000000a', 'Book check-up', 1,
        '2026-12-04', 'a3', 'eeeeeeee-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000001');
reset role;
select is(
  (select count(*)::integer from net.http_request_queue
    where url = 'http://notify.test/functions/v1/notify-family'
      and headers ->> 'x-notify-secret' = 'test-only-not-a-secret'),
  1,
  'a parent''s change kicks the function once, with the shared secret'
);

-- Rows the function writes itself (as service_role) don't kick again.
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
insert into public.push_outbox (kind, family_id, chore_id, recipient, dedupe_key)
values ('late', 'fe000000-0000-4000-8000-00000000000a', 'ce000000-0000-4000-8000-000000000001',
        'eeeeeeee-0000-4000-8000-000000000001', 'late:test');
reset role;
select is(
  (select count(*)::integer from net.http_request_queue where url = 'http://notify.test/functions/v1/notify-family'),
  1,
  'the function''s own rows don''t kick it again'
);

-- The sweep kicks when something waits.
select private.notify_family_sweep();
select is(
  (select count(*)::integer from net.http_request_queue where url = 'http://notify.test/functions/v1/notify-family'),
  2,
  'the sweep kicks the function when a message is waiting'
);

select * from finish();
rollback;
