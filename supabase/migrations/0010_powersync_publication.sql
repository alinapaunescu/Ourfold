-- 0010: the logical-replication publication PowerSync reads from.
-- Only synced tables belong here. family_invites, invite_attempts and push_tokens are deliberately left out.
-- Later phases add their tables in their own migrations:
--   alter publication powersync add table public.<table>;

create publication powersync for table
  public.profiles,
  public.families,
  public.family_members,
  public.children,
  public.module_settings,
  public.consents,
  public.duty_shifts;
