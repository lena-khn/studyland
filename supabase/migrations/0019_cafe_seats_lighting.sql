-- StudyLand 0019: the full-room study café.
--
-- * The café room was redrawn as a whole café (window bar, communal table, reading lounge,
--   two café tables and a reading nook by the door), so it now has 18 chairs instead of 12. Room capacity stays capped at 12
--   people, which leaves free chairs to choose from even when the room is full.
-- * Shared lighting: the host can pin the café's light (day, golden hour, night, rain) for
--   everyone in the room. 'auto' keeps the old behaviour (each person's own clock, and rain
--   in the rainy café).
--
-- Additive and safe on existing projects.

begin;

create or replace function public.room_seat_count(p_env text) returns int
language sql immutable as $$
  select case when p_env in ('cafe', 'rainy-cafe') then 18 when p_env = 'library' then 9 when p_env = 'home' then 10 else 8 end;
$$;

alter table public.study_rooms add column if not exists lighting text not null default 'auto'
  check (lighting in ('auto', 'day', 'golden', 'night', 'rain'));

create or replace function public.set_room_lighting(p_room uuid, p_lighting text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not signed in'; end if;
  if p_lighting is null or p_lighting not in ('auto', 'day', 'golden', 'night', 'rain') then raise exception 'unknown lighting'; end if;
  if not exists (select 1 from study_rooms where id = p_room and owner = u and not is_public) then raise exception 'only the host can change the room'; end if;
  update study_rooms set lighting = p_lighting where id = p_room;
end $$;

revoke all on function public.set_room_lighting(uuid, text) from public, anon;
grant execute on function public.set_room_lighting(uuid, text) to authenticated;

commit;
