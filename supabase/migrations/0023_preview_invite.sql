-- D15 (onboarding): "Join Sam's family?" shows who is in the family before anything happens.
--
-- preview_invite(code) answers with the family's name, its members (name, colour, role) and its children (name,
-- birth date, due date), without joining. It needs a signed-in caller and a live code, and it shares
-- accept_invite()'s guessing protection: a failed preview counts as a failed attempt (10 an hour), so codes can't be
-- tried here any faster than by joining. A successful preview records nothing and doesn't use the code up.
--
-- Returns {"ok": true, "family": {...}, "members": [...], "children": [...]} or {"ok": false, "error": "<key>"}
-- with the same keys as accept_invite(): invalid_code, invite_expired, invite_used, already_member,
-- too_many_attempts. The apps show one message for the first three.

create or replace function public.preview_invite(p_code text)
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

  select count(*) into failures
  from public.invite_attempts
  where user_id = uid and not succeeded and attempted_at > now() - interval '1 hour';
  if failures >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  select i.* into invite
  from public.family_invites i
  join public.families f on f.id = i.family_id and f.deleted_at is null
  where i.code = clean_code;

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

  return jsonb_build_object(
    'ok', true,
    'family', (
      select jsonb_build_object('name', f.name)
      from public.families f where f.id = invite.family_id
    ),
    'members', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'display_name', p.display_name,
          'color', coalesce(m.color, p.color),
          'role', m.role
        ) order by m.joined_at, m.id)
      from public.family_members m
      left join public.profiles p on p.id = m.user_id
      where m.family_id = invite.family_id and m.deleted_at is null
    ), '[]'::jsonb),
    'children', coalesce((
      select jsonb_agg(
        jsonb_build_object('name', c.name, 'birth_date', c.birth_date, 'due_date', c.due_date)
        order by c.created_at, c.id)
      from public.children c
      where c.family_id = invite.family_id and c.deleted_at is null
    ), '[]'::jsonb)
  );
end
$$;

revoke all on function public.preview_invite(text) from public, anon, service_role;
grant execute on function public.preview_invite(text) to authenticated;
