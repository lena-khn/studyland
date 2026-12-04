-- StudyLand 0014: on hosted Supabase, pgcrypto lives in the `extensions` schema. Functions
-- that hash or generate invite tokens pin search_path, so they must include it.
begin;
alter function public.create_room_invite(uuid, int, int) set search_path = public, extensions;
alter function public.join_room_with_invite(text) set search_path = public, extensions;
commit;
