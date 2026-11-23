-- 0008: Expo push tokens, one row per device. Not synced. Users see and manage only their own tokens;
-- Edge Functions read them with the service role to send notifications. Hard deletes are fine here
-- (sign-out removes the device's token).

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique check (char_length(token) between 1 and 512),
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.push_tokens is 'Not synced. Owner only.';

create index push_tokens_user on public.push_tokens (user_id);

create trigger push_tokens_set_updated_at before update on public.push_tokens
  for each row execute function private.set_updated_at();

alter table public.push_tokens enable row level security;

revoke all on table public.push_tokens from anon, authenticated;
grant select, insert, delete on table public.push_tokens to authenticated;
grant update (token, platform) on table public.push_tokens to authenticated;

create policy "push_tokens: read own" on public.push_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "push_tokens: insert own" on public.push_tokens
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "push_tokens: update own" on public.push_tokens
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "push_tokens: delete own" on public.push_tokens
  for delete to authenticated
  using (user_id = (select auth.uid()));
