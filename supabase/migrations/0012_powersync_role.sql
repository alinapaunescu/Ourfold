-- 0012: the database user PowerSync replicates through.
--
-- Created WITHOUT a password and unable to log in, so no secret ever lands in git. On the hosted project the
-- owner turns it on once, in the Supabase SQL Editor:
--   alter role powersync_role with login password '<long random password from the password manager>';
-- and enters the same password in the PowerSync dashboard (manual_tasks.md Part D).
--
-- It may read ONLY the synced tables (the ones in the `powersync` publication, 0010). Every later migration
-- that adds a table to the publication must also run:
--   grant select on public.<table> to powersync_role;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'powersync_role') then
    create role powersync_role with replication bypassrls nologin;
  end if;
end
$$;

grant usage on schema public to powersync_role;

grant select on table
  public.profiles,
  public.families,
  public.family_members,
  public.children,
  public.module_settings,
  public.consents,
  public.duty_shifts
to powersync_role;
