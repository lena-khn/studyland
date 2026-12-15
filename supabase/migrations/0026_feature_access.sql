-- StudyLand 0026: limited-access freemium. One registry of limits, one ledger of free uses.
--
-- * `feature_limits` holds every limit (mirrored by src/game/access.ts). Change a number here and the
--   app follows: it shows what `my_feature_access()` returns.
--     update public.feature_limits set free_limit = 5 where feature_id = 'custom-weather';
-- * `feature_uses` records each free use against the account, so refreshing, signing out, switching
--   device or clearing the browser changes nothing. Clients can read their own rows, never write them.
-- * A use is counted under a per-user, per-feature lock and is unique per (user, feature, ref): two tabs
--   or a double tap can't spend two, and a retry of the same request is free.
-- * Stopping early (within the feature's grace minutes) or a failure gives the use back, a few times a day.
-- * `has_plus()` is still the only Plus check. Plus members are never counted.
-- * Nobody loses anything: owned furniture, storeys, land, rooms, companions and outfits stay and stay
--   usable. Limits only apply to the *next* purchase, room, patch or session.
--
-- Apply after 0025. Additive: no table is dropped and no user row is deleted.

begin;

-- ───────────────────────── registry ─────────────────────────
create table if not exists public.feature_limits (
  feature_id text primary key,
  name text not null,
  tier text not null check (tier in ('limited', 'trial-once', 'trial-three')),
  free_limit int check (free_limit >= 0),        -- null = unlimited
  plus_limit int check (plus_limit >= 0),        -- null = unlimited
  period text not null check (period in ('total', 'lifetime', 'week')),
  per_key boolean not null default false,        -- the limit is per key (each season has its own)
  grace_min int,                                 -- stopped within this many minutes = not used
  counted text check (counted in ('begin', 'server')),  -- who records a use
  kept boolean not null default false            -- a use stays open for good (a preview, a report)
);
insert into public.feature_limits (feature_id, name, tier, free_limit, plus_limit, period, per_key, grace_min, counted, kept) values
  ('host-sessions', 'Hosted study sessions', 'limited', 3, null, 'week', false, 5, 'server', false),
  ('house-rooms', 'Rooms in your house', 'limited', 3, null, 'total', false, null, null, false),
  ('land-blocks', 'Extra land', 'limited', 3, null, 'total', false, null, null, false),
  ('design-presets', 'Saved house designs', 'limited', 1, 20, 'total', false, null, null, false),
  ('companions', 'Companions', 'limited', 1, null, 'total', false, null, null, false),
  ('progress-history', 'Progress charts', 'limited', 7, null, 'total', false, null, null, false),
  ('ambient-sounds', 'Ambient sounds', 'limited', 3, null, 'total', false, null, null, false),
  ('focus-report', 'Focus report', 'trial-once', 1, null, 'lifetime', false, null, 'begin', true),
  ('seasons', 'Seasons on your land', 'trial-once', 1, null, 'lifetime', true, null, 'begin', false),
  ('study-clubs', 'Study club clubhouse', 'trial-once', 1, 3, 'lifetime', false, null, 'server', false),
  ('focus-activities', 'Plus focus activities', 'trial-three', 3, null, 'lifetime', false, 5, 'begin', false),
  ('study-places', 'Plus study places', 'trial-three', 3, null, 'lifetime', false, 5, 'server', false),
  ('companion-outings', 'Companion outings', 'trial-three', 3, null, 'lifetime', false, null, 'begin', false),
  ('exterior-previews', 'Plus exteriors on your house', 'trial-three', 3, null, 'lifetime', false, null, 'begin', true),
  ('custom-weather', 'Skies over your land', 'trial-three', 3, null, 'lifetime', false, null, 'begin', false),
  ('build-tools', 'Restyle & duplicate tools', 'trial-three', 3, null, 'lifetime', false, null, 'begin', false)
on conflict (feature_id) do nothing;

create table if not exists public.feature_uses (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_id text not null references public.feature_limits(feature_id),
  ref text not null check (char_length(ref) between 1 and 80),
  use_key text check (char_length(use_key) <= 40),
  -- active: running now · used: finished · released: given back, doesn't count
  status text not null default 'active' check (status in ('active', 'used', 'released')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (user_id, feature_id, ref)
);
create index if not exists feature_uses_count on public.feature_uses (user_id, feature_id, started_at) where status <> 'released';
create index if not exists feature_uses_ref on public.feature_uses (ref);

alter table public.feature_limits enable row level security;
alter table public.feature_uses enable row level security;
drop policy if exists feature_limits_read on public.feature_limits;
create policy feature_limits_read on public.feature_limits for select to anon, authenticated using (true);
drop policy if exists feature_uses_own on public.feature_uses;
create policy feature_uses_own on public.feature_uses for select to authenticated using (user_id = auth.uid());
revoke all on public.feature_limits, public.feature_uses from anon, authenticated;
grant select on public.feature_limits to anon, authenticated;
grant select on public.feature_uses to authenticated;

-- guests keep what they earned before this change if they make an account in the next 60 days
insert into public.billing_settings (key, value) values ('legacy_guest_import_until', (now() + interval '60 days')::text)
on conflict (key) do nothing;

-- ───────────────────────── Plus collections ─────────────────────────
insert into public.plus_content (kind, id) values
  ('item', 'plus-writing-desk'), ('item', 'plus-velvet-sofa'), ('item', 'plus-reading-chair'), ('item', 'plus-arched-bookcase'), ('item', 'plus-glass-lamp'), ('item', 'plus-terrarium'),
  ('item', 'plus-tea-cart'), ('item', 'plus-globe'), ('item', 'plus-garden-arbor'), ('item', 'plus-koi-pond'), ('item', 'plus-topiary'), ('item', 'plus-garden-lanterns'),
  ('item', 'plus-paint-forest'), ('item', 'plus-paint-dusk'), ('item', 'plus-roof-kawara'), ('item', 'plus-roof-victorian'), ('item', 'plus-facade-shingle'), ('item', 'plus-roofc-verdigris'),
  ('item', 'plus-decor-trim'), ('item', 'permit-floor-2'), ('item', 'permit-floor-3'), ('item', 'floor-walnut'), ('item', 'floor-pink-tile'), ('item', 'floor-lav-carpet'),
  ('item', 'floor-herringbone'), ('item', 'path-flowers'), ('item', 'wall-pink-dots'), ('item', 'wall-lav-star'), ('item', 'wall-brick'), ('item', 'door-arch'),
  ('item', 'window-arch'), ('item', 'window-round'), ('item', 'roof-ceramic'), ('item', 'roof-cream'), ('item', 'roof-moss'), ('item', 'roof-pink'),
  ('item', 'roof-shake'), ('item', 'roof-slate'), ('item', 'roofc-blue'), ('item', 'roofc-cedar'), ('item', 'roofc-charcoal'), ('item', 'roofc-indigo'),
  ('item', 'roofc-moss'), ('item', 'roofc-pink'), ('item', 'roofc-plum'), ('item', 'roofc-red'), ('item', 'paint-lav'), ('item', 'paint-pink'),
  ('item', 'paint-sky'), ('item', 'facade-brick'), ('item', 'facade-stone'), ('item', 'facade-timber'), ('item', 'decor-shutters'), ('item', 'decor-ivy'),
  ('item', 'decor-weathervane'), ('item', 'bathtub'), ('item', 'bed-canopy'), ('item', 'bench'), ('item', 'cat-tree'), ('item', 'desk-computer'),
  ('item', 'desk-laptop'), ('item', 'display-cabinet'), ('item', 'easel'), ('item', 'fireplace'), ('item', 'loveseat'), ('item', 'piano'),
  ('item', 'record-player'), ('item', 'tv-console'), ('item', 'wardrobe'), ('item', 'kitchen-shelf'), ('item', 'mushroom-lamp'), ('item', 'sconce'),
  ('item', 'string-lights'), ('item', 'rug-cloud'), ('item', 'rug-heart'), ('item', 'mirror'), ('item', 'painting'), ('item', 'wall-shelf'),
  ('item', 'bunting'), ('item', 'plant-bonsai'), ('item', 'plant-ficus'), ('item', 'plant-hanging'), ('item', 'plant-lavender'), ('item', 'plant-palm'),
  ('item', 'plant-snake'), ('item', 'balcony-planter'), ('item', 'birdbath'), ('item', 'camp-tent'), ('item', 'campfire'), ('item', 'flower-cart'),
  ('item', 'fountain'), ('item', 'garden-bridge'), ('item', 'garden-lantern'), ('item', 'garden-planter'), ('item', 'log-pile'), ('item', 'market-stall'),
  ('item', 'mossy-stump'), ('item', 'patio-set'), ('item', 'pillar'), ('item', 'pumpkin-patch'), ('item', 'street-lamp'), ('item', 'tree-autumn'),
  ('item', 'tree-birch'), ('item', 'tree-oak'), ('item', 'tree-pine'), ('item', 'tree-sakura'), ('environment', 'tokyo-rain'), ('environment', 'botanical'),
  ('environment', 'midnight-library'), ('environment', 'mountain-cabin'), ('environment', 'sakura-garden'), ('environment', 'bookstore'), ('environment', 'seaside-cafe'), ('environment', 'winter-lodge'),
  ('environment', 'night-train'), ('coat', 'coat-midnight'), ('coat', 'coat-snow'), ('coat', 'coat-sakura'), ('coat', 'coat-moss'), ('coat', 'coat-honey'),
  ('coat', 'coat-dusk'), ('sound', 'plus-tokyo-night'), ('sound', 'plus-greenhouse-mist'), ('sound', 'plus-library-hush'), ('sound', 'plus-cabin-snow'), ('sound', 'plus-sea-cafe'),
  ('sound', 'plus-train-rain'), ('sound', 'train'), ('sound', 'chimes'), ('sound', 'stream'), ('sound', 'pages'), ('sound', 'city'),
  ('sound', 'thunder'), ('sound', 'ocean'), ('sound', 'forest'), ('sound', 'birds'), ('sound', 'fireplace'), ('sound', 'wind'),
  ('sound', 'white'), ('sound', 'keyboard'), ('sound', 'crickets'), ('feature', 'advanced-stats'), ('feature', 'large-rooms'), ('companion', 'hamster'),
  ('companion', 'duckling'), ('companion', 'frog'), ('companion', 'bear'), ('companion', 'llama'), ('companion', 'capybara'), ('companion', 'fox'),
  ('companion', 'dog'), ('companion', 'cloud'), ('activity', 'gardening'), ('activity', 'cooking'), ('activity', 'painting'), ('activity', 'building'),
  ('activity', 'knitting'), ('activity', 'fishing'), ('hair', 'buns'), ('hair', 'pony'), ('outfit', 'cardigan'), ('outfit', 'dress'),
  ('outfit', 'overalls'), ('outfit', 'pajamas'), ('hat', 'sunhat'), ('hat', 'beret'), ('hat', 'bucket'), ('glasses', 'heart'),
  ('bag', 'tote'), ('bag', 'satchel'), ('expression', 'wink'), ('expression', 'joy'), ('expression', 'shy')
on conflict do nothing;
-- textured hairstyles are essentials, not extras
delete from public.plus_content where kind = 'hair' and id in ('braids', 'puffs');

-- every companion after your first is adopted with Plus
update public.item_catalog c set is_premium =
  exists (select 1 from public.plus_content p where p.kind = 'item' and p.id = c.id) or c.category = 'companion';

-- ───────────────────────── counting ─────────────────────────
create or replace function public.feature_cap(u uuid, p_feature text) returns int
language sql stable security definer set search_path = public as $$
  select case when has_plus(u) then plus_limit else free_limit end from feature_limits where feature_id = p_feature;
$$;

create or replace function public.feature_window_start(p_period text) returns timestamptz
language sql stable as $$
  select case when p_period = 'week' then date_trunc('week', now() at time zone 'utc') at time zone 'utc' else '-infinity'::timestamptz end;
$$;

create or replace function public.feature_used(u uuid, p_feature text, p_key text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from feature_uses f join feature_limits l using (feature_id)
  where f.user_id = u and f.feature_id = p_feature and f.status <> 'released'
    and f.started_at >= feature_window_start(l.period)
    and (not l.per_key or f.use_key is not distinct from p_key);
$$;

-- Raises unless one more use is allowed. Holds the per-user, per-feature lock until the transaction ends,
-- so the count and the insert that follows it are one step.
create or replace function public.require_allowance(u uuid, p_feature text, p_key text default null) returns void
language plpgsql security definer set search_path = public as $$
declare cap int := feature_cap(u, p_feature);
begin
  if cap is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text || p_feature, 0));
  if feature_used(u, p_feature, p_key) >= cap then raise exception 'limit reached: %', p_feature; end if;
end $$;

-- Plus members are never counted, so a lapsed member still has their free tries.
create or replace function public.record_use(u uuid, p_feature text, p_ref text, p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if has_plus(u) then return; end if;
  insert into feature_uses (user_id, feature_id, ref, use_key) values (u, p_feature, p_ref, p_key)
  on conflict (user_id, feature_id, ref) do update set status = 'active', started_at = now(), finished_at = null
    where feature_uses.status = 'released';
end $$;

-- Ends a use: given back if it barely started, otherwise used. At most 5 are given back per feature per day,
-- so "start, stop, start" can't be used as an endless trial.
create or replace function public.settle_use(u uuid, p_feature text, p_ref text, p_gave_up boolean) returns text
language plpgsql security definer set search_path = public as $$
declare f feature_uses; l feature_limits; res text;
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text || p_feature, 0));
  select * into f from feature_uses where user_id = u and feature_id = p_feature and ref = p_ref for update;
  if not found then return 'none'; end if;
  if f.status <> 'active' then return f.status; end if;
  select * into l from feature_limits where feature_id = p_feature;
  res := case when p_gave_up
      and now() - f.started_at < make_interval(mins => coalesce(l.grace_min, 1))
      and (select count(*) from feature_uses x where x.user_id = u and x.feature_id = p_feature and x.status = 'released' and x.finished_at > now() - interval '1 day') < 5
    then 'released' else 'used' end;
  update feature_uses set status = res, finished_at = now() where id = f.id;
  return res;
end $$;

-- ───────────────────────── house: rooms, land, designs ─────────────────────────
-- A room is a patch of indoor floor closed in by full-height walls (doors count as wall). Fences and
-- railings don't close a room, so terraces and half-built houses aren't counted. Same rule as
-- countRooms() in src/engine/layout.ts.
create or replace function public.count_rooms(p_layout jsonb) returns int
language plpgsql stable set search_path = public as $$
declare todo text[]; seen jsonb := '{}'; fl jsonb := coalesce(p_layout->'floors', '{}'); wl jsonb := coalesce(p_layout->'walls', '{}');
        start text; k text; nk text; w text; l int; x int; y int; i int; closed boolean; rooms int := 0;
begin
  for start in select key from jsonb_each(fl) where value->>'m' not like 'path-%' loop
    if seen ? start then continue; end if;
    todo := array[start]; seen := seen || jsonb_build_object(start, 1); closed := true;
    while cardinality(todo) > 0 loop
      k := todo[cardinality(todo)]; todo := todo[1:cardinality(todo) - 1];
      l := split_part(k, ':', 1)::int; x := split_part(split_part(k, ':', 2), ',', 1)::int; y := split_part(k, ',', 2)::int;
      for i in 1..4 loop
        case i
          when 1 then w := l || ':v:' || (x + 1) || ',' || y; nk := l || ':' || (x + 1) || ',' || y;
          when 2 then w := l || ':v:' || x || ',' || y;       nk := l || ':' || (x - 1) || ',' || y;
          when 3 then w := l || ':h:' || x || ',' || (y + 1); nk := l || ':' || x || ',' || (y + 1);
          else        w := l || ':h:' || x || ',' || y;       nk := l || ':' || x || ',' || (y - 1);
        end case;
        if (wl ? w) and (wl->w->>'m') not in ('wall-fence', 'wall-railing') then continue; end if;
        if not (fl ? nk) or (fl->nk->>'m') like 'path-%' then closed := false;
        elsif not (seen ? nk) then seen := seen || jsonb_build_object(nk, 1); todo := todo || nk; end if;
      end loop;
    end loop;
    if closed then rooms := rooms + 1; end if;
  end loop;
  return rooms;
end $$;

create or replace function public.land_bought(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(count(*)::int - cfg('land_starter_blocks')::int, 0) from land_blocks where user_id = u;
$$;

-- the most rooms this house has ever had: rooms built before this change, or on Plus, can always be rebuilt
alter table public.user_houses add column if not exists max_rooms int not null default 0;
update public.user_houses set max_rooms = greatest(max_rooms, count_rooms(layout));

-- the stored layout always carries the authoritative block list (as in 0005, without the plan check)
create or replace function public.store_house(u uuid, p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare sc int; lay jsonb;
begin
  sc := validate_house(u, p_layout);
  lay := jsonb_set(p_layout, '{plots}', land_plots_json(u));
  update user_houses set max_rooms = greatest(max_rooms, count_rooms(lay)), layout = lay, score = sc, updated_at = now() where user_id = u;
  delete from house_objects where user_id = u;
  insert into house_objects (user_id, instance_id, item_id, level, x, y, rotation, color_variant, wall_key)
    select u, left(o->>'id', 80), o->>'item', (o->>'level')::int, (o->>'x')::int, (o->>'y')::int, coalesce((o->>'rot')::int, 0), coalesce((o->>'color')::int, 0), o->>'wall'
    from jsonb_array_elements(coalesce(lay->'objects', '[]')) o
    on conflict do nothing;
  update public_house_shares set layout = lay, score = sc, updated_at = now() where user_id = u;
  return sc;
end $$;

create or replace function public.save_house(p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); cap int := feature_cap(u, 'house-rooms'); n int;
begin
  if cap is not null then
    n := count_rooms(p_layout);
    -- a house that already has more rooms (built before, or on Plus) keeps them and stays editable
    if n > greatest(cap, (select max_rooms from user_houses where user_id = u)) then
      raise exception 'limit reached: house-rooms';
    end if;
  end if;
  return store_house(u, p_layout);
end $$;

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

  -- the Free plan grows a lot by a few patches; land someone already has is never taken back
  if feature_cap(u, 'land-blocks') is not null
     and land_bought(u) + cardinality(p_blocks) > feature_cap(u, 'land-blocks') then
    raise exception 'limit reached: land-blocks';
  end if;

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

create table if not exists public.house_designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  layout jsonb not null check (pg_column_size(layout) < 400000),
  created_at timestamptz not null default now()
);
create index if not exists house_designs_user on public.house_designs (user_id, created_at desc);
alter table public.house_designs enable row level security;
drop policy if exists house_designs_own on public.house_designs;
create policy house_designs_own on public.house_designs for select to authenticated using (user_id = auth.uid());
revoke all on public.house_designs from anon, authenticated;
grant select on public.house_designs to authenticated;

create or replace function public.save_house_design(p_name text, p_layout jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); cap int := feature_cap(u, 'design-presets'); did uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text || 'design-presets', 0));
  if cap is not null and (select count(*) from house_designs where user_id = u) >= cap then raise exception 'limit reached: design-presets'; end if;
  perform validate_house(u, p_layout); -- only pieces and land this player owns
  insert into house_designs (user_id, name, layout)
    values (u, left(coalesce(nullif(trim(p_name), ''), 'My design'), 40), jsonb_set(p_layout, '{plots}', land_plots_json(u))) returning id into did;
  return did;
end $$;
create or replace function public.delete_house_design(p_design uuid) returns void
language sql security definer set search_path = public as $$
  delete from house_designs where id = p_design and user_id = auth.uid();
$$;

-- ───────────────────────── what the app calls ─────────────────────────
-- Every limit and how much of it this account has used.
create or replace function public.my_feature_access() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); plus boolean := has_plus(u);
begin
  return jsonb_build_object('plus', plus, 'features', (
    select jsonb_object_agg(l.feature_id, jsonb_build_object(
      'limit', case when plus then l.plus_limit
        when l.feature_id = 'house-rooms' then greatest(l.free_limit, (select max_rooms from user_houses where user_id = u))
        else l.free_limit end,
      'used', case l.feature_id
        when 'house-rooms' then coalesce((select count_rooms(layout) from user_houses where user_id = u), 0)
        when 'land-blocks' then land_bought(u)
        when 'design-presets' then (select count(*) from house_designs where user_id = u)
        when 'companions' then (select count(*) from user_inventory where user_id = u and item_id like 'companion-%' and quantity_owned > 0)
        when 'study-clubs' then greatest(feature_used(u, l.feature_id, null), (select count(*) from clubs where owner = u))
        else case when l.per_key then 0 else feature_used(u, l.feature_id, null) end end,
      'keys', case when l.per_key then coalesce((select jsonb_object_agg(use_key, n) from (
          select use_key, count(*) n from feature_uses where user_id = u and feature_id = l.feature_id and status <> 'released' and use_key is not null group by use_key) k), '{}') end,
      'refs', case when l.kept then coalesce((select jsonb_object_agg(ref, started_at) from feature_uses where user_id = u and feature_id = l.feature_id and status <> 'released'), '{}') end,
      'resets_at', case when l.period = 'week' then feature_window_start('week') + interval '7 days' end
    )) from feature_limits l));
end $$;

-- Start one use. `p_ref` names it (a session id, a piece id), so retries never count twice.
create or replace function public.feature_begin(p_feature text, p_ref text, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); l feature_limits; f feature_uses;
begin
  select * into l from feature_limits where feature_id = p_feature and counted = 'begin';
  if not found then raise exception 'unknown feature'; end if;
  if l.per_key and coalesce(p_key, '') not in ('spring', 'summer', 'autumn', 'winter') then raise exception 'unknown key'; end if;
  if has_plus(u) then return my_feature_access(); end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text || p_feature, 0));
  select * into f from feature_uses where user_id = u and feature_id = p_feature and ref = p_ref;
  if f.status is not null and f.status <> 'released' then
    -- the same use again: a retry, or something that stays open (a preview, a report)
    if l.kept or (f.status = 'active' and f.started_at > now() - interval '6 hours') then return my_feature_access(); end if;
    raise exception 'limit reached: %', p_feature;
  end if;
  perform require_allowance(u, p_feature, p_key);
  perform record_use(u, p_feature, p_ref, p_key);
  return my_feature_access();
end $$;

-- End a use. `p_gave_up`: it failed, or was stopped early.
create or replace function public.feature_end(p_feature text, p_ref text, p_gave_up boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if not exists (select 1 from feature_limits where feature_id = p_feature and counted = 'begin') then raise exception 'unknown feature'; end if;
  perform settle_use(u, p_feature, p_ref, coalesce(p_gave_up, false));
  return my_feature_access();
end $$;

-- ───────────────────────── companions: one starter, yours for good ─────────────────────────
-- whoever is already with someone stays theirs
insert into public.user_inventory (user_id, item_id, quantity_owned)
  select p.id, c.id, 1 from public.profiles p join public.item_catalog c on c.id = 'companion-' || (p.companion->>'kind')
on conflict do nothing;

create or replace function public.check_profile_cosmetics() returns trigger
language plpgsql security definer set search_path = public as $$
declare f text; kinds text[] := array['hair', 'outfit', 'hat', 'glasses', 'bag', 'expression'];
        newv text; oldv text; plus boolean; newk text; oldk text;
begin
  if new.avatar is not null and jsonb_typeof(new.avatar) = 'object' then
    foreach f in array kinds loop
      newv := new.avatar->>f;
      oldv := case when tg_op = 'UPDATE' and old.avatar is not null and jsonb_typeof(old.avatar) = 'object' then old.avatar->>f end;
      if newv is not null and newv is distinct from oldv and is_plus_content(f, newv) then
        plus := coalesce(plus, has_plus(new.id));
        if not plus then
          new.avatar := case when oldv is null then new.avatar - f else jsonb_set(new.avatar, array[f], to_jsonb(oldv)) end;
        end if;
      end if;
    end loop;
  end if;
  if new.companion is not null and jsonb_typeof(new.companion) = 'object' then
    newk := new.companion->>'kind';
    oldk := case when tg_op = 'UPDATE' and old.companion is not null and jsonb_typeof(old.companion) = 'object' then old.companion->>'kind' end;
    if newk is not null and newk is distinct from oldk
       and not exists (select 1 from user_inventory where user_id = new.id and item_id = 'companion-' || newk and quantity_owned > 0) then
      if not exists (select 1 from user_inventory where user_id = new.id and item_id like 'companion-%' and quantity_owned > 0) then
        -- the first companion anyone picks is their starter (a Plus species falls back to the cat)
        if (is_plus_content('companion', newk) and not has_plus(new.id)) or not exists (select 1 from item_catalog where id = 'companion-' || newk) then
          newk := 'cat'; new.companion := jsonb_set(new.companion, '{kind}', '"cat"');
        end if;
        insert into user_inventory (user_id, item_id, quantity_owned) values (new.id, 'companion-' || newk, 1) on conflict do nothing;
      elsif not coalesce(plus, has_plus(new.id)) then
        new.companion := jsonb_set(new.companion, '{kind}', to_jsonb(coalesce(oldk, (select substr(item_id, 11) from user_inventory where user_id = new.id and item_id like 'companion-%' order by updated_at limit 1))));
      end if;
    end if;
  end if;
  return new;
end $$;

-- ───────────────────────── study rooms ─────────────────────────
create or replace function public.create_study_room(p_name text, p_environment text, p_focus int default 25, p_break int default 5,
  p_subject text default '', p_access text default 'invite', p_capacity int default 8, p_ambience text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); rid uuid; n int; ag text := age_of(u); subj text := left(trim(coalesce(p_subject, '')), 40);
        env text := left(coalesce(p_environment, 'cafe'), 20);
begin
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not text_is_safe(coalesce(p_name, '')) or char_length(trim(coalesce(p_name, ''))) < 1 then raise exception 'content not allowed'; end if;
  if not text_is_safe(subj) then raise exception 'content not allowed'; end if;
  if coalesce(p_access, 'invite') not in ('invite', 'friends', 'public') then raise exception 'unknown access mode'; end if;
  -- choosing a Plus place needs a free try left; the try itself is used when a session starts there
  if is_plus_content('environment', env) then perform require_allowance(u, 'study-places'); end if;
  select count(*) into n from study_rooms where owner = u;
  if n >= 10 then raise exception 'rate limit: you can own up to 10 rooms'; end if;
  insert into study_rooms (owner, name, environment, age_group, focus_min, break_min, subject, access, max_members, ambience)
    values (u, left(trim(p_name), 40), env, ag,
            greatest(5, least(coalesce(p_focus, 25), 90)), greatest(1, least(coalesce(p_break, 5), 30)),
            subj, coalesce(p_access, 'invite'),
            greatest(2, least(coalesce(p_capacity, 8), least(room_capacity_cap(u), room_seat_count(env)))),
            left(coalesce(p_ambience, env), 20))
    returning id into rid;
  insert into study_room_members (room_id, user_id, role) values (rid, u, 'owner');
  return rid;
end $$;

create or replace function public.update_room(p_room uuid, p_name text, p_environment text, p_focus int, p_break int, p_chat boolean,
  p_subject text default null, p_access text default null, p_capacity int default null, p_ambience text default null)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); env text; cur text;
begin
  select environment into cur from study_rooms where id = p_room and owner = u and not is_public;
  if not found then raise exception 'only the host can change the room'; end if;
  if p_name is not null and (not text_is_safe(p_name) or char_length(trim(p_name)) < 1) then raise exception 'content not allowed'; end if;
  if p_subject is not null and not text_is_safe(p_subject) then raise exception 'content not allowed'; end if;
  if p_access is not null and p_access not in ('invite', 'friends', 'public') then raise exception 'unknown access mode'; end if;
  -- choosing a Plus place needs Plus; a room that is already there keeps it after Plus ends
  if p_environment is not null and left(p_environment, 20) <> cur and is_plus_content('environment', left(p_environment, 20)) and not has_plus(u) then
    -- moving a running session into a Plus place would skip the count
    if (live_room_session(p_room)).id is not null then raise exception 'finish session first'; end if;
    perform require_allowance(u, 'study-places');
  end if;
  update study_rooms set
    name = coalesce(left(trim(p_name), 40), name),
    environment = coalesce(left(p_environment, 20), environment),
    focus_min = coalesce(greatest(5, least(p_focus, 90)), focus_min),
    break_min = coalesce(greatest(1, least(p_break, 30)), break_min),
    chat_enabled = coalesce(p_chat, chat_enabled),
    subject = coalesce(left(trim(p_subject), 40), subject),
    access = coalesce(p_access, access),
    ambience = coalesce(left(p_ambience, 20), ambience)
  where id = p_room returning environment into env;
  -- capacity: within the host's plan; a lapsed host's larger room is kept, not shrunk
  if p_capacity is not null then
    update study_rooms set max_members = greatest(2, least(p_capacity, greatest(least(room_capacity_cap(u), room_seat_count(env)), case when p_capacity <= max_members then max_members else 0 end)))
      where id = p_room;
  end if;
end $$;

create or replace function public.start_room_timer(p_room uuid, p_focus int, p_break int, p_cycles int) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; r study_rooms; f int := greatest(5, least(coalesce(p_focus, 25), 90)); b int := greatest(0, least(coalesce(p_break, 5), 30)); c int := greatest(1, least(coalesce(p_cycles, 1), 4));
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  s := live_room_session(p_room);
  if s.id is not null then return s; end if; -- one live session at a time
  if not can_run_room_timer(p_room, u) then raise exception 'only the host can start the timer'; end if;
  -- what a session costs is the host's allowance, whoever pressed start; moderated public spaces cost nothing.
  -- Locking the room row means two simultaneous starts can't both count.
  select * into r from study_rooms where id = p_room for update;
  s := live_room_session(p_room);
  if s.id is not null then return s; end if;
  if not r.is_public then
    perform require_allowance(r.owner, 'host-sessions');
    if is_plus_content('environment', r.environment) then perform require_allowance(r.owner, 'study-places'); end if;
  end if;
  insert into study_room_sessions (room_id, started_by, duration_min, focus_min, break_min, cycles)
    values (p_room, u, c * f + (c - 1) * b, f, b, c) returning * into s;
  if not r.is_public then
    perform record_use(r.owner, 'host-sessions', s.id::text, null);
    if is_plus_content('environment', r.environment) then perform record_use(r.owner, 'study-places', s.id::text, r.environment); end if;
  end if;
  return s;
end $$;

-- a session ended in its first minutes gives the host's use back
create or replace function public.settle_room_session() returns trigger
language plpgsql security definer set search_path = public as $$
declare f record;
begin
  if old.ended_at is null and new.ended_at is not null then
    for f in select user_id, feature_id from feature_uses where ref = new.id::text and feature_id in ('host-sessions', 'study-places') and status = 'active' loop
      perform settle_use(f.user_id, f.feature_id, new.id::text, true);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists settle_room_session on public.study_room_sessions;
create trigger settle_room_session after update of ended_at on public.study_room_sessions
  for each row execute function public.settle_room_session();

-- ───────────────────────── study clubs (hidden at launch) ─────────────────────────
create or replace function public.create_club(p_name text, p_description text, p_emblem text, p_color text, p_visibility text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); ag text := age_of(u); cid uuid;
begin
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not text_is_safe(coalesce(p_name, '')) or not text_is_safe(coalesce(p_description, '')) then raise exception 'content not allowed'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 3 then raise exception 'content not allowed: name needs at least 3 letters'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text || 'study-clubs', 0));
  if (select count(*) from clubs where owner = u) >= 3 then raise exception 'limit: you can host up to 3 clubs'; end if;
  if not has_plus(u) and greatest((select count(*) from clubs where owner = u), feature_used(u, 'study-clubs', null)) >= feature_cap(u, 'study-clubs') then
    raise exception 'limit reached: study-clubs';
  end if;
  if (select count(*) from club_members where user_id = u) >= 10 then raise exception 'limit: you can be in up to 10 clubs'; end if;
  insert into clubs (name, description, emblem, color, owner, age_group, visibility)
    values (left(trim(p_name), 40), left(trim(coalesce(p_description, '')), 280),
            case when p_emblem in ('sprout', 'book', 'star', 'moon', 'flask', 'palette', 'music', 'globe') then p_emblem else 'sprout' end,
            case when p_color in ('mint', 'pink', 'sky', 'butter', 'lav', 'peach') then p_color else 'mint' end,
            u, ag, case when p_visibility = 'invite' then 'invite' else 'open' end)
    returning id into cid;
  insert into club_members (club_id, user_id, role) values (cid, u, 'owner');
  perform record_use(u, 'study-clubs', cid::text, null);
  return cid;
end $$;

-- ───────────────────────── guest import ─────────────────────────
create or replace function public.import_guest_land(u uuid, p_plots jsonb, p_budget int) returns int
language plpgsql security definer set search_path = public as $$
declare k text; bx_ int; by_ int; spent int := 0; owned_n int; price int; progressed boolean := true;
        legacy boolean := now() < coalesce(billing_setting('legacy_guest_import_until')::timestamptz, now());
        cap int := feature_cap(u, 'land-blocks');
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
      exit when not legacy and cap is not null and owned_n >= cap;
      price := land_block_price(owned_n);
      exit when spent + price > p_budget;
      insert into land_blocks (user_id, bx, by, price) values (u, bx_, by_, price) on conflict do nothing;
      spent := spent + price; progressed := true;
    end loop;
  end loop;
  update user_houses set layout = jsonb_set(layout, '{plots}', land_plots_json(u)) where user_id = u;
  return spent;
end $$;

create or replace function public.import_guest_progress(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); p profiles; pts int; v_xp int; rec record; budget int := cfg('import_item_value_cap'); spent int := 0; s jsonb;
        -- guests who played before the Plus collections grew bring what they earned; the window closes by itself
        legacy boolean := now() < coalesce(billing_setting('legacy_guest_import_until')::timestamptz, now());
begin
  select * into p from profiles where id = u for update;
  if p.guest_imported then raise exception 'already imported'; end if;
  if exists (select 1 from coin_transactions where user_id = u and kind not in ('starter')) then raise exception 'account already has progress'; end if;
  if pg_column_size(p_payload) > 2000000 then raise exception 'payload too large'; end if;
  -- items: only valid catalog ids, total value capped
  for rec in select key as item, least(greatest(value::int, 0), 500) as n from jsonb_each_text(coalesce(p_payload->'owned', '{}')) loop
    if rec.n > 0 and exists (select 1 from item_catalog c where c.id = rec.item
        and (not c.is_premium or (legacy and c.id not like 'plus-%' and c.id not in ('companion-fox', 'companion-llama', 'companion-capybara', 'companion-cloud')))) then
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
    if legacy then perform store_house(u, p_payload->'house'); else perform save_house(p_payload->'house'); end if;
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

-- ───────────────────────── grants ─────────────────────────
revoke all on function public.feature_cap(uuid, text), public.feature_window_start(text), public.feature_used(uuid, text, text),
  public.require_allowance(uuid, text, text), public.record_use(uuid, text, text, text), public.settle_use(uuid, text, text, boolean),
  public.store_house(uuid, jsonb), public.land_bought(uuid), public.count_rooms(jsonb), public.settle_room_session(),
  public.check_profile_cosmetics(), public.import_guest_land(uuid, jsonb, int) from public, anon, authenticated;
revoke all on function public.feature_begin(text, text, text), public.feature_end(text, text, boolean), public.my_feature_access(),
  public.save_house_design(text, jsonb), public.delete_house_design(uuid) from public, anon;
grant execute on function public.feature_begin(text, text, text), public.feature_end(text, text, boolean), public.my_feature_access(),
  public.save_house_design(text, jsonb), public.delete_house_design(uuid) to authenticated;

commit;
