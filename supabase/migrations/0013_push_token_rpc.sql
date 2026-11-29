-- 0013: register and unregister this device's Expo push token (Phase 4 task 6). Not synced; online-only RPC.
--
-- A token belongs to a device, not a person: when someone signs out and another account signs in on the same
-- phone, the token must move to the new account. RLS can't do that (the new user can't see the old user's row),
-- so register_push_token() runs as security definer: it removes the token from any other account and stores
-- it for the caller. Each user still sees and deletes only their own rows (0008).

create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_token is null or char_length(p_token) not between 1 and 512 then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'invalid_platform' using errcode = '22023';
  end if;

  delete from public.push_tokens where token = p_token and user_id <> uid;

  insert into public.push_tokens (user_id, token, platform)
  values (uid, p_token, p_platform)
  on conflict (token) do update set platform = excluded.platform, updated_at = now();
end
$$;

-- Sign-out removes the device's token so the next account on this phone doesn't get the previous one's pushes.
create or replace function public.unregister_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  delete from public.push_tokens where token = p_token and user_id = uid;
end
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
