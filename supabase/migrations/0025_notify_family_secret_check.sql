-- 0025: notify-family checks its caller against the Vault secret (D16, simpler owner step).
--
-- In 0024 the shared secret lived in two places: Vault (for the database's call) and the function's own
-- NOTIFY_FAMILY_SECRET (to check it), so the owner had to copy it from one to the other. Now the function asks the
-- database whether the secret it was sent is the one in Vault. The secret is made inside the database
-- (manual_tasks.md H6b) and never leaves it: nobody copies it, and it never appears in chat, the dashboard or a
-- shell history.
--
-- Only service_role (the function) may ask, so a parent can't probe the secret through the API.

create or replace function public.notify_family_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.decrypted_secret = p_secret
       from vault.decrypted_secrets s
      where s.name = 'notify_family_secret'
        and length(coalesce(p_secret, '')) >= 32
      limit 1),
    false)
$$;

revoke all on function public.notify_family_secret_ok(text) from public, anon, authenticated;
grant execute on function public.notify_family_secret_ok(text) to service_role;
