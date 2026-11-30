-- StudyLand 0005 — expandable land (block-based), safe for existing users.
--
-- * Land is owned in 2×2-tile blocks stored in `land_blocks` (one row per block;
--   the primary key makes double purchases / overlapping ownership impossible).
-- * Every existing house is backfilled with blocks covering its old square plot,
--   so nobody loses a single tile, item or point. No data is deleted or reset.
-- * New players start with a 6×6 plot (9 blocks).
-- * `purchase_land_blocks` validates and charges atomically in one transaction:
--   connected, unowned, within the world limit and the player's milestone span,
--   price computed on the server, balance never negative.
-- * `validate_house` now checks every floor, wall, roof and object against the
--   owned blocks (irregular shapes, negative coordinates).
-- * Legacy square upgrades (land-10 … land-16) are retired from sale; owners keep them.
--
-- Mirrors src/game/config.ts → LAND and src/engine/land.ts. Keep in sync.
-- After applying, run 0006_item_sizes.sql and re-run 0004_seed.sql (idempotent upserts) for new catalog items.

begin;

-- ───────────────────────── schema ─────────────────────────
alter table public.user_houses drop constraint if exists user_houses_land_size_check;
alter table public.user_houses add constraint user_houses_land_size_check check (land_size between 4 and 64);

create table if not exists public.land_blocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  bx int not null check (bx between -20 and 20),
  by int not null check (by between -20 and 20),
  price int not null default 0 check (price >= 0),
  acquired_at timestamptz not null default now(),
  primary key (user_id, bx, by)
);
alter table public.land_blocks enable row level security;
drop policy if exists "own land blocks readable" on public.land_blocks;
create policy "own land blocks readable" on public.land_blocks for select to authenticated using (user_id = auth.uid());
-- no insert/update/delete policies: blocks change only through SECURITY DEFINER functions below

insert into public.economy_config (key, value) values
  ('land_starter_blocks', 9),
  ('land_bundle_min', 4),
  ('land_bundle_discount_pct', 10),
  ('land_max_block_price', 300)
on conflict (key) do nothing;

update public.item_catalog set active = false where id in ('land-10', 'land-12', 'land-14', 'land-16');

-- ───────────────────────── helpers ─────────────────────────
-- Price of the n-th purchased block (0-based, beyond the starter plot). Mirrors LAND.priceBands.
create or replace function public.land_block_price(n int) returns int language sql immutable as $$
  select least(300, case
    when n < 8 then 50 + n * 6
    when n < 40 then 100 + (n - 8) * 3
    else 200 + (n - 40) * 2 end);
$$;

-- Max plot span (tiles) unlocked at a level. Mirrors LAND.tiers.
create or replace function public.land_tier_span(p_level int) returns int language sql immutable as $$
  select case when p_level >= 14 then 24 when p_level >= 10 then 18 when p_level >= 7 then 14
              when p_level >= 4 then 10 when p_level >= 2 then 8 else 6 end;
$$;

create or replace function public.land_plots_json(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(bx || ',' || by order by bx, by), '[]'::jsonb) from land_blocks where user_id = u;
$$;

-- Grants a free square of blocks at the origin (legacy plots, new players). Idempotent.
create or replace function public.grant_square_blocks(u uuid, p_size int) returns void language plpgsql security definer set search_path = public as $$
declare n int := ceil(least(greatest(p_size, 2), 40) / 2.0);
begin
  insert into land_blocks (user_id, bx, by)
    select u, i, j from generate_series(0, n - 1) i cross join generate_series(0, n - 1) j
    on conflict do nothing;
  update user_houses set land_size = greatest(land_size, n * 2),
    layout = jsonb_set(jsonb_set(layout, '{plots}', land_plots_json(u)), '{land}', to_jsonb(greatest(land_size, n * 2)))
    where user_id = u;
end $$;

-- Is tile (x,y) on land owned by u?
create or replace function public.owns_tile(u uuid, x int, y int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from land_blocks where user_id = u and bx = floor(x / 2.0)::int and by = floor(y / 2.0)::int);
$$;

revoke all on function public.grant_square_blocks(uuid, int) from public, anon, authenticated;
revoke all on function public.owns_tile(uuid, int, int) from public, anon, authenticated;
revoke all on function public.land_plots_json(uuid) from public, anon, authenticated;

-- ───────────────────────── backfill existing houses ─────────────────────────
do $$
declare r record;
begin
  for r in select user_id, land_size from public.user_houses loop
    perform public.grant_square_blocks(r.user_id, r.land_size);
  end loop;
end $$;

-- ───────────────────────── purchase ─────────────────────────
create or replace function public.purchase_land_blocks(p_blocks text[], p_request uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := require_user(); w coin_wallets; k text; bx_ int; by_ int; owned_n int; total int := 0; i int := 0;
  pending text[]; still text[]; progressed boolean; span_w int; span_h int; lim int; disc int := 0; ox int[]; oy int[];
begin
  if exists (select 1 from coin_transactions where user_id = u and idempotency_key = 'land:' || p_request) then
    return wallet_json(u) || jsonb_build_object('plots', land_plots_json(u));
  end if;
  if p_blocks is null or cardinality(p_blocks) = 0 or cardinality(p_blocks) > 64 then raise exception 'invalid land request'; end if;
  if (select count(distinct x) from unnest(p_blocks) x) <> cardinality(p_blocks) then raise exception 'duplicate block'; end if;

  -- serialize purchases per user: lock the wallet and the house row
  select * into w from coin_wallets where user_id = u for update;
  perform 1 from user_houses where user_id = u for update;

  foreach k in array p_blocks loop
    if k !~ '^-?\d{1,2},-?\d{1,2}$' then raise exception 'bad block key'; end if;
    bx_ := split_part(k, ',', 1)::int; by_ := split_part(k, ',', 2)::int;
    if abs(bx_) > 20 or abs(by_) > 20 then raise exception 'outside the world'; end if;
    if exists (select 1 from land_blocks where user_id = u and bx = bx_ and by = by_) then raise exception 'already owned'; end if;
  end loop;

  -- connectivity: each block must touch owned land or another block of this purchase that does
  pending := p_blocks;
  select coalesce(array_agg(bx), '{}'), coalesce(array_agg(by), '{}') into ox, oy from land_blocks where user_id = u;
  loop
    progressed := false; still := '{}';
    foreach k in array pending loop
      bx_ := split_part(k, ',', 1)::int; by_ := split_part(k, ',', 2)::int;
      if exists (select 1 from unnest(ox, oy) t(x, y) where abs(t.x - bx_) + abs(t.y - by_) = 1) then
        ox := ox || bx_; oy := oy || by_; progressed := true;
      else still := still || k; end if;
    end loop;
    pending := still;
    exit when cardinality(pending) = 0 or not progressed;
  end loop;
  if cardinality(pending) > 0 then raise exception 'land must connect to your plot'; end if;

  -- milestone span (legacy plots are always honoured)
  select (max(x) - min(x) + 1) * 2, (max(y) - min(y) + 1) * 2 into span_w, span_h from unnest(ox, oy) t(x, y);
  select greatest(land_tier_span(level_from_xp(w.xp)), coalesce((select greatest(max(bx) - min(bx) + 1, max(by) - min(by) + 1) * 2 from land_blocks where user_id = u), 0)) into lim;
  if span_w > lim or span_h > lim then raise exception 'reach the next land milestone first'; end if;

  -- price (server-side, never trusted from the client)
  select count(*) into owned_n from land_blocks where user_id = u;
  owned_n := greatest(owned_n - cfg('land_starter_blocks'), 0);
  for i in 0 .. cardinality(p_blocks) - 1 loop total := total + land_block_price(owned_n + i); end loop;
  if cardinality(p_blocks) >= cfg('land_bundle_min') then disc := floor(total * cfg('land_bundle_discount_pct') / 100.0); end if;
  total := total - disc;
  if w.points < total then raise exception 'insufficient points'; end if;

  update coin_wallets set points = points - total, updated_at = now() where user_id = u;
  insert into coin_transactions (user_id, kind, points, idempotency_key, label)
    values (u, 'purchase', -total, 'land:' || p_request, case when cardinality(p_blocks) = 1 then 'Land expansion' else 'Land expansion ×' || cardinality(p_blocks) end);
  i := 0;
  foreach k in array p_blocks loop
    insert into land_blocks (user_id, bx, by, price) values (u, split_part(k, ',', 1)::int, split_part(k, ',', 2)::int, land_block_price(owned_n + i));
    i := i + 1;
  end loop;
  update user_houses set land_size = greatest(land_size, span_w, span_h),
    layout = jsonb_set(layout, '{plots}', land_plots_json(u)) where user_id = u;
  return wallet_json(u) || jsonb_build_object('plots', land_plots_json(u));
end $$;
grant execute on function public.purchase_land_blocks(text[], uuid) to authenticated;

-- Guest import of land: connected blocks only, priced like purchases, within the remaining value budget.
create or replace function public.import_guest_land(u uuid, p_plots jsonb, p_budget int) returns int
language plpgsql security definer set search_path = public as $$
declare k text; bx_ int; by_ int; spent int := 0; owned_n int; price int; progressed boolean := true;
begin
  if jsonb_typeof(p_plots) <> 'array' then return 0; end if;
  while progressed loop
    progressed := false;
    for k in select value from jsonb_array_elements_text(p_plots) limit 200 loop
      continue when k !~ '^-?\d{1,2},-?\d{1,2}$';
      bx_ := split_part(k, ',', 1)::int; by_ := split_part(k, ',', 2)::int;
      continue when abs(bx_) > 20 or abs(by_) > 20;
      continue when exists (select 1 from land_blocks where user_id = u and bx = bx_ and by = by_);
      continue when not exists (select 1 from land_blocks where user_id = u and abs(bx - bx_) + abs(by - by_) = 1);
      select greatest(count(*) - cfg('land_starter_blocks'), 0) into owned_n from land_blocks where user_id = u;
      price := land_block_price(owned_n);
      exit when spent + price > p_budget;
      insert into land_blocks (user_id, bx, by, price) values (u, bx_, by_, price) on conflict do nothing;
      spent := spent + price; progressed := true;
    end loop;
  end loop;
  update user_houses set layout = jsonb_set(layout, '{plots}', land_plots_json(u)) where user_id = u;
  return spent;
end $$;
revoke all on function public.import_guest_land(uuid, jsonb, int) from public, anon, authenticated;

-- ───────────────────────── house validation ─────────────────────────
create or replace function public.validate_house(u uuid, p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare max_level int; used jsonb := '{}'; k text; v jsonb; rec record; tiles int := 0; furn int := 0; storeys int; roofs int; openings int := 0; garden int := 0;
  tx int; ty int; d text; w int; dd int; it item_catalog; i int; j int;
begin
  if jsonb_typeof(p_layout) <> 'object' or pg_column_size(p_layout) > 400000 then raise exception 'invalid layout'; end if;
  max_level := case when exists (select 1 from user_inventory where user_id = u and item_id = 'permit-floor-3') then 3
                    when exists (select 1 from user_inventory where user_id = u and item_id = 'permit-floor-2') then 2 else 1 end;
  -- floors & roofs: "L:x,y" on owned land
  for k, v in select * from jsonb_each(coalesce(p_layout->'floors', '{}')) union all select * from jsonb_each(coalesce(p_layout->'roofs', '{}')) loop
    if k !~ '^[0-2]:-?\d{1,2},-?\d{1,2}$' then raise exception 'bad tile key'; end if;
    if split_part(k, ':', 1)::int >= max_level then raise exception 'storey permit required'; end if;
    tx := split_part(split_part(k, ':', 2), ',', 1)::int; ty := split_part(k, ',', 2)::int;
    if not owns_tile(u, tx, ty) then raise exception 'outside land'; end if;
    used := jsonb_set(used, array[v->>'m'], to_jsonb(coalesce((used->>(v->>'m'))::int, 0) + 1));
  end loop;
  -- walls: "L:h|v:x,y" — at least one adjacent tile owned
  for k, v in select * from jsonb_each(coalesce(p_layout->'walls', '{}')) loop
    if k !~ '^[0-2]:[hv]:-?\d{1,2},-?\d{1,2}$' then raise exception 'bad wall key'; end if;
    if split_part(k, ':', 1)::int >= max_level then raise exception 'storey permit required'; end if;
    d := split_part(k, ':', 2);
    tx := split_part(split_part(k, ':', 3), ',', 1)::int; ty := split_part(k, ',', 2)::int;
    if not (owns_tile(u, tx, ty) or (d = 'h' and owns_tile(u, tx, ty - 1)) or (d = 'v' and owns_tile(u, tx - 1, ty))) then raise exception 'outside land'; end if;
    used := jsonb_set(used, array[v->>'m'], to_jsonb(coalesce((used->>(v->>'m'))::int, 0) + 1));
    if v ? 'open' then
      used := jsonb_set(used, array[v->>'open'], to_jsonb(coalesce((used->>(v->>'open'))::int, 0) + 1));
      openings := openings + 1;
    end if;
  end loop;
  -- objects: every footprint tile on owned land (wall decor checks its wall's tile)
  for v in select * from jsonb_array_elements(coalesce(p_layout->'objects', '[]')) loop
    if (v->>'level')::int >= max_level or (v->>'level')::int < 0 then raise exception 'object out of bounds'; end if;
    select * into it from item_catalog where id = v->>'item';
    if not found then raise exception 'unknown item'; end if;
    if v ? 'wall' then
      if not owns_tile(u, (v->>'x')::int, (v->>'y')::int) and not owns_tile(u, (v->>'x')::int - 1, (v->>'y')::int) and not owns_tile(u, (v->>'x')::int, (v->>'y')::int - 1) then raise exception 'object out of bounds'; end if;
    else
      -- every tile of the footprint (item_catalog.size_w/size_d from 0006; rotation swaps them)
      w := coalesce((to_jsonb(it)->>'size_w')::int, 1); dd := coalesce((to_jsonb(it)->>'size_d')::int, 1);
      if coalesce((v->>'rot')::int, 0) = 1 then i := w; w := dd; dd := i; end if;
      for i in 0 .. w - 1 loop for j in 0 .. dd - 1 loop
        if not owns_tile(u, (v->>'x')::int + i, (v->>'y')::int + j) then raise exception 'object out of bounds'; end if;
      end loop; end loop;
    end if;
    used := jsonb_set(used, array[v->>'item'], to_jsonb(coalesce((used->>(v->>'item'))::int, 0) + 1));
  end loop;
  for rec in select key as item, value::int as n from jsonb_each_text(used) loop
    if not exists (select 1 from user_inventory where user_id = u and item_id = rec.item and quantity_owned >= rec.n) then
      raise exception 'item not owned: %', rec.item;
    end if;
  end loop;
  select count(*) into tiles from jsonb_each(coalesce(p_layout->'floors', '{}')) f join item_catalog c on c.id = f.value->>'m' where c.placement = 'floor-tile' and c.id not like 'path-%';
  select count(distinct split_part(key, ':', 1)) into storeys from jsonb_object_keys(coalesce(p_layout->'floors', '{}')) key;
  select count(*) into roofs from jsonb_object_keys(coalesce(p_layout->'roofs', '{}'));
  select count(*) filter (where c.category not in ('stairs')), count(*) filter (where c.category = 'garden')
    into furn, garden from jsonb_array_elements(coalesce(p_layout->'objects', '[]')) o join item_catalog c on c.id = o->>'item';
  if (p_layout->>'paint') is not null and not exists (select 1 from user_inventory where user_id = u and item_id = p_layout->>'paint') then raise exception 'paint not owned'; end if;
  return tiles * 2 + furn * 3 + storeys * 20 + roofs + openings * 2 + garden * 2;
end $$;

-- save_house: the stored layout always carries the authoritative block list (client value ignored)
create or replace function public.save_house(p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); sc int; lay jsonb;
begin
  sc := validate_house(u, p_layout);
  lay := jsonb_set(p_layout, '{plots}', land_plots_json(u));
  update user_houses set layout = lay, score = sc, updated_at = now() where user_id = u;
  delete from house_objects where user_id = u;
  insert into house_objects (user_id, instance_id, item_id, level, x, y, rotation, color_variant, wall_key)
    select u, left(o->>'id', 80), o->>'item', (o->>'level')::int, (o->>'x')::int, (o->>'y')::int, coalesce((o->>'rot')::int, 0), coalesce((o->>'color')::int, 0), o->>'wall'
    from jsonb_array_elements(coalesce(lay->'objects', '[]')) o
    on conflict do nothing;
  update public_house_shares set layout = lay, score = sc, updated_at = now() where user_id = u;
  return sc;
end $$;

create or replace function public.get_my_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return jsonb_build_object(
    'points', (select points from coin_wallets where user_id = u),
    'xp', (select xp from coin_wallets where user_id = u),
    'owned', coalesce((select jsonb_object_agg(item_id, quantity_owned) from user_inventory where user_id = u), '{}'),
    'house', (select jsonb_set(layout, '{plots}', land_plots_json(u)) from user_houses where user_id = u),
    'achievements', coalesce((select jsonb_object_agg(achievement_id, unlocked_at) from user_achievements where user_id = u), '{}'),
    'profile', (select jsonb_build_object('display_name', display_name, 'username', username, 'bio', bio, 'avatar', avatar, 'companion', companion, 'role', role, 'age_group', age_group, 'guest_imported', guest_imported, 'plot_id', plot_id) from profiles where id = u)
  );
end $$;

-- purchase_item: land-* are retired (inactive) so they can no longer be bought; kept for existing owners.

-- ───────────────────────── patched copies from 0003 ─────────────────────────
create or replace function public.claim_achievement(p_achievement text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); a achievement_catalog; ok boolean := false; h jsonb; land int;
  n_focus int; n_task int; n_buy int; n_floor int; n_wall int; n_roof int; n_furn int; n_garden int; n_upper int;
begin
  select * into a from achievement_catalog where id = p_achievement;
  if not found then raise exception 'unknown achievement'; end if;
  if exists (select 1 from user_achievements where user_id = u and achievement_id = p_achievement) then return wallet_json(u); end if;
  select count(*) into n_focus from focus_sessions where user_id = u and rewarded and minutes >= 1;
  select count(*) into n_task from coin_transactions where user_id = u and kind = 'task';
  select count(*) into n_buy from coin_transactions where user_id = u and kind = 'purchase';
  select layout, land_size into h, land from user_houses where user_id = u;
  select count(*) into n_floor from jsonb_object_keys(coalesce(h->'floors', '{}'));
  select count(*) into n_wall from jsonb_object_keys(coalesce(h->'walls', '{}'));
  select count(*) into n_roof from jsonb_object_keys(coalesce(h->'roofs', '{}'));
  select count(*) into n_upper from jsonb_object_keys(coalesce(h->'floors', '{}')) k where k not like '0:%';
  select count(*) filter (where c.category in ('furniture', 'kitchen', 'lighting', 'decor', 'rug')),
         count(*) filter (where c.category in ('plant', 'garden'))
    into n_furn, n_garden from house_objects o join item_catalog c on c.id = o.item_id where o.user_id = u;
  ok := case p_achievement
    when 'first-steps' then n_focus >= 1
    when 'bookworm' then n_focus >= 10
    when 'first-task' then n_task >= 1
    when 'organized-mind' then n_task >= 5
    when 'cozy-beginning' then n_buy >= 1
    when 'groundbreaking' then n_floor >= 1
    when 'four-walls' then n_wall >= 4
    when 'roof-overhead' then n_roof >= 1
    when 'interior-designer' then n_furn >= 5
    when 'little-gardener' then n_garden >= 5
    when 'moving-up' then n_upper >= 1
    when 'room-to-grow' then land > 8 or exists (select 1 from coin_transactions where user_id = u and idempotency_key like 'land:%')
    when 'balanced-day' then exists (select 1 from coin_transactions b where b.user_id = u and b.kind = 'break' and exists (select 1 from focus_sessions f where f.user_id = u and f.rewarded and f.completed_at::date = b.created_at::date))
    when 'goal-getter' then exists (select 1 from coin_transactions where user_id = u and kind = 'daily-goal')
    when 'friendly-face' then exists (select 1 from coin_transactions where user_id = u and kind = 'together')
    when 'town-regular' then exists (select 1 from community_posts where author = u)
    when 'looking-good' then exists (select 1 from avatars where user_id = u)
    when 'fresh-start' then exists (
      select 1 from (select completed_at::date d, lag(completed_at::date) over (order by completed_at) prev from focus_sessions where user_id = u and rewarded) x where d - prev >= 3)
    when 'dream-home' then coalesce((select score from user_houses where user_id = u), 0) >= 300
    else false end;
  if not ok then raise exception 'achievement not earned yet'; end if;
  insert into user_achievements (user_id, achievement_id) values (u, p_achievement);
  return grant_reward(u, 'achievement', 'ach:' || p_achievement, a.points, 10, 'Achievement · ' || a.title);
end $$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare uname text := lower(coalesce(new.raw_user_meta_data->>'username', ''));
begin
  if uname !~ '^[a-z0-9_]{3,20}$' or exists (select 1 from profiles where username = uname) then
    uname := null;
  end if;
  insert into profiles (id, username, display_name)
    values (new.id, uname, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), uname, 'Friend'), 30));
  insert into user_preferences (user_id) values (new.id);
  insert into user_goals (user_id) values (new.id);
  insert into coin_wallets (user_id) values (new.id);
  insert into user_houses (user_id, layout, land_size) select new.id, layout || jsonb_build_object('land', 6), 6 from house_templates where id = 'empty-land';
  perform grant_square_blocks(new.id, 6);
  insert into user_inventory (user_id, item_id, quantity_owned) values (new.id, 'paint-cream', 1);
  perform grant_reward(new.id, 'starter', 'starter', cfg('starter_points'), 0, 'Welcome gift');
  return new;
end $$;

create or replace function public.import_guest_progress(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); p profiles; pts int; v_xp int; rec record; budget int := cfg('import_item_value_cap'); spent int := 0; s jsonb;
begin
  select * into p from profiles where id = u for update;
  if p.guest_imported then raise exception 'already imported'; end if;
  if exists (select 1 from coin_transactions where user_id = u and kind not in ('starter')) then raise exception 'account already has progress'; end if;
  if pg_column_size(p_payload) > 2000000 then raise exception 'payload too large'; end if;
  -- items: only valid catalog ids, total value capped
  for rec in select key as item, least(greatest(value::int, 0), 500) as n from jsonb_each_text(coalesce(p_payload->'owned', '{}')) loop
    if exists (select 1 from item_catalog where id = rec.item) and rec.n > 0 then
      spent := spent + (select price from item_catalog where id = rec.item) * rec.n;
      exit when spent > budget;
      insert into user_inventory (user_id, item_id, quantity_owned) values (u, rec.item, rec.n)
        on conflict (user_id, item_id) do update set quantity_owned = greatest(user_inventory.quantity_owned, excluded.quantity_owned);
      if rec.item like 'land-%' then perform grant_square_blocks(u, split_part(rec.item, '-', 2)::int); end if;
    end if;
  end loop;
  pts := least(greatest(coalesce((p_payload->>'points')::int, 0), 0), cfg('import_points_cap'));
  v_xp := least(greatest(coalesce((p_payload->>'xp')::int, 0), 0), cfg('import_xp_cap'));
  insert into coin_transactions (user_id, kind, points, xp, idempotency_key, label) values (u, 'import', pts, v_xp, 'import', 'Guest progress imported');
  update coin_wallets set points = points + pts, xp = coin_wallets.xp + v_xp where user_id = u;
  -- guest land blocks: connected ones only, priced like real purchases and counted against the same value cap
  spent := spent + import_guest_land(u, coalesce(p_payload->'house'->'plots', '[]'), greatest(budget - spent, 0));
  -- house is accepted only if it validates against the (capped) imported inventory
  begin
    perform save_house(p_payload->'house');
  exception when others then null;
  end;
  -- sessions (history only — already rewarded locally, so no new rewards)
  for s in select * from jsonb_array_elements(coalesce(p_payload->'sessions', '[]')) limit 2000 loop
    if s->>'kind' = 'focus' then
      insert into focus_sessions (user_id, client_id, mode, started_at, completed_at, minutes, rewarded, imported)
        values (u, left(s->>'id', 80), coalesce(s->>'mode', 'focus'), to_timestamp((s->>'started_at')::bigint / 1000.0), to_timestamp((s->>'ended_at')::bigint / 1000.0), least((s->>'duration_ms')::numeric / 60000, 240), true, true)
        on conflict do nothing;
    end if;
  end loop;
  -- achievements: re-verified one by one
  for rec in select value as id from jsonb_array_elements_text(coalesce(p_payload->'achievements', '[]')) loop
    begin perform claim_achievement(rec.id); exception when others then null; end;
  end loop;
  perform update_my_profile(jsonb_strip_nulls(jsonb_build_object('display_name', p_payload->'profile'->>'display_name', 'avatar', p_payload->'profile'->'avatar', 'companion', p_payload->'profile'->'companion', 'age_group', p_payload->'profile'->>'age_group', 'plot_id', p_payload->'profile'->'plot_id')));
  update profiles set guest_imported = true where id = u;
  return wallet_json(u);
end $$;

commit;
