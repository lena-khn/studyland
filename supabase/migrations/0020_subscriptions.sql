-- StudyLand 0020: StudyLand Plus (freemium subscriptions).
--
-- * Configurable plans (`billing_plans`) and Plus content (`plus_content`), mirrored by
--   src/game/plans.ts. Prices are proposals and stay editable here.
-- * Subscriptions, invoices and provider events are written ONLY by the billing Edge
--   Functions (service role) after verifying the provider's webhook signature. Clients can
--   read their own rows and nothing else; no client can grant itself Plus.
-- * `has_plus(u)` is the single entitlement check. It is used inside purchase_item,
--   create_study_room, update_room and save_companion_coat, so Plus is enforced by the
--   database, not by the UI.
-- * When Plus ends nothing is deleted: owned Plus items stay owned and placed, rooms keep
--   their place, companions keep their coat. Only *new* Plus purchases and choices need Plus.
-- * Free features are untouched. Room capacity stays 12 for everyone; Plus hosts may seat 18.
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── configuration ─────────────────────────
create table if not exists public.billing_plans (
  id text primary key check (id in ('free', 'plus-monthly', 'plus-yearly')),
  name text not null,
  amount_cents int not null check (amount_cents >= 0),
  currency text not null default 'usd',
  billing_interval text check (billing_interval in ('month', 'year')),
  -- the provider's price id (Stripe `price_…`), set per environment; null = not purchasable
  provider_price_id text,
  active boolean not null default true,
  sort int not null default 0
);

insert into public.billing_plans (id, name, amount_cents, currency, billing_interval, sort) values
  ('free', 'StudyLand', 0, 'usd', null, 0),
  ('plus-monthly', 'StudyLand Plus · Monthly', 499, 'usd', 'month', 1),
  ('plus-yearly', 'StudyLand Plus · Yearly', 3999, 'usd', 'year', 2)
on conflict (id) do update set name = excluded.name, amount_cents = excluded.amount_cents, currency = excluded.currency, billing_interval = excluded.billing_interval, sort = excluded.sort;

-- Billing switches. `live_enabled` must be flipped by the operator (SQL editor) once pricing,
-- provider, merchant eligibility and billing terms are approved. Until then checkout refuses
-- live keys even if they are configured.
create table if not exists public.billing_settings (
  key text primary key,
  value text not null
);
insert into public.billing_settings (key, value) values
  ('live_enabled', 'false'),
  ('min_checkout_age_group', 'adult'),
  ('past_due_grace_days', '3')
on conflict (key) do nothing;

create table if not exists public.plus_content (
  kind text not null check (kind in ('item', 'environment', 'coat', 'sound', 'feature')),
  id text not null,
  primary key (kind, id)
);
insert into public.plus_content (kind, id) values
  ('item', 'plus-writing-desk'), ('item', 'plus-velvet-sofa'), ('item', 'plus-reading-chair'), ('item', 'plus-arched-bookcase'),
  ('item', 'plus-glass-lamp'), ('item', 'plus-terrarium'), ('item', 'plus-tea-cart'), ('item', 'plus-globe'),
  ('item', 'plus-garden-arbor'), ('item', 'plus-koi-pond'), ('item', 'plus-topiary'), ('item', 'plus-garden-lanterns'),
  ('item', 'plus-paint-forest'), ('item', 'plus-paint-dusk'),
  ('environment', 'tokyo-rain'), ('environment', 'botanical'), ('environment', 'midnight-library'), ('environment', 'mountain-cabin'),
  ('environment', 'sakura-garden'), ('environment', 'bookstore'), ('environment', 'seaside-cafe'), ('environment', 'winter-lodge'),
  ('environment', 'night-train'),
  ('coat', 'coat-midnight'), ('coat', 'coat-snow'), ('coat', 'coat-sakura'), ('coat', 'coat-moss'), ('coat', 'coat-honey'), ('coat', 'coat-dusk'),
  ('sound', 'plus-tokyo-night'), ('sound', 'plus-greenhouse-mist'), ('sound', 'plus-library-hush'), ('sound', 'plus-cabin-snow'),
  ('sound', 'plus-sea-cafe'), ('sound', 'plus-train-rain'),
  ('sound', 'train'), ('sound', 'chimes'), ('sound', 'stream'), ('sound', 'pages'), ('sound', 'city'),
  ('feature', 'advanced-stats'), ('feature', 'large-rooms')
on conflict do nothing;

-- The Plus catalog items (bought with Study Points, by Plus members).
insert into public.item_catalog (id, name, category, price, placement, one_time, min_level, requires_item, is_premium) values
  ('plus-writing-desk', 'Atelier Writing Bureau', 'furniture', 90, 'floor', false, 1, null, true),
  ('plus-velvet-sofa', 'Velvet Channel Sofa', 'furniture', 110, 'floor', false, 1, null, true),
  ('plus-reading-chair', 'Wingback Reading Chair', 'furniture', 70, 'floor', false, 1, null, true),
  ('plus-arched-bookcase', 'Arched Library Bookcase', 'furniture', 85, 'floor', false, 1, null, true),
  ('plus-glass-lamp', 'Glass Globe Lamp', 'lighting', 40, 'floor', false, 1, null, true),
  ('plus-terrarium', 'Terrarium Cabinet', 'decor', 60, 'floor', false, 1, null, true),
  ('plus-tea-cart', 'Brass Tea Trolley', 'kitchen', 55, 'floor', false, 1, null, true),
  ('plus-globe', 'Explorer’s Globe', 'decor', 45, 'floor', false, 1, null, true),
  ('plus-garden-arbor', 'Wisteria Arbour', 'garden', 120, 'outdoor', false, 1, null, true),
  ('plus-koi-pond', 'Koi Pond & Lantern', 'garden', 110, 'outdoor', false, 1, null, true),
  ('plus-topiary', 'Topiary Urn', 'garden', 40, 'outdoor', false, 1, null, true),
  ('plus-garden-lanterns', 'Paper Lantern Pole', 'garden', 36, 'outdoor', false, 1, null, true),
  ('plus-paint-forest', 'Forest Lichen Exterior', 'paint', 40, 'none', true, 1, null, true),
  ('plus-paint-dusk', 'Dusk Rose Exterior', 'paint', 40, 'none', true, 1, null, true)
on conflict (id) do update set is_premium = true, name = excluded.name, price = excluded.price;
update public.item_catalog set size_w = 2, size_d = 1 where id in ('plus-writing-desk', 'plus-velvet-sofa', 'plus-garden-arbor');
update public.item_catalog set size_w = 2, size_d = 2 where id = 'plus-koi-pond';
-- belt and braces: only listed Plus items are premium
update public.item_catalog c set is_premium = exists (select 1 from public.plus_content p where p.kind = 'item' and p.id = c.id);

-- ───────────────────────── records ─────────────────────────
create table if not exists public.billing_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'stripe',
  customer_id text not null unique,
  livemode boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'stripe',
  provider_subscription_id text not null unique,
  plan_id text not null references public.billing_plans(id),
  status text not null check (status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  ended_at timestamptz,
  livemode boolean not null default false,
  -- the provider event that last wrote this row (stale events are ignored)
  provider_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_user on public.subscriptions (user_id, current_period_end desc);

create table if not exists public.billing_invoices (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_subscription_id text,
  amount_cents int not null,
  currency text not null,
  status text not null,
  period_start timestamptz,
  period_end timestamptz,
  hosted_url text,
  pdf_url text,
  created_at timestamptz not null default now()
);
create index if not exists billing_invoices_user on public.billing_invoices (user_id, created_at desc);

-- Every webhook event, once. A replayed event is a no-op.
create table if not exists public.billing_events (
  provider text not null default 'stripe',
  event_id text not null,
  type text not null,
  livemode boolean not null default false,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  primary key (provider, event_id)
);

-- Who started a checkout and the guardian acknowledgement, for support and audits.
create table if not exists public.billing_checkouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.billing_plans(id),
  session_id text,
  livemode boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.billing_plans enable row level security;
alter table public.billing_settings enable row level security;
alter table public.plus_content enable row level security;
alter table public.billing_customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_invoices enable row level security;
alter table public.billing_events enable row level security;
alter table public.billing_checkouts enable row level security;

drop policy if exists billing_plans_read on public.billing_plans;
create policy billing_plans_read on public.billing_plans for select to anon, authenticated using (active);
drop policy if exists plus_content_read on public.plus_content;
create policy plus_content_read on public.plus_content for select to anon, authenticated using (true);
drop policy if exists subscriptions_own on public.subscriptions;
create policy subscriptions_own on public.subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists billing_invoices_own on public.billing_invoices;
create policy billing_invoices_own on public.billing_invoices for select to authenticated using (user_id = auth.uid());
-- billing_settings, billing_customers, billing_events, billing_checkouts: no client policies at all.

revoke insert, update, delete on public.billing_plans, public.plus_content, public.subscriptions, public.billing_invoices,
  public.billing_customers, public.billing_events, public.billing_checkouts, public.billing_settings from anon, authenticated;
grant select on public.billing_plans, public.plus_content, public.subscriptions, public.billing_invoices to authenticated;
grant select on public.billing_plans, public.plus_content to anon;

-- ───────────────────────── entitlements ─────────────────────────
create or replace function public.billing_setting(p_key text) returns text
language sql stable security definer set search_path = public as $$
  select value from billing_settings where key = p_key;
$$;

-- The one Plus check. Active or trialing inside the paid period; past_due keeps Plus for a
-- short grace while the provider retries the card. Cancelled-at-period-end stays `active`
-- (provider semantics) until the period ends.
create or replace function public.has_plus(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from subscriptions s
    where s.user_id = u
      and s.current_period_end is not null
      and (
        (s.status in ('active', 'trialing') and s.current_period_end > now())
        or (s.status = 'past_due' and s.current_period_end + make_interval(days => coalesce(billing_setting('past_due_grace_days')::int, 3)) > now())
      )
  );
$$;

create or replace function public.is_plus_content(p_kind text, p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from plus_content where kind = p_kind and id = p_id);
$$;

-- What the app shows. Never trusted for anything server-side (functions call has_plus).
create or replace function public.my_entitlements() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); s subscriptions; plus boolean := has_plus(u);
begin
  select * into s from subscriptions where user_id = u order by current_period_end desc nulls last, updated_at desc limit 1;
  return jsonb_build_object(
    'plus', plus,
    'plan', case when plus then s.plan_id else 'free' end,
    'status', coalesce(s.status, 'none'),
    'period_end', s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'lapsed', (not plus) and s.id is not null,
    'livemode', coalesce(s.livemode, false),
    'can_checkout', age_of(u) = coalesce(billing_setting('min_checkout_age_group'), 'adult'),
    'age_group', age_of(u)
  );
end $$;

-- The subscription page: current subscription and billing history (owner only).
create or replace function public.my_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return jsonb_build_object(
    'entitlements', my_entitlements(),
    'subscription', (select to_jsonb(s) - 'user_id' from subscriptions s where s.user_id = u order by current_period_end desc nulls last limit 1),
    'invoices', coalesce((select jsonb_agg(to_jsonb(i) - 'user_id' order by i.created_at desc) from (select * from billing_invoices where user_id = u order by created_at desc limit 36) i), '[]'::jsonb),
    'has_customer', exists (select 1 from billing_customers where user_id = u)
  );
end $$;

-- ───────────────────────── written by the webhook (service role only) ─────────────────────────
create or replace function public.billing_upsert_subscription(
  p_user uuid, p_provider_sub text, p_price text, p_status text, p_period_start timestamptz, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_canceled_at timestamptz, p_ended_at timestamptz, p_livemode boolean, p_event_at timestamptz
) returns void
language plpgsql security definer set search_path = public as $$
declare plan text;
begin
  select id into plan from billing_plans where provider_price_id = p_price;
  if plan is null then raise exception 'unknown price %', p_price; end if;
  insert into subscriptions (user_id, provider_subscription_id, plan_id, status, current_period_start, current_period_end,
                             cancel_at_period_end, canceled_at, ended_at, livemode, provider_updated_at)
    values (p_user, p_provider_sub, plan, p_status, p_period_start, p_period_end, coalesce(p_cancel_at_period_end, false),
            p_canceled_at, p_ended_at, coalesce(p_livemode, false), coalesce(p_event_at, now()))
  on conflict (provider_subscription_id) do update set
    plan_id = excluded.plan_id, status = excluded.status, current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at = excluded.canceled_at, ended_at = excluded.ended_at, livemode = excluded.livemode,
    provider_updated_at = excluded.provider_updated_at, updated_at = now()
  -- an older event arriving late never overwrites a newer state
  where subscriptions.provider_updated_at <= excluded.provider_updated_at and subscriptions.user_id = excluded.user_id;
end $$;

revoke all on function public.billing_upsert_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz, timestamptz, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.billing_setting(text) from public, anon, authenticated;
-- has_plus(other user) would reveal someone else's plan: only definer functions call it
revoke all on function public.has_plus(uuid), public.is_plus_content(text, text) from public, anon, authenticated;
grant execute on function public.my_entitlements(), public.my_billing() to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.billing_upsert_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz, timestamptz, boolean, timestamptz) to service_role;
    grant execute on function public.billing_setting(text), public.has_plus(uuid) to service_role;
    grant select, insert, update, delete on public.subscriptions, public.billing_invoices, public.billing_customers,
      public.billing_events, public.billing_checkouts to service_role;
    grant select on public.billing_settings, public.billing_plans, public.profiles to service_role;
  end if;
end $$;

-- ───────────────────────── enforcement ─────────────────────────
-- Plus catalog items need Plus to buy (with Study Points, as always). Owning stays forever.
create or replace function public.purchase_item(p_item text, p_qty int, p_request uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); it item_catalog; q int; cost int; w coin_wallets; have int; land int;
begin
  if exists (select 1 from coin_transactions where user_id = u and idempotency_key = 'buy:' || p_request) then return wallet_json(u); end if;
  select * into it from item_catalog where id = p_item and active;
  if not found then raise exception 'unknown item'; end if;
  if it.is_premium and not has_plus(u) then raise exception 'plus required'; end if;
  q := case when it.one_time then 1 else greatest(1, least(coalesce(p_qty, 1), 50)) end;
  select coalesce(quantity_owned, 0) into have from user_inventory where user_id = u and item_id = it.id;
  if it.one_time and coalesce(have, 0) > 0 then raise exception 'already owned'; end if;
  select * into w from coin_wallets where user_id = u for update;
  if level_from_xp(w.xp) < it.min_level then raise exception 'level requirement not met'; end if;
  if it.requires_item is not null and not exists (select 1 from user_inventory where user_id = u and item_id = it.requires_item and quantity_owned > 0) then
    raise exception 'requirement not met';
  end if;
  cost := it.price * q;
  if w.points < cost then raise exception 'insufficient points'; end if;
  update coin_wallets set points = points - cost, updated_at = now() where user_id = u;
  insert into coin_transactions (user_id, kind, points, idempotency_key, label) values (u, 'purchase', -cost, 'buy:' || p_request, left(it.name || case when q > 1 then ' ×' || q else '' end, 120));
  insert into user_inventory (user_id, item_id, quantity_owned) values (u, it.id, q)
    on conflict (user_id, item_id) do update set quantity_owned = user_inventory.quantity_owned + q, updated_at = now();
  if it.category = 'upgrade' then
    insert into house_upgrades (user_id, upgrade_id) values (u, it.id) on conflict do nothing;
    if it.id like 'land-%' then
      land := split_part(it.id, '-', 2)::int;
      update user_houses set land_size = greatest(land_size, land), layout = jsonb_set(layout, '{land}', to_jsonb(greatest(land_size, land))) where user_id = u;
    end if;
  end if;
  return wallet_json(u);
end $$;

alter table public.study_rooms drop constraint if exists study_rooms_max_members_check;
alter table public.study_rooms add constraint study_rooms_max_members_check check (max_members between 2 and 18);

-- Every study place is now the full-screen room (18 chairs); capacity is a plan limit.
create or replace function public.room_seat_count(p_env text) returns int
language sql immutable as $$ select 18; $$;

create or replace function public.room_capacity_cap(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when has_plus(u) then 18 else 12 end;
$$;

drop function if exists public.create_study_room(text, text, int, int, text, text, int, text);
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
  if is_plus_content('environment', env) and not has_plus(u) then raise exception 'plus required'; end if;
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

drop function if exists public.update_room(uuid, text, text, int, int, boolean, text, text, int, text);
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
    raise exception 'plus required';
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

-- Companion coats: choosing a Plus coat needs Plus; keeping the one you have doesn't.
create or replace function public.check_companion_coat() returns trigger
language plpgsql security definer set search_path = public as $$
declare newc text := new.companion->>'coat'; oldc text := case when tg_op = 'UPDATE' then old.companion->>'coat' else null end;
begin
  if newc is not null and newc is distinct from oldc and is_plus_content('coat', newc) and not has_plus(new.id) then
    new.companion := new.companion - 'coat' || case when oldc is null then '{}'::jsonb else jsonb_build_object('coat', oldc) end;
  end if;
  return new;
end $$;
drop trigger if exists profiles_companion_coat on public.profiles;
create trigger profiles_companion_coat before insert or update of companion on public.profiles
  for each row execute function public.check_companion_coat();

revoke all on function public.room_capacity_cap(uuid), public.check_companion_coat() from public, anon, authenticated;

commit;
