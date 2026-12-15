-- StudyLand 0029: shared homes. Up to four friends look after one house by studying.
--
-- The house is fixed (four bedrooms, a living room, a garden); what's inside is theirs to choose.
-- Rules, all enforced here and not in the app:
-- * Only someone with Plus can open a home or invite. Everyone invited takes part for free.
-- * Only the owner's friends can be invited, in the same age group, never under 13. Strangers can't
--   look inside: every read goes through shared_home_state(), which is for members only.
-- * A bedroom is furnished by the person who sleeps there. The living room and garden are everyone's.
-- * Anyone may move things in the common rooms, but only the person who bought a piece can take it
--   away. It then goes back to their own storage, so nothing anyone paid for is ever lost.
-- * Every edit locks the home's row first, so two people can't put two things in one spot.
-- * When the owner's Plus ends the home stays open and furnishable for the people already in it;
--   only new invitations and new homes wait for Plus. When the owner leaves, the member who has been
--   there longest takes over. The last one out closes the home.
-- * Contributions are counted focus minutes since joining, read from the real session history. They
--   are never taken from anyone's own total.
--
-- The app keeps this behind the `sharedHomes` flag. Apply after 0028.

begin;

create table if not exists public.shared_homes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner uuid not null references public.profiles(id) on delete cascade,
  goal_min int not null default 300 check (goal_min between 60 and 3000),
  created_at timestamptz not null default now()
);
create table if not exists public.shared_home_members (
  home_id uuid not null references public.shared_homes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot int not null check (slot between 0 and 3),
  joined_at timestamptz not null default now(),
  primary key (home_id, user_id),
  unique (home_id, slot)
);
create index if not exists shared_home_members_user on public.shared_home_members (user_id);
create table if not exists public.shared_home_invites (
  home_id uuid not null references public.shared_homes(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (home_id, to_user)
);
create table if not exists public.shared_home_items (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.shared_homes(id) on delete cascade,
  item_id text not null references public.item_catalog(id),
  x int not null,
  y int not null,
  rot int not null default 0 check (rot in (0, 1)),
  color int not null default 0 check (color between 0 and 12),
  placed_by uuid not null references public.profiles(id) on delete cascade,
  placed_at timestamptz not null default now()
);
create index if not exists shared_home_items_home on public.shared_home_items (home_id);
create table if not exists public.shared_home_log (
  id bigint generated always as identity primary key,
  home_id uuid not null references public.shared_homes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('opened', 'joined', 'left', 'removed', 'placed', 'moved', 'took', 'goal', 'owner', 'renamed')),
  detail text,
  at timestamptz not null default now()
);
create index if not exists shared_home_log_home on public.shared_home_log (home_id, id desc);

do $$ declare t text; begin
  foreach t in array array['shared_homes', 'shared_home_members', 'shared_home_invites', 'shared_home_items', 'shared_home_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

insert into public.feature_limits (feature_id, name, tier, free_limit, plus_limit, period, per_key, grace_min, counted, kept) values
  ('shared-homes', 'Opening a shared home', 'limited', 0, 1, 'total', false, null, null, false)
on conflict (feature_id) do nothing;

-- ───────────────────────── the plan of the house (mirrored by src/game/sharedHome.ts) ─────────────────────────
-- 12 × 10 tiles of land. House: x 1–9, y 1–6. Bedrooms are 3 × 3: three along the back, one front right.
create or replace function public.shared_zone(p_x int, p_y int) returns text
language sql immutable as $$
  select case
    when p_x < 0 or p_y < 0 or p_x > 11 or p_y > 9 then 'out'
    when p_x between 1 and 3 and p_y between 1 and 3 then 'bed0'
    when p_x between 4 and 6 and p_y between 1 and 3 then 'bed1'
    when p_x between 7 and 9 and p_y between 1 and 3 then 'bed2'
    when p_x between 7 and 9 and p_y between 4 and 6 then 'bed3'
    when p_x between 1 and 6 and p_y between 4 and 6 then 'living'
    else 'garden' end;
$$;

create or replace function public.shared_tiles(p_item text, p_x int, p_y int, p_rot int) returns table (x int, y int)
language sql stable security definer set search_path = public as $$
  select p_x + dx, p_y + dy from item_catalog c,
    generate_series(0, (case when p_rot = 1 then c.size_d else c.size_w end) - 1) dx,
    generate_series(0, (case when p_rot = 1 then c.size_w else c.size_d end) - 1) dy
  where c.id = p_item;
$$;

create or replace function public.shared_slot(p_home uuid, u uuid) returns int
language sql stable security definer set search_path = public as $$
  select slot from shared_home_members where home_id = p_home and user_id = u;
$$;

-- Raises unless the piece fits there and this person may put it there. Call with the home row locked.
create or replace function public.check_shared_spot(p_home uuid, u uuid, p_item text, p_x int, p_y int, p_rot int, p_ignore uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare c item_catalog; zones text[]; z text; mine text := 'bed' || shared_slot(p_home, u);
begin
  select * into c from item_catalog where id = p_item;
  select array_agg(distinct shared_zone(t.x, t.y)) into zones from shared_tiles(p_item, p_x, p_y, p_rot) t;
  if zones is null or cardinality(zones) <> 1 or zones[1] = 'out' then raise exception 'does not fit'; end if;
  z := zones[1];
  if z like 'bed%' and z <> mine then raise exception 'not your room'; end if;
  if z = 'garden' and c.placement not in ('outdoor', 'any') then raise exception 'indoors only'; end if;
  if z <> 'garden' and c.placement = 'outdoor' then raise exception 'outdoors only'; end if;
  -- rugs lie under things; everything else needs its tiles to itself
  if exists (
    select 1 from shared_home_items i join item_catalog ic on ic.id = i.item_id, shared_tiles(i.item_id, i.x, i.y, i.rot) a, shared_tiles(p_item, p_x, p_y, p_rot) b
    where i.home_id = p_home and i.id is distinct from p_ignore and a.x = b.x and a.y = b.y and (ic.placement = 'rug') = (c.placement = 'rug')
  ) then raise exception 'spot taken'; end if;
end $$;

-- Everything someone bought for a home goes back to their own storage.
create or replace function public.return_shared_items(p_home uuid, u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into user_inventory (user_id, item_id, quantity_owned)
    select u, item_id, count(*) from shared_home_items where home_id = p_home and placed_by = u group by item_id
  on conflict (user_id, item_id) do update set quantity_owned = user_inventory.quantity_owned + excluded.quantity_owned, updated_at = now();
  delete from shared_home_items where home_id = p_home and placed_by = u;
end $$;

create or replace function public.leave_home_as(p_home uuid, u uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare heir uuid;
begin
  perform 1 from shared_homes where id = p_home for update;
  perform return_shared_items(p_home, u);
  delete from shared_home_members where home_id = p_home and user_id = u;
  if not found then raise exception 'not a member'; end if;
  insert into shared_home_log (home_id, user_id, action) values (p_home, u, p_action);
  if not exists (select 1 from shared_home_members where home_id = p_home) then
    delete from shared_homes where id = p_home;
  elsif (select owner from shared_homes where id = p_home) = u then
    select user_id into heir from shared_home_members where home_id = p_home order by joined_at, slot limit 1;
    update shared_homes set owner = heir where id = p_home;
    insert into shared_home_log (home_id, user_id, action) values (p_home, heir, 'owner');
  end if;
end $$;

-- Counted focus minutes of one member in this home since `p_since` (never before they joined).
create or replace function public.shared_minutes(u uuid, p_since timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(floor(minutes)) from focus_sessions where user_id = u and rewarded and not imported and minutes >= cfg('focus_short_minutes') and completed_at >= p_since), 0)
        + coalesce((select sum(focus_seconds / 60) from room_attendance where user_id = u and focus_seconds >= cfg('focus_short_minutes') * 60 and first_seen >= p_since), 0))::int;
$$;

-- ───────────────────────── what the app calls ─────────────────────────
create or replace function public.create_shared_home(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); hid uuid; nm text := left(trim(coalesce(p_name, '')), 40);
begin
  if age_of(u) = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not has_plus(u) then raise exception 'plus required'; end if;
  if nm = '' or not text_is_safe(nm) then raise exception 'content not allowed'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text || 'shared-homes', 0));
  if exists (select 1 from shared_homes where owner = u) then raise exception 'limit: you already look after a shared home'; end if;
  if (select count(*) from shared_home_members where user_id = u) >= 3 then raise exception 'limit: you can live in up to 3 shared homes'; end if;
  insert into shared_homes (name, owner) values (nm, u) returning id into hid;
  insert into shared_home_members (home_id, user_id, slot) values (hid, u, 0);
  insert into shared_home_log (home_id, user_id, action) values (hid, u, 'opened');
  return hid;
end $$;

create or replace function public.invite_to_shared_home(p_home uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); h shared_homes;
begin
  select * into h from shared_homes where id = p_home and owner = u for update;
  if not found then raise exception 'only the owner can invite'; end if;
  if not has_plus(u) then raise exception 'plus required'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not can_interact(u, p_user) or not are_friends(u, p_user) then raise exception 'friends only'; end if;
  if exists (select 1 from shared_home_members where home_id = p_home and user_id = p_user) then return; end if;
  if (select count(*) from shared_home_members where home_id = p_home) + (select count(*) from shared_home_invites where home_id = p_home and to_user <> p_user) >= 4 then
    raise exception 'limit: every bedroom is taken';
  end if;
  insert into shared_home_invites (home_id, to_user) values (p_home, p_user) on conflict do nothing;
  if found then
    perform notify(p_user, 'friend', (select display_name from profiles where id = u) || ' invited you to a shared home', h.name, '/app/community/home', u);
  end if;
end $$;

create or replace function public.respond_shared_home(p_home uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); h shared_homes; s int;
begin
  select * into h from shared_homes where id = p_home for update;
  delete from shared_home_invites where home_id = p_home and to_user = u;
  if not found then raise exception 'no invitation'; end if;
  if not coalesce(p_accept, false) then return; end if;
  -- things may have changed since the invitation
  if not can_interact(u, h.owner) then raise exception 'blocked'; end if;
  if exists (select 1 from shared_home_members m where m.home_id = p_home and not can_interact(u, m.user_id)) then raise exception 'blocked'; end if;
  if (select count(*) from shared_home_members where user_id = u) >= 3 then raise exception 'limit: you can live in up to 3 shared homes'; end if;
  select g into s from generate_series(0, 3) g where not exists (select 1 from shared_home_members where home_id = p_home and slot = g) order by g limit 1;
  if s is null then raise exception 'limit: every bedroom is taken'; end if;
  insert into shared_home_members (home_id, user_id, slot) values (p_home, u, s);
  insert into shared_home_log (home_id, user_id, action) values (p_home, u, 'joined');
end $$;

create or replace function public.leave_shared_home(p_home uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform leave_home_as(p_home, require_user(), 'left');
end $$;

create or replace function public.remove_from_shared_home(p_home uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if p_user = u or not exists (select 1 from shared_homes where id = p_home and owner = u) then raise exception 'only the owner can do that'; end if;
  perform leave_home_as(p_home, p_user, 'removed');
end $$;

create or replace function public.update_shared_home(p_home uuid, p_name text default null, p_goal int default null) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); nm text := left(trim(coalesce(p_name, '')), 40);
begin
  if not exists (select 1 from shared_homes where id = p_home and owner = u) then raise exception 'only the owner can do that'; end if;
  if nm <> '' then
    if not text_is_safe(nm) then raise exception 'content not allowed'; end if;
    update shared_homes set name = nm where id = p_home and name <> nm;
    if found then insert into shared_home_log (home_id, user_id, action, detail) values (p_home, u, 'renamed', nm); end if;
  end if;
  if p_goal is not null then
    update shared_homes set goal_min = greatest(60, least(p_goal, 3000)) where id = p_home;
    insert into shared_home_log (home_id, user_id, action, detail) values (p_home, u, 'goal', greatest(60, least(p_goal, 3000))::text);
  end if;
end $$;

-- Buys a piece with the caller's own Study Points and puts it in the home. `p_id` is made by the app,
-- so a retry after a lost connection is the same piece, not a second one.
create or replace function public.place_shared_item(p_home uuid, p_id uuid, p_item text, p_x int, p_y int, p_rot int, p_color int) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); c item_catalog; w coin_wallets;
begin
  perform 1 from shared_homes where id = p_home for update;
  if shared_slot(p_home, u) is null then raise exception 'not a member'; end if;
  if exists (select 1 from shared_home_items where id = p_id) then return; end if;
  if (select count(*) from shared_home_items where home_id = p_home) >= 120 then raise exception 'limit: the home is full'; end if;
  select * into c from item_catalog where id = p_item and active and not one_time and placement in ('floor', 'outdoor', 'any', 'rug');
  if not found then raise exception 'unknown item'; end if;
  if c.is_premium and not has_plus(u) then raise exception 'plus required'; end if;
  select * into w from coin_wallets where user_id = u for update;
  if level_from_xp(w.xp) < c.min_level then raise exception 'level requirement not met'; end if;
  if w.points < c.price then raise exception 'insufficient points'; end if;
  perform check_shared_spot(p_home, u, p_item, p_x, p_y, coalesce(p_rot, 0), null);
  insert into shared_home_items (id, home_id, item_id, x, y, rot, color, placed_by) values (p_id, p_home, p_item, p_x, p_y, coalesce(p_rot, 0), greatest(0, least(coalesce(p_color, 0), 12)), u);
  update coin_wallets set points = points - c.price, updated_at = now() where user_id = u;
  insert into coin_transactions (user_id, kind, points, idempotency_key, label) values (u, 'purchase', -c.price, 'shared:' || p_id, left('Shared home · ' || c.name, 120));
  insert into shared_home_log (home_id, user_id, action, detail) values (p_home, u, 'placed', p_item);
end $$;

create or replace function public.move_shared_item(p_item uuid, p_x int, p_y int, p_rot int) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); i shared_home_items; hid uuid;
begin
  select home_id into hid from shared_home_items where id = p_item;
  perform 1 from shared_homes where id = hid for update;
  select * into i from shared_home_items where id = p_item;
  if not found or shared_slot(i.home_id, u) is null then raise exception 'not a member'; end if;
  -- something in a bedroom is only moved by whoever sleeps there
  if shared_zone(i.x, i.y) like 'bed%' and shared_zone(i.x, i.y) <> 'bed' || shared_slot(i.home_id, u) then raise exception 'not your room'; end if;
  -- and someone else's piece can't be carried off into your own room
  if i.placed_by <> u and shared_zone(p_x, p_y) like 'bed%' then raise exception 'not your item'; end if;
  perform check_shared_spot(i.home_id, u, i.item_id, p_x, p_y, coalesce(p_rot, 0), i.id);
  update shared_home_items set x = p_x, y = p_y, rot = coalesce(p_rot, 0) where id = p_item;
  if (i.x, i.y, i.rot) is distinct from (p_x, p_y, coalesce(p_rot, 0)) then
    insert into shared_home_log (home_id, user_id, action, detail) values (i.home_id, u, 'moved', i.item_id);
  end if;
end $$;

create or replace function public.take_shared_item(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); i shared_home_items; hid uuid;
begin
  select home_id into hid from shared_home_items where id = p_item;
  if hid is null then return; end if; -- already gone (a double tap)
  perform 1 from shared_homes where id = hid for update;
  delete from shared_home_items where id = p_item and placed_by = u returning * into i;
  if not found then
    if exists (select 1 from shared_home_items where id = p_item) then raise exception 'not your item'; end if;
    return;
  end if;
  insert into user_inventory (user_id, item_id, quantity_owned) values (u, i.item_id, 1)
    on conflict (user_id, item_id) do update set quantity_owned = user_inventory.quantity_owned + 1, updated_at = now();
  insert into shared_home_log (home_id, user_id, action, detail) values (hid, u, 'took', i.item_id);
end $$;

create or replace function public.my_shared_homes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return jsonb_build_object(
    'homes', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'mine', h.owner = u, 'members', (select count(*) from shared_home_members x where x.home_id = h.id)) order by m.joined_at)
      from shared_home_members m join shared_homes h on h.id = m.home_id where m.user_id = u), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'from', p.display_name) order by i.created_at desc)
      from shared_home_invites i join shared_homes h on h.id = i.home_id join profiles p on p.id = h.owner where i.to_user = u and can_interact(u, h.owner)), '[]'::jsonb)
  );
end $$;

-- Members only. `total` and `week` are minutes studied since each person moved in.
create or replace function public.shared_home_state(p_home uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); h shared_homes; wk timestamptz := feature_window_start('week');
begin
  select * into h from shared_homes where id = p_home;
  if h.id is null or shared_slot(p_home, u) is null then raise exception 'not a member'; end if;
  return jsonb_build_object(
    'id', h.id, 'name', h.name, 'owner', h.owner, 'goal_min', h.goal_min, 'created_at', h.created_at, 'can_invite', h.owner = u and has_plus(u),
    'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'avatar', p.avatar, 'companion', p.companion, 'slot', m.slot,
        'total', shared_minutes(p.id, m.joined_at), 'week', shared_minutes(p.id, greatest(m.joined_at, wk))) order by m.slot)
      from shared_home_members m join profiles p on p.id = m.user_id where m.home_id = p_home),
    'invited', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name)) from shared_home_invites i join profiles p on p.id = i.to_user where i.home_id = p_home and h.owner = u), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'item', i.item_id, 'x', i.x, 'y', i.y, 'rot', i.rot, 'color', i.color, 'by', i.placed_by) order by i.placed_at) from shared_home_items i where i.home_id = p_home), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('who', p.display_name, 'action', l.action, 'detail', l.detail, 'at', l.at) order by l.id desc)
      from (select * from shared_home_log where home_id = p_home order by id desc limit 25) l left join profiles p on p.id = l.user_id), '[]'::jsonb)
  );
end $$;

-- Deleting an account must not take a home away from the people still living in it.
create or replace function public.pass_on_shared_homes() returns trigger
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  for hid in select home_id from shared_home_members where user_id = old.id loop
    perform leave_home_as(hid, old.id, 'left');
  end loop;
  return old;
end $$;
drop trigger if exists pass_on_shared_homes on public.profiles;
create trigger pass_on_shared_homes before delete on public.profiles for each row execute function public.pass_on_shared_homes();

revoke all on function public.shared_zone(int, int), public.shared_tiles(text, int, int, int), public.shared_slot(uuid, uuid), public.check_shared_spot(uuid, uuid, text, int, int, int, uuid),
  public.return_shared_items(uuid, uuid), public.leave_home_as(uuid, uuid, text), public.shared_minutes(uuid, timestamptz), public.pass_on_shared_homes() from public, anon, authenticated;
revoke all on function public.create_shared_home(text), public.invite_to_shared_home(uuid, uuid), public.respond_shared_home(uuid, boolean), public.leave_shared_home(uuid),
  public.remove_from_shared_home(uuid, uuid), public.update_shared_home(uuid, text, int), public.place_shared_item(uuid, uuid, text, int, int, int, int),
  public.move_shared_item(uuid, int, int, int), public.take_shared_item(uuid), public.my_shared_homes(), public.shared_home_state(uuid) from public, anon;
grant execute on function public.create_shared_home(text), public.invite_to_shared_home(uuid, uuid), public.respond_shared_home(uuid, boolean), public.leave_shared_home(uuid),
  public.remove_from_shared_home(uuid, uuid), public.update_shared_home(uuid, text, int), public.place_shared_item(uuid, uuid, text, int, int, int, int),
  public.move_shared_item(uuid, int, int, int), public.take_shared_item(uuid), public.my_shared_homes(), public.shared_home_state(uuid) to authenticated;

commit;
