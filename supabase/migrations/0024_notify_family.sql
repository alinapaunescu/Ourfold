-- 0024: push between parents (D16). The partner messages of the Calendar design ("Notification wording" in
-- docs/design/ourfold-calendar.html) go to the *other* phone through Expo Push, sent by the Edge Function
-- `notify-family`.
--
-- How a message travels:
--   1. Triggers on chores and chore_completions write a row to push_outbox. A trigger knows who made the change
--      (auth.uid() of the upload), which a plain database webhook payload does not: "Alex handed back…" and
--      "Alex finished…" need it.
--   2. A statement trigger on push_outbox kicks the function at once through pg_net (sent after the commit).
--   3. pg_cron runs a sweep every minute. It kicks the function again when rows are waiting: held for quiet nights
--      (22:00–07:00 in the family's home time zone), or left by a failed call. Every 5 minutes it also lets the
--      function look for "isn't done yet" (the creator's "If it's not done by …, tell me").
--   4. The function claims rows (claim_push_outbox), re-checks each one (still assigned, still open, recipient
--      still in the family), applies the recipient's Settings (Tasks given to you, Hide details), and sends.
--
-- Secrets (R5): none here. The kick reads the function URL and a shared secret from Supabase Vault; until the
-- owner adds them (manual_tasks.md H6b) the kick does nothing and rows wait. The function holds the service role
-- key only in its own environment.
--
-- push_outbox is not synced (not in the powersync publication) and clients can't read or write it: RLS on, no
-- policies, no grants to anon or authenticated.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- The outbox ------------------------------------------------------------------------------------------------------

create table public.push_outbox (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('asked', 'finished', 'late', 'handed_back')),
  family_id uuid not null references public.families (id) on delete cascade,
  chore_id uuid not null,
  recipient uuid not null references auth.users (id) on delete cascade,
  -- Who did it ("Sam asked you", "Alex finished"); for 'late', whose task it is (null = Anyone).
  actor uuid references auth.users (id) on delete set null,
  occurrence_date date,
  -- One message per task occurrence for 'finished' and 'late' (ticking, unticking and ticking again tells once).
  dedupe_key text unique,
  send_after timestamptz not null default now(),
  claimed_at timestamptz,
  attempts smallint not null default 0,
  sent_at timestamptz,
  -- 'sent', 'no_tokens', or why it was dropped (e.g. 'done', 'reassigned', 'off'), for debugging.
  outcome text check (char_length(outcome) <= 200),
  created_at timestamptz not null default now()
);

comment on table public.push_outbox is
  'Not synced. Server only (D16): partner messages waiting for the notify-family Edge Function.';

create index push_outbox_waiting on public.push_outbox (send_after) where sent_at is null;

alter table public.push_outbox enable row level security;
revoke all on table public.push_outbox from public, anon, authenticated;
grant select, insert, update, delete on table public.push_outbox to service_role;

-- Kicking the function ------------------------------------------------------------------------------------------

create or replace function private.kick_notify_family(p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'notify_family_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_family_secret';
  if v_url is null or v_secret is null then
    return; -- not set up yet: rows wait in the outbox
  end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('reason', p_reason),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    timeout_milliseconds := 10000
  );
end
$$;
revoke all on function private.kick_notify_family(text) from public;

-- After rows are queued by a parent's change. Rows the function writes itself (the "not done by" check runs as
-- service_role) are sent in the same run, so they don't kick again.
create or replace function private.push_outbox_kick()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    perform private.kick_notify_family('queued');
  end if;
  return null;
end
$$;
revoke all on function private.push_outbox_kick() from public;

create trigger push_outbox_kick after insert on public.push_outbox
  for each statement execute function private.push_outbox_kick();

-- Queueing from chores --------------------------------------------------------------------------------------------
-- "Sam asked you…": a task someone gave someone else, when it's new, comes back, or changes hands.
-- "Alex handed back…": the doer gives back a task someone else gave them (to Anyone, or to the asker).

create or replace function private.queue_chore_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_handed_back boolean := false;
begin
  if new.deleted_at is not null then
    return null;
  end if;

  if tg_op = 'UPDATE'
     and v_actor is not null
     and old.deleted_at is null
     and old.assignee_user_id = v_actor
     and old.assigned_by is not null
     and old.assigned_by <> v_actor
     and new.assignee_user_id is distinct from old.assignee_user_id
     and (new.assignee_user_id is null or new.assignee_user_id = old.assigned_by) then
    v_handed_back := true;
    insert into public.push_outbox (kind, family_id, chore_id, recipient, actor)
    values ('handed_back', new.family_id, new.id, old.assigned_by, v_actor);
  end if;

  if not v_handed_back
     and new.assignee_user_id is not null
     and new.assigned_by is not null
     and new.assignee_user_id <> new.assigned_by
     and (tg_op = 'INSERT'
          or old.deleted_at is not null
          or new.assignee_user_id is distinct from old.assignee_user_id) then
    insert into public.push_outbox (kind, family_id, chore_id, recipient, actor)
    values ('asked', new.family_id, new.id, new.assignee_user_id, new.assigned_by);
  end if;

  return null;
end
$$;
revoke all on function private.queue_chore_push() from public;

create trigger chores_queue_push after insert or update on public.chores
  for each row execute function private.queue_chore_push();

-- Queueing from completions ---------------------------------------------------------------------------------------
-- "Alex finished…": for the creator who switched on "Tell me when it's done", when someone else ticks it. A skip
-- isn't a finish.

create or replace function private.queue_completion_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chore record;
begin
  if new.deleted_at is not null or new.skipped then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.deleted_at is null then
    return null; -- an edit of a live tick, not a new one
  end if;

  select c.family_id, c.created_by, c.notify_when_done
    into v_chore
    from public.chores c
   where c.id = new.chore_id
     and c.deleted_at is null;

  if not found
     or not v_chore.notify_when_done
     or v_chore.created_by is null
     or v_chore.created_by is not distinct from new.completed_by then
    return null;
  end if;

  insert into public.push_outbox (kind, family_id, chore_id, recipient, actor, occurrence_date, dedupe_key)
  values ('finished', v_chore.family_id, new.chore_id, v_chore.created_by, new.completed_by, new.occurrence_date,
          'finished:' || new.chore_id || ':' || new.occurrence_date)
  on conflict (dedupe_key) do nothing;

  return null;
end
$$;
revoke all on function private.queue_completion_push() from public;

create trigger chore_completions_queue_push after insert or update on public.chore_completions
  for each row execute function private.queue_completion_push();

-- The function's claim --------------------------------------------------------------------------------------------
-- Rows ready to send, each claimed by one run (skip locked); a claim older than 5 minutes is taken as failed.
-- Five tries at most.

create or replace function public.claim_push_outbox(p_limit integer default 100)
returns setof public.push_outbox
language sql
security definer
set search_path = ''
as $$
  update public.push_outbox o
     set claimed_at = now(),
         attempts = o.attempts + 1
   where o.id in (
     select w.id
       from public.push_outbox w
      where w.sent_at is null
        and w.send_after <= now()
        and w.attempts < 5
        and (w.claimed_at is null or w.claimed_at < now() - interval '5 minutes')
      order by w.id
      limit least(greatest(p_limit, 1), 500)
        for update skip locked
   )
  returning o.*;
$$;
revoke all on function public.claim_push_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_push_outbox(integer) to service_role;

-- The sweep -------------------------------------------------------------------------------------------------------

create or replace function private.notify_family_sweep()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_outbox where created_at < now() - interval '30 days';

  if exists (
       select 1 from public.push_outbox
        where sent_at is null
          and send_after <= now()
          and attempts < 5
          and (claimed_at is null or claimed_at < now() - interval '5 minutes'))
     or (extract(minute from now())::integer % 5 = 0
         and exists (
           select 1 from public.chores
            where notify_if_not_done_by is not null
              and deleted_at is null)) then
    perform private.kick_notify_family('sweep');
  end if;
end
$$;
revoke all on function private.notify_family_sweep() from public;

select cron.schedule('notify-family-sweep', '* * * * *', 'select private.notify_family_sweep()');
