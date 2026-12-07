-- D12 (Settings › Family › Leave this family): leaving hands the family over instead of refusing.
--
-- Before: the last owner could not leave while anyone else was still in the family ('last_owner'), and there is no
-- screen to make someone else an owner. Now, as the design says ("Alex becomes the owner"):
--   * the last owner leaving hands ownership to the other adult who joined first;
--   * 'last_owner' stays only when nobody but caregivers would be left (a caregiver can't own a family);
--   * the leaver's open chores become "for anyone" (assignee and assigned_by cleared), so nothing waits on someone
--     who is gone. Completions, logs and notes they made stay: the apps show "a former member" for them.
-- Signature, grants and errors otherwise unchanged (create or replace keeps the privileges of 0003/0011).

create or replace function public.leave_family(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_role text;
  owner_count int;
  other_count int;
  heir uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform 1 from public.families where id = p_family_id and deleted_at is null for update;

  select role into my_role
  from public.family_members
  where family_id = p_family_id and user_id = uid and deleted_at is null;
  if my_role is null then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;

  select count(*) filter (where role = 'owner'), count(*) filter (where user_id <> uid)
  into owner_count, other_count
  from public.family_members
  where family_id = p_family_id and deleted_at is null;

  if my_role = 'owner' and owner_count = 1 and other_count > 0 then
    select id into heir
    from public.family_members
    where family_id = p_family_id and user_id <> uid and deleted_at is null and role = 'adult'
    order by joined_at, id
    limit 1;
    if heir is null then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
    update public.family_members set role = 'owner' where id = heir;
  end if;

  update public.family_members
  set deleted_at = now()
  where family_id = p_family_id and user_id = uid and deleted_at is null;

  -- Their open chores are now for anyone.
  update public.chores
  set assignee_user_id = null, assigned_by = null
  where family_id = p_family_id and assignee_user_id = uid and deleted_at is null;

  -- The last person out closes the family.
  if other_count = 0 then
    update public.families set deleted_at = now() where id = p_family_id;
  end if;
end
$$;
