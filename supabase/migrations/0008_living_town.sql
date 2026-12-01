-- StudyLand 0008 — living town & live community.
--
-- * list_town_homes(): like list_town_residents (0007) but also returns the owner's
--   username and a little property info (land size, how many things they've placed,
--   last update). Same privacy rules: layout/name/username only when the owner's
--   house_visibility allows it (or you're friends, for the name), never for blocked
--   users, never across age groups.
-- * Community presence: private `community:<age group>` realtime channels so people who
--   opted into "show online status" can see who else is around. Teens and adults never
--   share a presence channel; under-13s and suspended members can't join.
-- * New community categories (Study together, Garden inspiration, Community events,
--   Personal achievements is the existing 'achievements' channel).
--
-- Additive and safe on existing projects: nothing is dropped or reset.

begin;

-- ───────────────────────── town homes ─────────────────────────
create or replace function public.list_town_homes(p_instance uuid)
returns table (
  slot int, user_id uuid, username text, display_name text, avatar jsonb, companion jsonb, layout jsonb,
  visible boolean, is_friend boolean, featured boolean, updated_at timestamptz, land_size int, item_count int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := require_user();
begin
  if not can_enter_town(p_instance) then raise exception 'not available'; end if;
  return query
    with r as (
      select t.slot, t.user_id, p.username::text as username, p.display_name, p.avatar, p.companion, p.showcase_opt_in,
        (t.user_id = u or p.house_visibility = 'public' or (p.house_visibility = 'friends' and are_friends(u, t.user_id))) as vis,
        are_friends(u, t.user_id) as fr
      from town_residents t join profiles p on p.id = t.user_id
      where t.instance_id = p_instance and not is_blocked_between(u, t.user_id)
    )
    select r.slot,
      case when r.vis or r.fr then r.user_id end,
      case when r.vis or r.fr then r.username end,
      case when r.vis or r.fr then r.display_name end,
      case when r.vis or r.fr then r.avatar end,
      case when r.vis or r.fr then r.companion end,
      case when r.vis then h.layout end,
      r.vis, r.fr, r.showcase_opt_in and r.vis,
      case when r.vis then h.updated_at end,
      case when r.vis then h.land_size end,
      case when r.vis then coalesce(jsonb_array_length(case when jsonb_typeof(h.layout->'objects') = 'array' then h.layout->'objects' end), 0) end
    from r left join user_houses h on h.user_id = r.user_id
    order by r.slot;
end $$;

revoke execute on function public.list_town_homes(uuid) from public, anon;
grant execute on function public.list_town_homes(uuid) to authenticated;

-- ───────────────────────── community presence ─────────────────────────
create or replace function public.can_enter_community_presence(p_group text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and coalesce(p.age_group, 'teen') <> 'child'
      and coalesce(p.age_group, 'teen') = p_group
      and (p.community_suspended_until is null or p.community_suspended_until < now())
  );
$$;
revoke execute on function public.can_enter_community_presence(text) from public, anon;
grant execute on function public.can_enter_community_presence(text) to authenticated;

drop policy if exists "community presence access" on realtime.messages;
drop policy if exists "community presence send" on realtime.messages;
create policy "community presence access" on realtime.messages for select to authenticated using (
  (select realtime.topic()) like 'community:%' and public.can_enter_community_presence(substring((select realtime.topic()) from 11))
);
create policy "community presence send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) like 'community:%' and public.can_enter_community_presence(substring((select realtime.topic()) from 11))
);

-- ───────────────────────── categories ─────────────────────────
insert into public.community_channels (slug, name, description, read_only, sort) values
  ('study-together', 'Study together', 'Find study buddies and plan shared sessions. Meet in public study rooms, never share contact details.', false, 2),
  ('garden-inspiration', 'Garden inspiration', 'Flower beds, orchards and cozy outdoor corners.', false, 6),
  ('events', 'Community events', 'Gentle group challenges, study marathons and seasonal festivals.', false, 9)
on conflict (slug) do nothing;

update public.community_channels set name = 'House inspiration' where slug = 'house-showcase' and name = 'House showcase';
update public.community_channels set name = 'Personal achievements' where slug = 'achievements' and name = 'Achievements';

-- ───────────────────────── catalog catch-up ─────────────────────────
-- Shop items that exist in the app catalog (src/engine/catalog.ts) but were never
-- seeded, so buying them on a cloud account failed. Same upsert as 0004.
insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item) values
  ('loveseat', 'Scalloped Loveseat', 'furniture', 60, 'floor', false, 1, null),
  ('display-cabinet', 'Glass Display Cabinet', 'furniture', 48, 'floor', false, 1, null),
  ('toilet', 'Cozy Toilet', 'furniture', 28, 'floor', false, 1, null),
  ('bath-sink', 'Pedestal Basin', 'furniture', 26, 'floor', false, 1, null),
  ('shower', 'Glass Shower', 'furniture', 70, 'floor', false, 2, null),
  ('kitchen-sink', 'Farmhouse Sink', 'kitchen', 45, 'floor', false, 1, null),
  ('balcony-planter', 'Balcony Flower Box', 'plant', 16, 'any', false, 1, null),
  ('patio-set', 'Bistro Patio Set', 'garden', 55, 'outdoor', false, 1, null),
  ('street-lamp', 'Old Town Street Lamp', 'garden', 32, 'outdoor', false, 1, null),
  ('pillar', 'Ivy Stone Column', 'garden', 30, 'any', false, 1, null),
  ('garden-bridge', 'Arched Garden Bridge', 'garden', 65, 'outdoor', false, 2, null),
  ('stepping-stones', 'Stepping Stones', 'garden', 6, 'outdoor', false, 1, null),
  ('companion-dog', 'Biscuit the Puppy', 'companion', 100, 'none', true, 1, null),
  ('companion-fox', 'Maple the Fox', 'companion', 180, 'none', true, 1, null),
  ('companion-duckling', 'Sunny the Duckling', 'companion', 80, 'none', true, 1, null)
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price, placement = excluded.placement, one_time = excluded.one_time, min_level = excluded.min_level, requires_item = excluded.requires_item;

commit;
