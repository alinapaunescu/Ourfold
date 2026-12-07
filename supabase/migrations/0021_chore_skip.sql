-- D11: "Skip this time" (ourfold-home.html, Chores). A skip moves a repeating chore on without credit to anyone.
--
-- A skip is a chore_completions row with skipped = true. It has the same stable id as a tick,
-- uuidv5(chore_id, occurrence_date), so a tick and a skip of the same occurrence can never both exist (the
-- one-per-occurrence unique key from 0014 holds too).
--   * When both parents act on one occurrence, the first upload wins, as with two ticks: while the row stays live,
--     completion_owner now also keeps the first row's `skipped`, so a later tick can't turn a skip into a done
--     (or the other way round). The app shows the partner's result ("Alex did this at 14:02").
--   * The app turns a skip into a tick (or back) only through an undo first: soft delete, then undelete.
--   * completed_by / completed_at record who skipped and when, stamped by the server as for a tick.
-- Fair Share (Phase 13) must count only rows with skipped = false: a skipped chore earns nobody credit.
-- RLS is per row, so the 0014 policies cover the new column. The publication, the powersync_role grant and the
-- Sync Streams (`SELECT *`) take the whole table, so nothing else changes.

alter table public.chore_completions
  add column skipped boolean not null default false;

comment on column public.chore_completions.skipped is
  'D11: true = "Skip this time" (moved on, no credit; Fair Share must ignore it). Same stable id as a tick.';

-- BEFORE INSERT/UPDATE on chore_completions. A new or undeleted completion (or skip) is the caller's; while it
-- stays live, a second write for the same occurrence (the other parent's offline upsert) keeps the first one's
-- who, when and whether it was a skip.
create or replace function private.completion_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.deleted_at is null and new.deleted_at is null then
    new.completed_by := old.completed_by;
    new.completed_at := old.completed_at;
    new.skipped := old.skipped;
  elsif new.deleted_at is null and auth.uid() is not null then
    new.completed_by := auth.uid();
  end if;
  return new;
end
$$;

revoke all on function private.completion_owner() from public;
