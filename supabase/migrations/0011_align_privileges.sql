-- 0011: make privileges identical on the local stack and the hosted project.
--
-- The hosted project grants new public tables to the API roles almost nothing by default, while the local
-- Docker stack still grants everything. Tests on the local stack must behave like production, so:
--   * new tables, sequences and functions get no privileges for anon / authenticated unless a migration
--     grants them explicitly (every migration already does),
--   * the service role (Edge Functions, account deletion; bypasses RLS) gets plain read/write on tables and
--     nothing else, on existing and future tables alike. It does not call the client RPCs.

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;

revoke all on all tables in schema public from service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

revoke all on all sequences in schema public from anon, authenticated, service_role;
grant usage, select on all sequences in schema public to service_role;

revoke all on function public.create_family(text, text) from service_role;
revoke all on function public.leave_family(uuid) from service_role;
revoke all on function public.remove_member(uuid, uuid) from service_role;
revoke all on function public.create_invite(uuid) from service_role;
revoke all on function public.accept_invite(text) from service_role;
