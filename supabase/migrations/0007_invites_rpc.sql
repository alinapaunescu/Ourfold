-- 0007: family invites. Not synced and never readable by clients: only create_invite() and accept_invite().
--
-- Codes are 6 characters from a 32-character alphabet without the look-alikes 0 O 1 I
-- (about a billion combinations), single use, valid for 72 hours.
--
-- Guessing protection: each user gets at most 10 failed accept attempts per hour. accept_invite() therefore
-- reports failures in its return value instead of raising, because raising would roll back the record of
-- the failed attempt.

create table public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid not null
);

create table public.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);

create index invite_attempts_recent on public.invite_attempts (user_id, attempted_at);

comment on table public.family_invites is 'Not synced. No client access; RPC only.';
comment on table public.invite_attempts is 'Not synced. No client access; rate-limits accept_invite().';

alter table public.family_invites enable row level security;
alter table public.invite_attempts enable row level security;
revoke all on table public.family_invites from anon, authenticated;
revoke all on table public.invite_attempts from anon, authenticated;
-- No policies on purpose: RLS with no policy denies every row to client roles.

create or replace function public.create_invite(p_family_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  random_bytes bytea;
  new_code text;
  tries int := 0;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if private.family_role(p_family_id) is null
     or private.family_role(p_family_id) not in ('owner', 'adult') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  loop
    tries := tries + 1;
    random_bytes := extensions.gen_random_bytes(6);
    new_code := '';
    for i in 0..5 loop
      -- 256 is a multiple of 32, so every character is equally likely.
      new_code := new_code || substr(alphabet, (get_byte(random_bytes, i) % 32) + 1, 1);
    end loop;

    begin
      insert into public.family_invites (family_id, code, expires_at, created_by)
      values (p_family_id, new_code, now() + interval '72 hours', uid);
      return new_code;
    exception when unique_violation then
      if tries >= 5 then
        raise;
      end if;
    end;
  end loop;
end
$$;

-- Returns {"ok": true, "family_id": "<uuid>"} or {"ok": false, "error": "<key>"} where key is one of
-- invalid_code, invite_expired, invite_used, already_member, too_many_attempts.
create or replace function public.accept_invite(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  failures int;
  invite public.family_invites%rowtype;
  outcome text;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  delete from public.invite_attempts
  where user_id = uid and attempted_at < now() - interval '1 day';

  select count(*) into failures
  from public.invite_attempts
  where user_id = uid and not succeeded and attempted_at > now() - interval '1 hour';
  if failures >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  select i.* into invite
  from public.family_invites i
  join public.families f on f.id = i.family_id and f.deleted_at is null
  where i.code = clean_code
  for update of i;

  if not found then
    outcome := 'invalid_code';
  elsif invite.accepted_at is not null then
    outcome := 'invite_used';
  elsif invite.expires_at <= now() then
    outcome := 'invite_expired';
  elsif exists (
    select 1 from public.family_members m
    where m.family_id = invite.family_id and m.user_id = uid and m.deleted_at is null
  ) then
    outcome := 'already_member';
  end if;

  if outcome is not null then
    insert into public.invite_attempts (user_id, succeeded) values (uid, false);
    return jsonb_build_object('ok', false, 'error', outcome);
  end if;

  perform 1 from public.families where id = invite.family_id for update;

  insert into public.family_members (family_id, user_id, role)
  values (invite.family_id, uid, 'adult');

  update public.family_invites
  set accepted_by = uid, accepted_at = now()
  where id = invite.id;

  insert into public.invite_attempts (user_id, succeeded) values (uid, true);
  return jsonb_build_object('ok', true, 'family_id', invite.family_id);
end
$$;

revoke all on function public.create_invite(uuid) from public, anon;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.create_invite(uuid) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
