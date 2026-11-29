-- Accounts created before the signup trigger need the same personal workspace.
begin;

-- Provisioning starts with profiles. Serialize concurrent backfill runs before
-- checking for missing rows, including memberships guarded by a BEFORE trigger.
lock table public.profiles in share row exclusive mode;

insert into public.profiles (id, display_name)
select u.id, left(coalesce(
  nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
  nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
  nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
  nullif(split_part(u.email, '@', 1), ''),
  'MealMate User'
), 80)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

insert into public.spaces (name, type, created_by)
select left(p.display_name, 60) || '''s Space', 'PERSONAL', p.id
from public.profiles p
where not exists (
  select 1 from public.spaces s where s.created_by = p.id and s.type = 'PERSONAL'
);

insert into public.space_members (space_id, user_id, role)
select s.id, s.created_by, 'OWNER'
from public.spaces s
where s.type = 'PERSONAL' and not exists (
  select 1 from public.space_members m
  where m.space_id = s.id and m.user_id = s.created_by and m.role = 'OWNER'
);

commit;
