-- StudyLand 0015 — trusted identities in the live town.
--
-- Realtime checks permissions when a client joins a channel, not per message, so a
-- presence key (and everything in the presence payload) is chosen by the client.
-- The town therefore asks the server who each presence key really is and only shows
-- people the server confirms: a real profile in the caller's age group, with public
-- online visibility, not suspended, and not blocked either way. Names, usernames,
-- avatars and companions always come from here, never from the payload.
--
-- Additive and safe on existing projects.

begin;

create or replace function public.town_people(p_ids uuid[])
returns table (user_id uuid, username text, display_name text, avatar jsonb, companion jsonb)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := require_user(); ag text := my_town_age_group();
begin
  if ag is null then raise exception 'age restriction'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 64 then raise exception 'too many ids'; end if;
  return query
    select p.id, p.username::text, p.display_name, p.avatar, p.companion
    from profiles p
    where p.id = any (p_ids)
      and p.id <> u
      and coalesce(p.age_group, 'teen') = ag
      and p.online_visibility = 'everyone'
      and not is_suspended(p.id)
      and not is_blocked_between(u, p.id);
end $$;

revoke execute on function public.town_people(uuid[]) from public, anon;
grant execute on function public.town_people(uuid[]) to authenticated;

commit;
