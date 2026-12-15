-- StudyLand 0027: rooms made before someone gave their age group.
--
-- An account without an age group is treated as a teen, so a room it opened was marked 'teen' and
-- refused the host's adult friends. When the age group is given for the first time, the host's own
-- empty rooms move to it. Rooms that other people are already in are left alone, so nobody is ever
-- put in a room with another age group.
begin;

create or replace function public.age_moves_own_rooms() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.age_group is null and new.age_group in ('teen', 'adult') then
    update study_rooms r set age_group = new.age_group
    where r.owner = new.id and not r.is_public and r.age_group is distinct from new.age_group
      and not exists (select 1 from study_room_members m where m.room_id = r.id and m.user_id <> new.id);
  end if;
  return null;
end $$;
drop trigger if exists age_moves_own_rooms on public.profiles;
create trigger age_moves_own_rooms after update of age_group on public.profiles
  for each row execute function public.age_moves_own_rooms();
revoke all on function public.age_moves_own_rooms() from public, anon, authenticated;

commit;
