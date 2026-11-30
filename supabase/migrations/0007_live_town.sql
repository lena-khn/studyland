-- StudyLand 0007 — live multiplayer town.
--
-- * The community is split into small neighbourhoods ("town instances") of 12 homes.
--   Everyone is a resident of one neighbourhood; joining prefers a neighbourhood
--   where a friend already lives. Neighbourhoods are separated by age group
--   (teens and adults never share one); under-13s get a solo town (no access).
-- * Houses are shown only as their owner's existing privacy setting allows
--   (house_visibility: public, or friends for friends). Private homes appear as an
--   anonymous cottage: no name, avatar or layout. Blocked users are never listed.
-- * Live movement uses Supabase Realtime on private `town:<instance id>` channels:
--   Presence for who's here (only people who opted into "show online status" track
--   themselves — enforced in the client) and Broadcast for emotes. Positions are
--   never written to the database.
--
-- Safe to apply on existing projects; nothing is deleted or reset.

begin;

-- ───────────────────────── schema ─────────────────────────
create table if not exists public.town_instances (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  age_group text not null check (age_group in ('teen', 'adult')),
  capacity int not null default 12 check (capacity between 1 and 12),
  created_at timestamptz not null default now()
);
create index if not exists town_instances_age on public.town_instances (age_group, created_at);

create table if not exists public.town_residents (
  instance_id uuid not null references public.town_instances(id) on delete cascade,
  slot int not null check (slot between 1 and 12),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (instance_id, slot)
);

alter table public.town_instances enable row level security;
alter table public.town_residents enable row level security;
-- No direct table policies: everything goes through the functions below.

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.my_town_age_group() returns text
language sql stable security definer set search_path = public as $$
  select case when coalesce(age_group, 'teen') = 'child' then null else coalesce(age_group, 'teen') end
  from profiles where id = auth.uid();
$$;

create or replace function public.can_enter_town(p_instance uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from town_instances i where i.id = p_instance and i.age_group = public.my_town_age_group()
  );
$$;

-- ───────────────────────── joining ─────────────────────────
create or replace function public.join_town() returns table (instance_id uuid, slot int, name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  u uuid := require_user();
  ag text := my_town_age_group();
  inst uuid;
  free_slot int;
  names text[] := array['Maple Lane', 'Peony Path', 'Clover Hill', 'Seashell Harbor', 'Willow Way', 'Sunflower Square', 'Bluebell Bay', 'Honey Hollow'];
  n int;
begin
  if ag is null then raise exception 'age restriction'; end if;

  -- already a resident?
  return query select r.instance_id, r.slot, i.name from town_residents r join town_instances i on i.id = r.instance_id where r.user_id = u;
  if found then return; end if;

  -- prefer a neighbourhood where friends live, then the oldest one with room
  select r.instance_id into inst
  from town_residents r
  join friendships f on f.user_id = u and f.friend_id = r.user_id
  join town_instances i on i.id = r.instance_id and i.age_group = ag
  where (select count(*) from town_residents x where x.instance_id = r.instance_id) < (select c.capacity from town_instances c where c.id = r.instance_id)
  group by r.instance_id order by count(*) desc limit 1;

  if inst is null then
    select i.id into inst from town_instances i
    where i.age_group = ag and (select count(*) from town_residents x where x.instance_id = i.id) < i.capacity
    order by i.created_at limit 1
    for update skip locked;
  end if;

  if inst is null then
    select count(*) into n from town_instances where age_group = ag;
    insert into town_instances (name, age_group)
      values (names[(n % array_length(names, 1)) + 1] || case when n >= array_length(names, 1) then ' ' || (n / array_length(names, 1) + 1)::text else '' end, ag)
      returning id into inst;
  end if;

  perform 1 from town_instances where id = inst for update;
  select s into free_slot from generate_series(1, 12) s
    where not exists (select 1 from town_residents r where r.instance_id = inst and r.slot = s)
    order by s limit 1;
  if free_slot is null then raise exception 'neighbourhood full, please try again'; end if;

  insert into town_residents (instance_id, slot, user_id) values (inst, free_slot, u);
  return query select inst, free_slot, (select i.name from town_instances i where i.id = inst);
end $$;

-- Move your home to another neighbourhood (same age group, must have a free plot).
create or replace function public.move_town_home(p_instance uuid) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); free_slot int; cap int;
begin
  if not can_enter_town(p_instance) then raise exception 'not available'; end if;
  select capacity into cap from town_instances where id = p_instance for update;
  select s into free_slot from generate_series(1, cap) s
    where not exists (select 1 from town_residents r where r.instance_id = p_instance and r.slot = s)
    order by s limit 1;
  if free_slot is null then raise exception 'neighbourhood full'; end if;
  delete from town_residents where user_id = u;
  insert into town_residents (instance_id, slot, user_id) values (p_instance, free_slot, u);
  return free_slot;
end $$;

-- ───────────────────────── browsing ─────────────────────────
create or replace function public.list_town_instances() returns table (id uuid, name text, residents int, friends int, featured int, mine boolean)
language sql stable security definer set search_path = public as $$
  select i.id, i.name,
    (select count(*)::int from town_residents r where r.instance_id = i.id),
    (select count(*)::int from town_residents r join friendships f on f.user_id = auth.uid() and f.friend_id = r.user_id where r.instance_id = i.id),
    (select count(*)::int from town_residents r join profiles p on p.id = r.user_id where r.instance_id = i.id and p.showcase_opt_in),
    exists (select 1 from town_residents r where r.instance_id = i.id and r.user_id = auth.uid())
  from town_instances i
  where i.age_group = public.my_town_age_group()
  order by 6 desc, 4 desc, 5 desc, i.created_at
  limit 40;
$$;

-- Residents of a neighbourhood. Layout, name and avatar only when the owner's privacy allows it.
create or replace function public.list_town_residents(p_instance uuid)
returns table (slot int, user_id uuid, display_name text, avatar jsonb, companion jsonb, layout jsonb, visible boolean, is_friend boolean, featured boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := require_user();
begin
  if not can_enter_town(p_instance) then raise exception 'not available'; end if;
  return query
    with r as (
      select t.slot, t.user_id, p.display_name, p.avatar, p.companion, p.showcase_opt_in,
        (t.user_id = u or p.house_visibility = 'public' or (p.house_visibility = 'friends' and are_friends(u, t.user_id))) as vis,
        are_friends(u, t.user_id) as fr
      from town_residents t join profiles p on p.id = t.user_id
      where t.instance_id = p_instance and not is_blocked_between(u, t.user_id)
    )
    select r.slot,
      case when r.vis or r.fr then r.user_id end,
      case when r.vis or r.fr then r.display_name end,
      case when r.vis or r.fr then r.avatar end,
      case when r.vis or r.fr then r.companion end,
      case when r.vis then h.layout end,
      r.vis, r.fr, r.showcase_opt_in and r.vis,
      case when r.vis then h.updated_at end
    from r left join user_houses h on h.user_id = r.user_id
    order by r.slot;
end $$;

-- ───────────────────────── realtime authorisation ─────────────────────────
-- Private `town:<uuid>` channels: only signed-in users of the matching age group.
drop policy if exists "town channel access" on realtime.messages;
drop policy if exists "town channel send" on realtime.messages;
create policy "town channel access" on realtime.messages for select to authenticated using (
  (select realtime.topic()) like 'town:%' and public.can_enter_town(substring((select realtime.topic()) from 6)::uuid)
);
create policy "town channel send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) like 'town:%' and public.can_enter_town(substring((select realtime.topic()) from 6)::uuid)
);

-- ───────────────────────── grants ─────────────────────────
revoke execute on function public.my_town_age_group(), public.can_enter_town(uuid), public.join_town(), public.move_town_home(uuid),
  public.list_town_instances(), public.list_town_residents(uuid) from public, anon;
grant execute on function public.can_enter_town(uuid), public.join_town(), public.move_town_home(uuid),
  public.list_town_instances(), public.list_town_residents(uuid) to authenticated;

commit;
