-- D9: who stopped a timer ("Sam stopped it at 03:21").
--
-- care_events.stopped_by is stamped by the server, like logged_by:
--   * a stop (ended_at goes from null to a time) records the signed-in caller;
--   * "earliest stop wins" (0016) also decides the stopper: when both parents stop the same timer, the earlier
--     stop's ended_at, data and stopped_by are kept, whichever upload arrives last;
--   * undoing a stop (ended_at back to null) clears it;
--   * an insert has no stopper (moments and past entries are logged, not stopped), and any other update keeps it.
-- The column is synced as-is (the care_events stream selects *); the app compares it with the timers this phone
-- stopped to say when the partner's earlier stop won.

alter table public.care_events
  add column stopped_by uuid references auth.users (id) on delete set null;

create or replace function private.care_event_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.logged_by := auth.uid();
    end if;
    new.stopped_by := null;
    return new;
  end if;

  new.logged_by := old.logged_by;
  if old.ended_at is not null
     and new.ended_at is not null
     and new.edited_at is not distinct from old.edited_at then
    if new.ended_at > old.ended_at then
      -- A later stop of a timer someone already stopped: keep the first stop, what it recorded and who made it.
      new.ended_at := old.ended_at;
      new.data := old.data;
      new.stopped_by := old.stopped_by;
    elsif new.ended_at < old.ended_at and auth.uid() is not null then
      -- An earlier stop arriving last wins (0016), so its stopper does too.
      new.stopped_by := auth.uid();
    elsif new.ended_at = old.ended_at then
      new.stopped_by := old.stopped_by;
    end if;
  elsif old.ended_at is null and new.ended_at is not null then
    -- A stop: the caller made it (a service-role write keeps what it sent).
    if auth.uid() is not null then
      new.stopped_by := auth.uid();
    end if;
  elsif new.ended_at is null then
    -- Running (again): nobody has stopped it.
    new.stopped_by := null;
  else
    -- An edit of the times (edited_at set) is not a stop.
    new.stopped_by := old.stopped_by;
  end if;
  return new;
end
$$;

revoke all on function private.care_event_rules() from public;
