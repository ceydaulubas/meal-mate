-- Google names are used only on initial provisioning. Linking an identity to
-- an existing auth user does not create another profile/space or overwrite names.
begin;

create or replace function private.initialize_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_personal_space_id uuid;
begin
  v_display_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'MealMate User'
    ),
    80
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_display_name);

  insert into public.spaces (name, type, created_by)
  values (left(v_display_name, 60) || '''s Space', 'PERSONAL', new.id)
  returning id into v_personal_space_id;

  insert into public.space_members (space_id, user_id, role)
  values (v_personal_space_id, new.id, 'OWNER');

  return new;
end;
$$;

revoke all on function private.initialize_new_user() from public, anon, authenticated;

commit;
