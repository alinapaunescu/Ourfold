-- 0017: retire the member colour "clay" (#C9845B), which is almost the new terracotta accent, and use "slate"
-- (#607D8B) instead (D1, ADR 011).
--
-- * Existing rows are rewritten once below. The audit trigger bumps updated_at, so PowerSync sends the new
--   colour to every phone.
-- * A trigger keeps rewriting clay on insert or update, because an app build from before D1 still offers clay
--   in its colour picker until it is updated.
-- * The app also shows any clay it still has locally as slate (src/ui/theme/memberColor.ts).

create or replace function private.retire_member_colour()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if upper(new.color) = '#C9845B' then
    new.color := '#607D8B';
  end if;
  return new;
end
$$;
revoke all on function private.retire_member_colour() from public;

create trigger profiles_retire_colour before insert or update of color on public.profiles
  for each row execute function private.retire_member_colour();
create trigger family_members_retire_colour before insert or update of color on public.family_members
  for each row execute function private.retire_member_colour();

update public.profiles set color = '#607D8B' where upper(color) = '#C9845B';
update public.family_members set color = '#607D8B' where upper(color) = '#C9845B';
