begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

-- Simulates auth user provisioning with Google metadata. Actual OAuth identity
-- verification/linking is performed by GoTrue, not by these SQL fixtures.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values
 ('99999999-1111-4111-8111-111111111111', 'google-user@example.com', '{"provider":"google","providers":["google"]}', '{"full_name":"Google Name","role":"ADMIN","user_id":"someone-else"}'),
 ('99999999-2222-4222-8222-222222222222', 'preferred@example.com', '{}', '{"display_name":"Chosen Name","full_name":"Provider Name"}'),
 ('99999999-3333-4333-8333-333333333333', 'fallback@example.com', '{}', '{"full_name":"  ","name":"Fallback Name"}');

select is((select display_name from public.profiles where id = '99999999-1111-4111-8111-111111111111'), 'Google Name', 'Google full name initializes the profile');
select is((select display_name from public.profiles where id = '99999999-2222-4222-8222-222222222222'), 'Chosen Name', 'explicit display name takes precedence');
select is((select display_name from public.profiles where id = '99999999-3333-4333-8333-333333333333'), 'Fallback Name', 'blank full name falls back to name');
select is((select count(*) from public.spaces where created_by = '99999999-1111-4111-8111-111111111111' and type = 'PERSONAL'), 1::bigint, 'Google signup creates one personal space');
select is((select count(*) from public.space_members m join public.spaces s on s.id = m.space_id where s.created_by = '99999999-1111-4111-8111-111111111111' and m.user_id = s.created_by and m.role = 'OWNER'), 1::bigint, 'metadata cannot change membership identity or OWNER role');
update public.profiles set display_name = 'My Edited Name' where id = '99999999-1111-4111-8111-111111111111';
update auth.users set raw_user_meta_data = '{"full_name":"Updated Google Name"}', raw_app_meta_data = '{"providers":["email","google"]}' where id = '99999999-1111-4111-8111-111111111111';
select is((select display_name from public.profiles where id = '99999999-1111-4111-8111-111111111111'), 'My Edited Name', 'updating provider metadata preserves the edited profile');
select is((select count(*) from public.spaces where created_by = '99999999-1111-4111-8111-111111111111' and type = 'PERSONAL'), 1::bigint, 'provider update does not create a second personal space');
select lives_ok('set constraints all immediate', 'OAuth provisioning satisfies deferred OWNER constraints');
select * from finish();
rollback;
