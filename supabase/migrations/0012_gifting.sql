-- StudyLand 0012: point gifting, item gifting and wishlists.
--
-- Study Points are a closed-loop, in-app reward with no real-money value: they cannot be
-- bought, sold, cashed out or traded outside StudyLand. Gifts are a kindness between friends.
--
-- Rules, all enforced here:
-- * Only between friends of at least 24 hours, in the same age group, neither blocked nor
--   suspended, where the recipient accepts gifts. Never to yourself.
-- * Accounts must be at least 3 days old and the sender at least level 2 (anti-farming:
--   fresh throwaway accounts can't funnel points).
-- * Points: 5–100 per gift, at most 5 gifts and 150 points sent per day, 300 received per
--   day, 100 per pair per day. Points received as gifts in the last 7 days can't be
--   re-gifted (no relaying through accounts).
-- * Items: only unplaced, ordinary items (no upgrades, permits, land, paint or companions),
--   1–5 at a time, at most 10 items and 400 points of value per day.
-- * Every transfer is one transaction: both wallets/inventories are locked in a fixed order,
--   balances can never go negative (CHECK constraints), and the client's request id makes
--   retries idempotent (a repeated request returns the first result, never a second gift).
-- * Gifted points are recorded with kinds 'gift-sent' / 'gift-received', carry no XP and are
--   excluded from rankings, achievements and study statistics (which only count study kinds).
--
-- Additive and safe on existing projects.

begin;

insert into public.economy_config (key, value) values
  ('gift_min_points', 5), ('gift_max_points', 100), ('gift_daily_count', 5), ('gift_daily_send', 150),
  ('gift_daily_receive', 300), ('gift_pair_daily', 100), ('gift_min_account_days', 3), ('gift_min_level', 2),
  ('gift_friend_hours', 24), ('gift_item_daily', 10), ('gift_item_value_daily', 400), ('gift_regift_days', 7)
on conflict (key) do nothing;

alter table public.coin_transactions drop constraint if exists coin_transactions_kind_check;
alter table public.coin_transactions add constraint coin_transactions_kind_check check (kind in (
  'starter', 'focus', 'break', 'task', 'daily-goal', 'weekly', 'achievement', 'together', 'purchase', 'import',
  'gift-sent', 'gift-received', 'project'));

create table if not exists public.gifts (
  id uuid primary key,                       -- the client's request id (idempotency)
  sender uuid not null references public.profiles(id) on delete cascade,
  recipient uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('points', 'item')),
  points int not null default 0 check (points >= 0),
  item_id text references public.item_catalog(id),
  quantity int not null default 0 check (quantity >= 0),
  value int not null default 0 check (value >= 0),
  note text not null default '' check (char_length(note) <= 80),
  created_at timestamptz not null default now(),
  check (sender <> recipient),
  check ((kind = 'points' and points > 0 and item_id is null) or (kind = 'item' and item_id is not null and quantity > 0))
);
create index if not exists gifts_sender_day on public.gifts (sender, created_at desc);
create index if not exists gifts_recipient_day on public.gifts (recipient, created_at desc);

create table if not exists public.wishlist_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.item_catalog(id),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.gifts enable row level security;
alter table public.wishlist_items enable row level security;
revoke all on public.gifts, public.wishlist_items from anon;
revoke insert, update, delete on public.gifts, public.wishlist_items from authenticated;
-- defence in depth: balances, ledgers and inventories change only inside SECURITY DEFINER
-- functions, so clients hold no write privilege on them at all
revoke insert, update, delete, truncate on public.coin_wallets, public.coin_transactions, public.user_inventory,
  public.user_houses, public.house_objects, public.house_upgrades from anon, authenticated;
create policy "see my gifts" on public.gifts for select to authenticated using (sender = auth.uid() or recipient = auth.uid());
create policy "see my wishlist" on public.wishlist_items for select to authenticated using (user_id = auth.uid());

-- ───────────────────────── helpers ─────────────────────────
-- How many of an item are placed in the user's saved house (so they can't gift those).
create or replace function public.item_in_use(u uuid, p_item text) returns int
language sql stable security definer set search_path = public as $$
  with h as (select layout from user_houses where user_id = u)
  select (
    (select count(*) from h, jsonb_each(coalesce(h.layout->'floors', '{}')) f where f.value->>'m' = p_item)
    + (select count(*) from h, jsonb_each(coalesce(h.layout->'roofs', '{}')) f where f.value->>'m' = p_item)
    + (select count(*) from h, jsonb_each(coalesce(h.layout->'walls', '{}')) f where f.value->>'m' = p_item or f.value->>'open' = p_item)
    + (select count(*) from h, jsonb_array_elements(coalesce(h.layout->'objects', '[]')) o where o->>'item' = p_item)
    + (select count(*) from h where h.layout->>'paint' = p_item)
  )::int;
$$;

create or replace function public.giftable_item(p_item text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from item_catalog c where c.id = p_item and c.active and not c.one_time
      and c.category not in ('upgrade', 'companion', 'paint', 'land', 'permit')
      and c.id not like 'permit-%' and c.id not like 'land-%' and c.price > 0
  );
$$;

-- Shared eligibility checks; raises a friendly error or returns nothing.
create or replace function public.check_gift_allowed(u uuid, p_to uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare me profiles; them profiles; since timestamptz;
begin
  if p_to = u then raise exception 'blocked: you can’t gift yourself'; end if;
  select * into me from profiles where id = u;
  select * into them from profiles where id = p_to;
  if them.id is null or not can_interact(u, p_to) or not are_friends(u, p_to) then raise exception 'blocked: gifts are only between friends'; end if;
  if them.gift_policy <> 'friends' then raise exception 'blocked: this friend isn’t accepting gifts'; end if;
  if is_suspended(u) or is_suspended(p_to) then raise exception 'blocked: gifting is paused on this account'; end if;
  select created_at into since from friendships where user_id = u and friend_id = p_to;
  if since > now() - make_interval(hours => cfg('gift_friend_hours')) then raise exception 'limit: you can send gifts once you’ve been friends for a day'; end if;
  if me.created_at > now() - make_interval(days => cfg('gift_min_account_days')) or them.created_at > now() - make_interval(days => cfg('gift_min_account_days')) then
    raise exception 'limit: gifting opens a few days after joining';
  end if;
  if level_from_xp((select xp from coin_wallets where user_id = u)) < cfg('gift_min_level') then raise exception 'limit: reach level 2 to send gifts'; end if;
end $$;

-- What I can still send today (for the UI). Mirrors the checks in gift_points/gift_item.
create or replace function public.my_gift_allowance() returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id),
  sent as (select count(*) filter (where kind = 'points') as n_points, coalesce(sum(points), 0) as pts,
                  coalesce(sum(quantity) filter (where kind = 'item'), 0) as items, coalesce(sum(value) filter (where kind = 'item'), 0) as item_value
           from gifts, me where sender = me.id and created_at >= date_trunc('day', now())),
  recv as (select coalesce(sum(points), 0) as pts from gifts, me where recipient = me.id and kind = 'points' and created_at > now() - make_interval(days => cfg('gift_regift_days')))
  select jsonb_build_object(
    'gifts_left', greatest(0, cfg('gift_daily_count') - sent.n_points),
    'points_left', greatest(0, cfg('gift_daily_send') - sent.pts),
    'items_left', greatest(0, cfg('gift_item_daily') - sent.items),
    'item_value_left', greatest(0, cfg('gift_item_value_daily') - sent.item_value),
    'giftable_balance', greatest(0, (select points from coin_wallets, me where user_id = me.id) - recv.pts),
    'min', cfg('gift_min_points'), 'max', cfg('gift_max_points'),
    'level_ok', level_from_xp((select xp from coin_wallets, me where user_id = me.id)) >= cfg('gift_min_level')
  ) from sent, recv;
$$;

-- ───────────────────────── point gifts ─────────────────────────
create or replace function public.gift_points(p_to uuid, p_amount int, p_request uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); g gifts; n int; total int; received int; pair int; bal int; v_note text := left(trim(coalesce(p_note, '')), 80);
begin
  if p_request is null then raise exception 'invalid request'; end if;
  -- idempotent retry: return the original result, never gift twice
  select * into g from gifts where id = p_request;
  if found then
    if g.sender <> u then raise exception 'invalid request'; end if;
    return jsonb_build_object('gift', g.id, 'points', g.points, 'wallet', wallet_json(u), 'duplicate', true);
  end if;
  if p_amount is null or p_amount < cfg('gift_min_points') or p_amount > cfg('gift_max_points') then raise exception 'limit: gifts are between % and % points', cfg('gift_min_points'), cfg('gift_max_points'); end if;
  if v_note <> '' and not text_is_safe(v_note) then raise exception 'content not allowed'; end if;
  perform check_gift_allowed(u, p_to);

  -- lock both wallets in a fixed order so concurrent gifts can't deadlock or double-spend
  perform 1 from coin_wallets where user_id in (u, p_to) order by user_id for update;

  select count(*), coalesce(sum(points), 0) into n, total from gifts where sender = u and kind = 'points' and created_at >= date_trunc('day', now());
  if n >= cfg('gift_daily_count') then raise exception 'limit: that’s all the point gifts for today'; end if;
  if total + p_amount > cfg('gift_daily_send') then raise exception 'limit: daily gifting limit reached (% points left today)', greatest(0, cfg('gift_daily_send') - total); end if;
  select coalesce(sum(points), 0) into total from gifts where recipient = p_to and kind = 'points' and created_at >= date_trunc('day', now());
  if total + p_amount > cfg('gift_daily_receive') then raise exception 'limit: your friend has received all the gifts they can today'; end if;
  select coalesce(sum(points), 0) into pair from gifts where sender = u and recipient = p_to and kind = 'points' and created_at >= date_trunc('day', now());
  if pair + p_amount > cfg('gift_pair_daily') then raise exception 'limit: daily limit for this friend reached'; end if;
  select coalesce(sum(points), 0) into received from gifts where recipient = u and kind = 'points' and created_at > now() - make_interval(days => cfg('gift_regift_days'));
  select points into bal from coin_wallets where user_id = u;
  if bal - received < p_amount then raise exception 'insufficient points: only points you earned yourself can be gifted'; end if;

  insert into gifts (id, sender, recipient, kind, points, note) values (p_request, u, p_to, 'points', p_amount, v_note) returning * into g;
  update coin_wallets set points = points - p_amount, updated_at = now() where user_id = u;
  update coin_wallets set points = points + p_amount, updated_at = now() where user_id = p_to;
  insert into coin_transactions (user_id, kind, points, xp, idempotency_key, label) values
    (u, 'gift-sent', -p_amount, 0, 'gift:' || p_request, 'Gift to ' || (select left(display_name, 30) from profiles where id = p_to)),
    (p_to, 'gift-received', p_amount, 0, 'gift:' || p_request, 'Gift from ' || (select left(display_name, 30) from profiles where id = u));
  perform notify(p_to, 'gift', (select left(display_name, 30) from profiles where id = u) || ' sent you ' || p_amount || ' Study Points', nullif(v_note, ''), '/app/community/friends?tab=gifts', u);
  return jsonb_build_object('gift', g.id, 'points', p_amount, 'wallet', wallet_json(u));
end $$;

-- ───────────────────────── item gifts ─────────────────────────
create or replace function public.gift_item(p_to uuid, p_item text, p_qty int, p_request uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); g gifts; q int := coalesce(p_qty, 1); it item_catalog; have int; n int; val int; v_note text := left(trim(coalesce(p_note, '')), 80);
begin
  if p_request is null then raise exception 'invalid request'; end if;
  select * into g from gifts where id = p_request;
  if found then
    if g.sender <> u then raise exception 'invalid request'; end if;
    return jsonb_build_object('gift', g.id, 'item', g.item_id, 'quantity', g.quantity, 'duplicate', true);
  end if;
  if q < 1 or q > 5 then raise exception 'limit: you can gift 1 to 5 at a time'; end if;
  if not giftable_item(p_item) then raise exception 'blocked: this item can’t be gifted'; end if;
  if v_note <> '' and not text_is_safe(v_note) then raise exception 'content not allowed'; end if;
  perform check_gift_allowed(u, p_to);
  select * into it from item_catalog where id = p_item;

  -- lock both inventories (sender first by id order) before reading quantities
  perform 1 from user_inventory where item_id = p_item and user_id in (u, p_to) order by user_id for update;
  select coalesce(sum(quantity), 0), coalesce(sum(value), 0) into n, val from gifts where sender = u and kind = 'item' and created_at >= date_trunc('day', now());
  if n + q > cfg('gift_item_daily') then raise exception 'limit: that’s all the item gifts for today'; end if;
  if val + it.price * q > cfg('gift_item_value_daily') then raise exception 'limit: daily gift value reached'; end if;
  select quantity_owned into have from user_inventory where user_id = u and item_id = p_item;
  if coalesce(have, 0) - item_in_use(u, p_item) < q then raise exception 'insufficient items: only items not placed in your house can be gifted'; end if;

  insert into gifts (id, sender, recipient, kind, item_id, quantity, value, note) values (p_request, u, p_to, 'item', p_item, q, it.price * q, v_note) returning * into g;
  update user_inventory set quantity_owned = quantity_owned - q, updated_at = now() where user_id = u and item_id = p_item;
  insert into user_inventory (user_id, item_id, quantity_owned) values (p_to, p_item, q)
    on conflict (user_id, item_id) do update set quantity_owned = user_inventory.quantity_owned + q, updated_at = now();
  delete from wishlist_items where user_id = p_to and item_id = p_item;
  perform notify(p_to, 'gift', (select left(display_name, 30) from profiles where id = u) || ' sent you ' || it.name || case when q > 1 then ' ×' || q else '' end, nullif(v_note, ''), '/app/inventory', u);
  return jsonb_build_object('gift', g.id, 'item', p_item, 'quantity', q);
end $$;

-- ───────────────────────── wishlists ─────────────────────────
create or replace function public.set_wishlist_item(p_item text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if p_on then
    if not giftable_item(p_item) then raise exception 'blocked: this item can’t be gifted'; end if;
    if (select count(*) from wishlist_items where user_id = u) >= 30 then raise exception 'limit: your wishlist is full (30 items)'; end if;
    insert into wishlist_items (user_id, item_id) values (u, p_item) on conflict do nothing;
  else
    delete from wishlist_items where user_id = u and item_id = p_item;
  end if;
end $$;

-- A friend's wishlist (or mine).
create or replace function public.get_wishlist(p_user uuid) returns table (item_id text, name text, price int, added_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare u uuid := require_user();
begin
  if p_user <> u and not (are_friends(u, p_user) and can_interact(u, p_user)) then raise exception 'blocked: wishlists are shared with friends'; end if;
  return query select w.item_id, c.name, c.price, w.created_at from wishlist_items w join item_catalog c on c.id = w.item_id where w.user_id = p_user order by w.created_at desc;
end $$;

-- Gifts I sent or received recently, with the other person's name (when still visible).
create or replace function public.list_my_gifts() returns table (id uuid, direction text, other_id uuid, other_name text, kind text, points int, item_id text, quantity int, note text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, case when g.sender = auth.uid() then 'sent' else 'received' end,
    case when g.sender = auth.uid() then g.recipient else g.sender end,
    case when is_blocked_between(g.sender, g.recipient) then null else p.display_name end,
    g.kind, g.points, g.item_id, g.quantity, g.note, g.created_at
  from gifts g join profiles p on p.id = case when g.sender = auth.uid() then g.recipient else g.sender end
  where auth.uid() in (g.sender, g.recipient)
  order by g.created_at desc limit 50;
$$;

revoke execute on function public.item_in_use(uuid, text), public.giftable_item(text), public.check_gift_allowed(uuid, uuid),
  public.my_gift_allowance(), public.gift_points(uuid, int, uuid, text), public.gift_item(uuid, text, int, uuid, text),
  public.set_wishlist_item(text, boolean), public.get_wishlist(uuid), public.list_my_gifts() from public, anon;
revoke execute on function public.item_in_use(uuid, text), public.check_gift_allowed(uuid, uuid) from authenticated;
grant execute on function public.giftable_item(text), public.my_gift_allowance(), public.gift_points(uuid, int, uuid, text),
  public.gift_item(uuid, text, int, uuid, text), public.set_wishlist_item(text, boolean), public.get_wishlist(uuid), public.list_my_gifts() to authenticated;

commit;
