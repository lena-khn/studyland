-- StudyLand 0028: launch pricing, a card-free Plus week, new limits, companion pals, fairer points.
--
-- * Prices become history, not a single value. Every Paddle price id a plan has ever used stays in
--   `billing_prices`, so people who subscribed at an earlier price keep renewing (and keep Plus) at
--   the price they agreed to. Before this, replacing a price id would have made their next renewal
--   fail with "unknown price".
-- * This migration never changes what a live plan shows or charges: plans that already have a Paddle
--   price keep it. Move to the launch price in one step, once the new price exists in Paddle:
--     select public.billing_set_price('plus-monthly', 399, 'pri_…');
--     select public.billing_set_price('plus-yearly', 2999, 'pri_…');
-- * The Plus week needs no card and cannot charge: it is a row with an end date, not a subscription.
-- * Nothing anyone owns, wears or earned is taken away.
--
-- Apply after 0027, then redeploy billing-checkout (it now asks has_paid_plus). Rollback: docs/MIGRATIONS.md.

begin;

-- ───────────────────────── prices over time ─────────────────────────
create table if not exists public.billing_prices (
  provider_price_id text primary key,
  plan_id text not null references public.billing_plans(id),
  amount_cents int not null check (amount_cents >= 0),
  currency text not null default 'usd',
  created_at timestamptz not null default now(),
  retired_at timestamptz
);
alter table public.billing_prices enable row level security;
revoke all on public.billing_prices from anon, authenticated;

-- whoever edits billing_plans, by hand or by function, the old and new price ids are both remembered
create or replace function public.remember_price() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.provider_price_id is not null then
    insert into billing_prices (provider_price_id, plan_id, amount_cents, currency) values (old.provider_price_id, old.id, old.amount_cents, old.currency)
    on conflict (provider_price_id) do nothing;
    if new.provider_price_id is distinct from old.provider_price_id then
      update billing_prices set retired_at = now() where provider_price_id = old.provider_price_id;
    end if;
  end if;
  if new.provider_price_id is not null then
    insert into billing_prices (provider_price_id, plan_id, amount_cents, currency) values (new.provider_price_id, new.id, new.amount_cents, new.currency)
    on conflict (provider_price_id) do update set retired_at = null;
  end if;
  return null;
end $$;
drop trigger if exists remember_price on public.billing_plans;
create trigger remember_price after insert or update on public.billing_plans for each row execute function public.remember_price();
insert into public.billing_prices (provider_price_id, plan_id, amount_cents, currency)
  select provider_price_id, id, amount_cents, currency from public.billing_plans where provider_price_id is not null
on conflict do nothing;

-- Launch price and its Paddle price, together: what is shown can never differ from what is charged.
create or replace function public.billing_set_price(p_plan text, p_amount int, p_price text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_price !~ '^pri_[a-zA-Z0-9_]+$' then raise exception 'not a Paddle price id'; end if;
  if p_amount is null or p_amount < 100 then raise exception 'amount is in cents'; end if;
  if exists (select 1 from billing_prices where provider_price_id = p_price and (plan_id <> p_plan or amount_cents <> p_amount)) then
    raise exception 'that price id already stands for another price: create a new one in Paddle';
  end if;
  update billing_plans set amount_cents = p_amount, provider_price_id = p_price where id = p_plan and id <> 'free';
  if not found then raise exception 'unknown plan'; end if;
end $$;

-- only where nothing is on sale yet (new projects, local, sandbox before set-up)
update public.billing_plans set amount_cents = 399 where id = 'plus-monthly' and provider_price_id is null;
update public.billing_plans set amount_cents = 2999 where id = 'plus-yearly' and provider_price_id is null;

create or replace function public.billing_save_subscription(
  p_user uuid, p_provider_sub text, p_customer text, p_price text, p_status text, p_interval text,
  p_period_start timestamptz, p_period_end timestamptz, p_scheduled_change jsonb, p_canceled_at timestamptz,
  p_paused_at timestamptz, p_next_billed_at timestamptz, p_livemode boolean, p_version timestamptz
) returns text
language plpgsql security definer set search_path = public as $$
declare plan text; owner uuid; res int;
begin
  -- any price the plan has ever had, so earlier subscribers keep their agreed price
  select plan_id into plan from billing_prices where provider_price_id = p_price and plan_id <> 'free';
  if plan is null then raise exception 'unknown price %', p_price; end if;
  select user_id into owner from subscriptions where provider_subscription_id = p_provider_sub;
  if owner is not null and owner <> p_user then raise exception 'subscription belongs to another user'; end if;
  insert into subscriptions (user_id, provider, provider_subscription_id, customer_id, price_id, plan_id, status, billing_interval,
                             current_period_start, current_period_end, scheduled_change, cancel_at_period_end, canceled_at,
                             ended_at, paused_at, next_billed_at, livemode, provider_updated_at, last_synced_at)
    values (p_user, 'paddle', p_provider_sub, p_customer, p_price, plan, p_status, p_interval,
            p_period_start, p_period_end, p_scheduled_change, coalesce((p_scheduled_change->>'action') = 'cancel', false), p_canceled_at,
            case when p_status = 'canceled' then coalesce(p_canceled_at, now()) end, p_paused_at, p_next_billed_at,
            coalesce(p_livemode, false), coalesce(p_version, now()), now())
  on conflict (provider_subscription_id) do update set
    customer_id = excluded.customer_id, price_id = excluded.price_id, plan_id = excluded.plan_id, status = excluded.status,
    billing_interval = excluded.billing_interval,
    current_period_start = coalesce(excluded.current_period_start, subscriptions.current_period_start),
    current_period_end = case when excluded.status in ('canceled') then least(coalesce(excluded.current_period_end, subscriptions.current_period_end), coalesce(excluded.canceled_at, now()))
                              else coalesce(excluded.current_period_end, subscriptions.current_period_end) end,
    scheduled_change = excluded.scheduled_change, cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at = excluded.canceled_at, ended_at = excluded.ended_at, paused_at = excluded.paused_at,
    next_billed_at = excluded.next_billed_at, livemode = excluded.livemode,
    provider_updated_at = excluded.provider_updated_at, last_synced_at = now(), updated_at = now()
  where subscriptions.provider_updated_at <= excluded.provider_updated_at;
  get diagnostics res = row_count;
  update billing_checkouts set status = 'completed', updated_at = now() where user_id = p_user and status = 'pending' and p_status in ('active', 'trialing');
  return case when res = 0 then 'stale' else 'saved' end;
end $$;

-- ───────────────────────── the Plus week (no card) ─────────────────────────
insert into public.billing_settings (key, value) values
  ('trial_enabled', 'true'),        -- 'false' hides and refuses new Plus weeks; running ones finish
  ('trial_days', '7'),
  ('trial_min_sessions', '1')       -- counted focus sessions first: the week comes after the core loop, never before
on conflict (key) do nothing;

create table if not exists public.plus_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,  -- one per account, for good
  started_at timestamptz not null default now(),
  ends_at timestamptz not null
);
alter table public.plus_trials enable row level security;
drop policy if exists plus_trials_own on public.plus_trials;
create policy plus_trials_own on public.plus_trials for select to authenticated using (user_id = auth.uid());
revoke all on public.plus_trials from anon, authenticated;
grant select on public.plus_trials to authenticated;

-- a subscription that is paid for (what checkout and billing screens ask)
create or replace function public.has_paid_plus(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from subscriptions s
    where s.user_id = u
      and s.current_period_end is not null
      and (s.revoked_at is null or (s.current_period_start is not null and s.current_period_start > s.revoked_at))
      and (
        (s.status in ('active', 'trialing') and s.current_period_end > now())
        or (s.status = 'past_due' and s.current_period_end + make_interval(days => coalesce(billing_setting('past_due_grace_days')::int, 3)) > now())
      )
  );
$$;
-- still the one entitlement check everything else uses
create or replace function public.has_plus(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select has_paid_plus(u) or exists (select 1 from plus_trials t where t.user_id = u and t.ends_at > now());
$$;

create or replace function public.counted_sessions(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select (select count(*) from focus_sessions where user_id = u and rewarded and minutes >= cfg('focus_short_minutes'))::int
       + (select count(*) from room_attendance where user_id = u and focus_seconds >= cfg('focus_short_minutes') * 60)::int;
$$;

-- null = may start one now; otherwise why not
create or replace function public.trial_block(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when coalesce(billing_setting('trial_enabled'), 'false') <> 'true' then 'off'
    when coalesce(age_of(u), 'teen') = 'child' then 'age'
    when exists (select 1 from plus_trials where user_id = u) then 'used'
    when exists (select 1 from subscriptions where user_id = u) then 'subscribed'
    when counted_sessions(u) < coalesce(billing_setting('trial_min_sessions')::int, 1) then 'study-first'
  end;
$$;

create or replace function public.start_plus_trial() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); why text;
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text || 'plus-trial', 0));
  why := trial_block(u);
  -- a double tap or a second tab: the running week is the answer, not an error
  if why = 'used' and has_plus(u) then return my_entitlements(); end if;
  if why is not null then raise exception 'trial unavailable: %', why; end if;
  insert into plus_trials (user_id, ends_at) values (u, now() + make_interval(days => greatest(1, least(30, coalesce(billing_setting('trial_days')::int, 7)))));
  return my_entitlements();
end $$;

create or replace function public.my_entitlements() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); s subscriptions; t plus_trials; paid boolean := has_paid_plus(u); on_trial boolean; pending boolean;
begin
  select * into s from subscriptions where user_id = u order by current_period_end desc nulls last, updated_at desc limit 1;
  select * into t from plus_trials where user_id = u;
  on_trial := not paid and t.ends_at is not null and t.ends_at > now();
  pending := exists (
    select 1 from billing_checkouts c where c.user_id = u and c.status = 'pending' and c.client_completed_at is not null
      and c.client_completed_at > now() - make_interval(mins => coalesce(billing_setting('checkout_pending_minutes')::int, 30))
  ) and not paid;
  return jsonb_build_object(
    'plus', paid or on_trial,
    'paid', paid,
    'plan', case when paid then s.plan_id else 'free' end,
    'status', case when on_trial and not pending then 'trial' else billing_status_of(s, paid, pending) end,
    'interval', s.billing_interval,
    'period_end', case when on_trial then t.ends_at else s.current_period_end end,
    'next_billed_at', s.next_billed_at,
    'cancel_at_period_end', coalesce((s.scheduled_change->>'action') = 'cancel', false) or coalesce(s.cancel_at_period_end, false),
    'scheduled_change', s.scheduled_change,
    'grace_until', case when s.status = 'past_due' and paid then s.current_period_end + make_interval(days => coalesce(billing_setting('past_due_grace_days')::int, 3)) end,
    'lapsed', (not paid) and s.id is not null,
    'livemode', coalesce(s.livemode, false),
    'can_checkout', age_of(u) = coalesce(billing_setting('min_checkout_age_group'), 'adult'),
    'age_group', age_of(u),
    'trial', jsonb_build_object('days', coalesce(billing_setting('trial_days')::int, 7), 'ends_at', t.ends_at, 'blocked', trial_block(u))
  );
end $$;

create or replace function public.my_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return jsonb_build_object(
    'entitlements', my_entitlements(),
    'subscription', (select to_jsonb(s) - 'user_id' - 'customer_id' || jsonb_build_object('agreed_amount', p.amount_cents, 'agreed_currency', p.currency, 'earlier_price', p.retired_at is not null)
       from subscriptions s left join billing_prices p on p.provider_price_id = s.price_id where s.user_id = u order by s.current_period_end desc nulls last limit 1),
    'invoices', coalesce((select jsonb_agg(to_jsonb(i) - 'user_id' order by i.created_at desc) from (select * from billing_invoices where user_id = u order by created_at desc limit 36) i), '[]'::jsonb),
    'adjustments', coalesce((select jsonb_agg(to_jsonb(a) - 'user_id' order by a.created_at desc) from (select * from billing_adjustments where user_id = u order by created_at desc limit 24) a), '[]'::jsonb),
    'has_customer', exists (select 1 from billing_customers where user_id = u)
  );
end $$;

-- ───────────────────────── new limits ─────────────────────────
insert into public.feature_limits (feature_id, name, tier, free_limit, plus_limit, period, per_key, grace_min, counted, kept) values
  ('active-companions', 'Companions on your land at once', 'limited', 1, 3, 'total', false, null, null, false),
  ('timer-presets', 'Saved timers', 'limited', 2, null, 'total', false, null, null, false),
  ('exam-countdowns', 'Exam countdowns', 'limited', 1, null, 'total', false, null, null, false),
  ('revision-planner', 'Revision planner', 'trial-three', 3, null, 'lifetime', false, null, 'begin', true),
  ('sound-mixes', 'Your own sound mixes', 'trial-three', 3, null, 'lifetime', false, null, 'begin', false),
  ('house-styles', 'House styles on your land', 'trial-three', 3, null, 'lifetime', false, null, 'begin', true)
on conflict (feature_id) do nothing;

-- three starters to choose from; anyone already with a penguin or a star keeps them
insert into public.plus_content (kind, id) values ('companion', 'penguin'), ('companion', 'star') on conflict do nothing;

-- ───────────────────────── pals: more than one companion out at once ─────────────────────────
-- profiles.companion.pals = [{kind, name, accessory, coat}]. Only adopted companions, no duplicates.
-- New pals need Plus; pals already out stay out when Plus ends (nobody's friend disappears).
create or replace function public.check_companion_pals() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb; k text; out_ jsonb := '[]'; plus boolean; before_ jsonb; was jsonb; c text;
begin
  if new.companion is null or jsonb_typeof(new.companion) <> 'object' or not (new.companion ? 'pals') then return new; end if;
  before_ := case when tg_op = 'UPDATE' then coalesce(old.companion->'pals', '[]') else '[]'::jsonb end;
  if jsonb_typeof(new.companion->'pals') = 'array' then
    for p in select value from jsonb_array_elements(new.companion->'pals') loop
      exit when jsonb_array_length(out_) >= 2;
      k := p->>'kind';
      continue when k is null or k = new.companion->>'kind' or out_ @> jsonb_build_array(jsonb_build_object('kind', k));
      continue when not exists (select 1 from user_inventory where user_id = new.id and item_id = 'companion-' || k and quantity_owned > 0);
      was := (select value from jsonb_array_elements(before_) where value->>'kind' = k limit 1);
      c := p->>'coat';
      if was is null or (c is not null and c is distinct from was->>'coat') then
        plus := coalesce(plus, has_plus(new.id));
        if not plus and was is null then continue; end if;
        if not plus then c := was->>'coat'; end if;
      end if;
      if c is not null and not is_plus_content('coat', c) then c := null; end if;
      out_ := out_ || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('kind', k, 'name', left(coalesce(p->>'name', ''), 20), 'accessory', left(coalesce(p->>'accessory', 'none'), 12), 'coat', c)));
    end loop;
  end if;
  new.companion := jsonb_set(new.companion, '{pals}', out_);
  return new;
end $$;
drop trigger if exists profiles_pals on public.profiles;
-- runs after profiles_cosmetics (alphabetical order), which settles the main companion first
create trigger profiles_pals before insert or update of companion on public.profiles
  for each row execute function public.check_companion_pals();

-- profiles.companion now also remembers names and time together for every companion, so it needs more
-- room: past the old 1000 bytes update_my_profile() skipped the save without saying so.
do $$
declare def text := pg_get_functiondef('public.update_my_profile(jsonb)'::regprocedure);
        old_rule text := 'pg_column_size(p_patch->''companion'') < 1000';
begin
  if position(old_rule in def) = 0 then raise exception 'update_my_profile is not the version this migration expects'; end if;
  execute replace(def, old_rule, 'pg_column_size(p_patch->''companion'') < 4000');
end $$;

-- ───────────────────────── points match minutes ─────────────────────────
-- 15 min = 15, 25 = 25, 50 = 50. A long session no longer earns the same as half of one. Nobody earns
-- less than before (20–24 minutes still give 25), and the daily cap (200) is unchanged, so studying
-- for longer than is healthy still earns nothing extra.
insert into public.economy_config (key, value) values ('focus_max_points', 50) on conflict (key) do nothing;
create or replace function public.focus_points(p_min numeric) returns int
language sql stable security definer set search_path = public as $$
  select case when p_min >= cfg('focus_full_minutes') then greatest(cfg('focus_full_points'), least(floor(p_min)::int, cfg('focus_max_points')))::int
              when p_min >= cfg('focus_short_minutes') then greatest(cfg('focus_short_points'), floor(p_min)::int)::int else 0 end;
$$;
create or replace function public.complete_focus_session(p_client_id text, p_minutes numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s focus_sessions; elapsed numeric; mins numeric; study int := 0;
begin
  select * into s from focus_sessions where user_id = u and client_id = p_client_id for update;
  if not found then raise exception 'unknown session'; end if;
  if s.rewarded then return wallet_json(u); end if;
  elapsed := extract(epoch from (now() - s.started_at)) / 60.0;
  mins := greatest(0, least(coalesce(p_minutes, 0), elapsed + 1, coalesce(s.planned_minutes, 240), 240));
  if mins >= cfg('focus_short_minutes') then study := floor(mins)::int; end if;
  update focus_sessions set completed_at = now(), minutes = mins, rewarded = true where user_id = u and client_id = p_client_id;
  return grant_reward(u, 'focus', 'focus:' || p_client_id, focus_points(mins), study, 'Focus session complete', cfg('cap_focus'));
end $$;
-- the first completed session gives 20 extra points
update public.achievement_catalog set points = 20 where id = 'first-steps' and points = 10;

-- ───────────────────────── grants ─────────────────────────
revoke all on function public.remember_price(), public.billing_set_price(text, int, text), public.has_paid_plus(uuid), public.has_plus(uuid),
  public.counted_sessions(uuid), public.trial_block(uuid), public.check_companion_pals(), public.focus_points(numeric),
  public.billing_save_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, jsonb, timestamptz, timestamptz, timestamptz, boolean, timestamptz)
  from public, anon, authenticated;
revoke all on function public.start_plus_trial() from public, anon;
grant execute on function public.start_plus_trial() to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.has_paid_plus(uuid), public.has_plus(uuid), public.billing_set_price(text, int, text),
      public.billing_save_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, jsonb, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to service_role;
    grant select on public.billing_prices, public.plus_trials to service_role;
  end if;
end $$;

commit;
