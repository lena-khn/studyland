-- StudyLand 0021: Paddle Billing, full subscription lifecycle and a wider entitlement registry.
--
-- * Paddle replaces Stripe as the provider (0020 stays as history). `billing_plans.provider_price_id`
--   now holds Paddle price ids (`pri_…`), with `provider_product_id` (`pro_…`) alongside.
-- * Subscriptions keep Paddle's own state (active, trialing, past_due, paused, canceled) plus the
--   scheduled change (a cancel or pause at period end) and a local revocation for refunds/chargebacks.
-- * has_plus() stays the ONLY entitlement check. It now also respects revocations.
-- * `plus_content` grows: companion species, focus activities and avatar wardrobe pieces.
--   Avatar pieces and companion species are enforced by a trigger on profiles, like coats.
-- * Hosting caps follow the plans: 6 on Free, 12 with Plus. Existing larger rooms are never shrunk.
-- * Everything is written by the billing Edge Functions with the service role, after Paddle's
--   signature is verified (webhook) or after re-reading the object from Paddle's API (confirm,
--   restore, reconcile). Clients can read their own rows and nothing else.
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── plans & settings ─────────────────────────
alter table public.billing_plans add column if not exists provider_product_id text;
alter table public.billing_plans add column if not exists provider text not null default 'paddle';
update public.billing_plans set provider = 'paddle';
-- price ids from the Stripe era are not Paddle ids; the operator sets pri_… ids per environment
update public.billing_plans set provider_price_id = null where provider_price_id is not null and provider_price_id not like 'pri_%';

insert into public.billing_settings (key, value) values
  ('provider', 'paddle'),
  -- 'sandbox' until the merchant account is approved; production also needs live_enabled + BILLING_ALLOW_LIVE
  ('environment', 'sandbox'),
  ('checkout_pending_minutes', '30')
on conflict (key) do nothing;

-- ───────────────────────── registry ─────────────────────────
alter table public.plus_content drop constraint if exists plus_content_kind_check;
alter table public.plus_content add constraint plus_content_kind_check
  check (kind in ('item', 'environment', 'coat', 'sound', 'feature', 'companion', 'activity', 'hair', 'outfit', 'hat', 'glasses', 'bag', 'expression'));

insert into public.plus_content (kind, id) values
  ('companion', 'fox'), ('companion', 'llama'), ('companion', 'capybara'), ('companion', 'cloud'),
  ('activity', 'gardening'), ('activity', 'cooking'), ('activity', 'painting'), ('activity', 'building'), ('activity', 'knitting'), ('activity', 'fishing'),
  ('hair', 'braids'), ('hair', 'puffs'),
  ('outfit', 'cardigan'), ('outfit', 'pajamas'),
  ('hat', 'beret'), ('hat', 'bucket'),
  ('glasses', 'heart'),
  ('bag', 'satchel'),
  ('expression', 'wink'), ('expression', 'shy')
on conflict do nothing;

-- companions are adopted from the catalog (`companion-<kind>`): Plus species need Plus to adopt
update public.item_catalog c set is_premium =
  exists (select 1 from public.plus_content p where p.kind = 'item' and p.id = c.id)
  or (c.category = 'companion' and exists (select 1 from public.plus_content p where p.kind = 'companion' and 'companion-' || p.id = c.id));

-- ───────────────────────── records ─────────────────────────
alter table public.billing_customers alter column provider set default 'paddle';

alter table public.subscriptions alter column provider set default 'paddle';
alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check
  check (status in ('trialing', 'active', 'past_due', 'paused', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid'));
alter table public.subscriptions add column if not exists customer_id text;
alter table public.subscriptions add column if not exists price_id text;
alter table public.subscriptions add column if not exists billing_interval text check (billing_interval in ('day', 'week', 'month', 'year'));
-- Paddle's scheduled change: {"action": "cancel" | "pause" | "resume", "effective_at": "…"}
alter table public.subscriptions add column if not exists scheduled_change jsonb;
alter table public.subscriptions add column if not exists paused_at timestamptz;
alter table public.subscriptions add column if not exists next_billed_at timestamptz;
-- set by a full refund or chargeback of the payment for the current period; a later paid period clears it
alter table public.subscriptions add column if not exists revoked_at timestamptz;
alter table public.subscriptions add column if not exists revoke_reason text;
alter table public.subscriptions add column if not exists last_synced_at timestamptz not null default now();

-- billing_invoices now holds Paddle transactions (txn_…); invoices are fetched on demand from Paddle
alter table public.billing_invoices add column if not exists invoice_number text;
alter table public.billing_invoices add column if not exists refunded_cents int not null default 0;
alter table public.billing_invoices add column if not exists origin text;
alter table public.billing_invoices add column if not exists tax_cents int;
alter table public.billing_invoices add column if not exists updated_at timestamptz not null default now();

-- refunds, credits and chargebacks (Paddle adjustments)
create table if not exists public.billing_adjustments (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  transaction_id text not null,
  provider_subscription_id text,
  action text not null,
  type text,
  status text not null,
  amount_cents int not null default 0,
  currency text not null default 'USD',
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_adjustments_user on public.billing_adjustments (user_id, created_at desc);

alter table public.billing_checkouts add column if not exists transaction_id text;
alter table public.billing_checkouts add column if not exists status text not null default 'pending' check (status in ('pending', 'completed', 'abandoned', 'failed'));
alter table public.billing_checkouts add column if not exists updated_at timestamptz not null default now();
alter table public.billing_checkouts add column if not exists client_completed_at timestamptz;
create unique index if not exists billing_checkouts_txn on public.billing_checkouts (transaction_id) where transaction_id is not null;

alter table public.billing_events add column if not exists occurred_at timestamptz;
alter table public.billing_events add column if not exists entity_id text;
alter table public.billing_events add column if not exists attempts int not null default 0;
alter table public.billing_events alter column provider set default 'paddle';

alter table public.billing_adjustments enable row level security;
drop policy if exists billing_adjustments_own on public.billing_adjustments;
create policy billing_adjustments_own on public.billing_adjustments for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.billing_adjustments from anon, authenticated;
grant select on public.billing_adjustments to authenticated;

-- the app hears about its own subscription changing (unlocks without a reload, on every device)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'subscriptions') then
    alter publication supabase_realtime add table public.subscriptions;
  end if;
end $$;

-- ───────────────────────── entitlements ─────────────────────────
-- Plus while the paid period runs: active / trialing (including a scheduled cancel, which Paddle keeps
-- `active` until the period ends), or past_due within the grace window. Paused, canceled and revoked
-- (fully refunded / charged back) subscriptions grant nothing.
create or replace function public.has_plus(u uuid) returns boolean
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

-- The one status the app shows, derived from the latest subscription row.
create or replace function public.billing_status_of(s subscriptions, plus boolean, pending boolean) returns text
language sql stable set search_path = public as $$
  select case
    when pending then 'checkout_pending'
    when s.id is null then 'none'
    when s.revoked_at is not null and not plus then 'refunded'
    when s.status = 'paused' then 'paused'
    when s.status = 'past_due' then 'past_due'
    when s.status in ('active', 'trialing') and plus and (s.scheduled_change->>'action') = 'cancel' then 'scheduled_cancel'
    when s.status in ('active', 'trialing') and plus then s.status
    when s.status = 'canceled' then 'canceled'
    when not plus then 'expired'
    else s.status
  end;
$$;

drop function if exists public.my_entitlements();
create or replace function public.my_entitlements() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); s subscriptions; plus boolean := has_plus(u); pending boolean;
begin
  select * into s from subscriptions where user_id = u order by current_period_end desc nulls last, updated_at desc limit 1;
  -- the buyer finished Paddle's payment step but the subscription isn't confirmed yet
  pending := exists (
    select 1 from billing_checkouts c where c.user_id = u and c.status = 'pending' and c.client_completed_at is not null
      and c.client_completed_at > now() - make_interval(mins => coalesce(billing_setting('checkout_pending_minutes')::int, 30))
  ) and not plus;
  return jsonb_build_object(
    'plus', plus,
    'plan', case when plus then s.plan_id else 'free' end,
    'status', billing_status_of(s, plus, pending),
    'interval', s.billing_interval,
    'period_end', s.current_period_end,
    'next_billed_at', s.next_billed_at,
    'cancel_at_period_end', coalesce((s.scheduled_change->>'action') = 'cancel', false) or coalesce(s.cancel_at_period_end, false),
    'scheduled_change', s.scheduled_change,
    'grace_until', case when s.status = 'past_due' and plus then s.current_period_end + make_interval(days => coalesce(billing_setting('past_due_grace_days')::int, 3)) end,
    'lapsed', (not plus) and s.id is not null,
    'livemode', coalesce(s.livemode, false),
    'can_checkout', age_of(u) = coalesce(billing_setting('min_checkout_age_group'), 'adult'),
    'age_group', age_of(u)
  );
end $$;

drop function if exists public.my_billing();
create or replace function public.my_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return jsonb_build_object(
    'entitlements', my_entitlements(),
    'subscription', (select to_jsonb(s) - 'user_id' - 'customer_id' from subscriptions s where s.user_id = u order by current_period_end desc nulls last limit 1),
    'invoices', coalesce((select jsonb_agg(to_jsonb(i) - 'user_id' order by i.created_at desc) from (select * from billing_invoices where user_id = u order by created_at desc limit 36) i), '[]'::jsonb),
    'adjustments', coalesce((select jsonb_agg(to_jsonb(a) - 'user_id' order by a.created_at desc) from (select * from billing_adjustments where user_id = u order by created_at desc limit 24) a), '[]'::jsonb),
    'has_customer', exists (select 1 from billing_customers where user_id = u)
  );
end $$;

grant execute on function public.my_entitlements(), public.my_billing() to authenticated;
revoke all on function public.billing_status_of(subscriptions, boolean, boolean) from public, anon, authenticated;

-- ───────────────────────── written by the billing functions (service role only) ─────────────────────────
-- the Stripe-era writer is retired: one write path only
drop function if exists public.billing_upsert_subscription(uuid, text, text, text, timestamptz, timestamptz, boolean, timestamptz, timestamptz, boolean, timestamptz);

-- A Paddle subscription, re-read from Paddle (or taken from a verified webhook). `p_version` is
-- Paddle's `updated_at`: an older version arriving late never overwrites a newer one.
create or replace function public.billing_save_subscription(
  p_user uuid, p_provider_sub text, p_customer text, p_price text, p_status text, p_interval text,
  p_period_start timestamptz, p_period_end timestamptz, p_scheduled_change jsonb, p_canceled_at timestamptz,
  p_paused_at timestamptz, p_next_billed_at timestamptz, p_livemode boolean, p_version timestamptz
) returns text
language plpgsql security definer set search_path = public as $$
declare plan text; owner uuid; res int;
begin
  select id into plan from billing_plans where provider_price_id = p_price and id <> 'free';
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
    -- Paddle drops the billing period of a canceled/paused subscription: keep the last known one
    current_period_start = coalesce(excluded.current_period_start, subscriptions.current_period_start),
    current_period_end = case when excluded.status in ('canceled') then least(coalesce(excluded.current_period_end, subscriptions.current_period_end), coalesce(excluded.canceled_at, now()))
                              else coalesce(excluded.current_period_end, subscriptions.current_period_end) end,
    scheduled_change = excluded.scheduled_change, cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at = excluded.canceled_at, ended_at = excluded.ended_at, paused_at = excluded.paused_at,
    next_billed_at = excluded.next_billed_at, livemode = excluded.livemode,
    provider_updated_at = excluded.provider_updated_at, last_synced_at = now(), updated_at = now()
  where subscriptions.provider_updated_at <= excluded.provider_updated_at;
  get diagnostics res = row_count;
  -- a paid checkout for this user is no longer pending
  update billing_checkouts set status = 'completed', updated_at = now() where user_id = p_user and status = 'pending' and p_status in ('active', 'trialing');
  return case when res = 0 then 'stale' else 'saved' end;
end $$;

-- A Paddle transaction (a payment, renewal, or failed attempt) for billing history.
create or replace function public.billing_save_transaction(
  p_id text, p_user uuid, p_provider_sub text, p_status text, p_amount int, p_tax int, p_currency text,
  p_period_start timestamptz, p_period_end timestamptz, p_invoice_number text, p_origin text, p_created_at timestamptz
) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into billing_invoices (id, user_id, provider_subscription_id, amount_cents, tax_cents, currency, status, period_start, period_end, invoice_number, origin, created_at)
    values (p_id, p_user, p_provider_sub, coalesce(p_amount, 0), p_tax, upper(coalesce(p_currency, 'USD')), p_status, p_period_start, p_period_end, p_invoice_number, p_origin, coalesce(p_created_at, now()))
  on conflict (id) do update set
    provider_subscription_id = coalesce(excluded.provider_subscription_id, billing_invoices.provider_subscription_id),
    amount_cents = excluded.amount_cents, tax_cents = excluded.tax_cents, currency = excluded.currency,
    -- a completed payment never goes back to failed because of a late event
    status = case when billing_invoices.status in ('completed', 'paid', 'refunded') and excluded.status in ('payment_failed', 'failed', 'ready', 'billed') then billing_invoices.status else excluded.status end,
    period_start = coalesce(excluded.period_start, billing_invoices.period_start), period_end = coalesce(excluded.period_end, billing_invoices.period_end),
    invoice_number = coalesce(excluded.invoice_number, billing_invoices.invoice_number), origin = coalesce(excluded.origin, billing_invoices.origin),
    updated_at = now();
  if p_status in ('completed', 'paid') then
    update billing_checkouts set status = 'completed', updated_at = now() where transaction_id = p_id;
  elsif p_status = 'payment_failed' then
    update billing_checkouts set status = 'failed', updated_at = now() where transaction_id = p_id and status = 'pending';
  end if;
end $$;

-- A refund / chargeback. An APPROVED full refund or any chargeback of the payment that bought the
-- current period revokes Plus for that period. Nothing the member made is touched.
create or replace function public.billing_save_adjustment(
  p_id text, p_user uuid, p_txn text, p_provider_sub text, p_action text, p_type text, p_status text,
  p_amount int, p_currency text, p_reason text
) returns text
language plpgsql security definer set search_path = public as $$
declare inv billing_invoices; refunded int; revoke boolean := false;
begin
  insert into billing_adjustments (id, user_id, transaction_id, provider_subscription_id, action, type, status, amount_cents, currency, reason)
    values (p_id, p_user, p_txn, p_provider_sub, p_action, p_type, p_status, coalesce(p_amount, 0), upper(coalesce(p_currency, 'USD')), left(p_reason, 300))
  on conflict (id) do update set status = excluded.status, type = excluded.type, amount_cents = excluded.amount_cents, reason = excluded.reason, updated_at = now();

  select coalesce(sum(amount_cents), 0) into refunded from billing_adjustments
    where transaction_id = p_txn and status = 'approved' and action in ('refund', 'chargeback', 'chargeback_warning');
  update billing_invoices set refunded_cents = refunded,
    status = case when refunded > 0 and refunded >= amount_cents then 'refunded' when refunded > 0 then 'partially_refunded' else status end,
    updated_at = now()
  where id = p_txn returning * into inv;

  if p_status = 'approved' and (p_action in ('chargeback') or (p_action = 'refund' and (p_type = 'full' or (inv.id is not null and refunded >= inv.amount_cents)))) then
    -- only the period this payment bought (or a subscription whose latest payment it was)
    update subscriptions s set revoked_at = now(), revoke_reason = p_action, updated_at = now()
    where s.provider_subscription_id = coalesce(p_provider_sub, inv.provider_subscription_id)
      and s.revoked_at is null
      and (inv.id is null or inv.period_end is null or inv.period_end >= coalesce(s.current_period_end, now()) - interval '1 day'
           or not exists (select 1 from billing_invoices later where later.provider_subscription_id = s.provider_subscription_id
                          and later.status in ('completed', 'paid') and later.created_at > inv.created_at));
    get diagnostics refunded = row_count;
    revoke := refunded > 0;
  end if;
  return case when revoke then 'revoked' else 'recorded' end;
end $$;

-- Subscriptions the reconciler should re-read from Paddle: anything that could grant Plus,
-- anything whose period has just turned over, and anything not synced for a day.
create or replace function public.billing_due_for_reconcile(p_limit int default 200) returns table (provider_subscription_id text, user_id uuid)
language sql stable security definer set search_path = public as $$
  select s.provider_subscription_id, s.user_id from subscriptions s
  where s.status in ('active', 'trialing', 'past_due', 'paused')
     or s.last_synced_at < now() - interval '1 day' and s.status <> 'canceled'
     or (s.current_period_end between now() - interval '2 days' and now() + interval '1 day')
  order by s.last_synced_at asc
  limit greatest(1, least(p_limit, 1000));
$$;

revoke all on function public.billing_save_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, jsonb, timestamptz, timestamptz, timestamptz, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.billing_save_transaction(text, uuid, text, text, int, int, text, timestamptz, timestamptz, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.billing_save_adjustment(text, uuid, text, text, text, text, text, int, text, text) from public, anon, authenticated;
revoke all on function public.billing_due_for_reconcile(int) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.billing_save_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, jsonb, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to service_role;
    grant execute on function public.billing_save_transaction(text, uuid, text, text, int, int, text, timestamptz, timestamptz, text, text, timestamptz) to service_role;
    grant execute on function public.billing_save_adjustment(text, uuid, text, text, text, text, text, int, text, text) to service_role;
    grant execute on function public.billing_due_for_reconcile(int) to service_role;
    grant select, insert, update, delete on public.billing_adjustments to service_role;
  end if;
end $$;

-- The app says "the buyer finished Paddle's payment step" so it can show a pending state.
-- This never grants anything; only billing_save_subscription can.
create or replace function public.mark_checkout_paid(p_transaction text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  update billing_checkouts set client_completed_at = now(), updated_at = now()
  where user_id = u and transaction_id = p_transaction and status = 'pending';
end $$;
revoke all on function public.mark_checkout_paid(text) from public, anon;
grant execute on function public.mark_checkout_paid(text) to authenticated;

-- ───────────────────────── enforcement ─────────────────────────
-- Hosting caps: 6 on Free, 12 with Plus. A lapsed host's larger room is kept, not shrunk (update_room).
create or replace function public.room_capacity_cap(u uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when has_plus(u) then 12 else 6 end;
$$;
revoke all on function public.room_capacity_cap(uuid) from public, anon, authenticated;

-- Avatar wardrobe and companion species: choosing a Plus piece needs Plus; keeping one you already
-- wear doesn't (fair downgrade). A locked choice is silently replaced by what was there before.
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
    if newk is not null and newk is distinct from oldk and is_plus_content('companion', newk) then
      plus := coalesce(plus, has_plus(new.id));
      if not plus then
        new.companion := case when oldk is null then jsonb_set(new.companion, '{kind}', '"cat"') else jsonb_set(new.companion, '{kind}', to_jsonb(oldk)) end;
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_cosmetics on public.profiles;
create trigger profiles_cosmetics before insert or update of avatar, companion on public.profiles
  for each row execute function public.check_profile_cosmetics();

-- the avatars table mirrors profiles.avatar; keep it in step with what the trigger allowed
create or replace function public.sync_avatar_after_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- always: update_my_profile writes avatars first, then profiles (which the check may have corrected)
  update avatars set config = new.avatar, updated_at = now() where user_id = new.id and config is distinct from new.avatar;
  return null;
end $$;
drop trigger if exists profiles_avatar_mirror on public.profiles;
create trigger profiles_avatar_mirror after update of avatar on public.profiles
  for each row execute function public.sync_avatar_after_check();

revoke all on function public.check_profile_cosmetics(), public.sync_avatar_after_check() from public, anon, authenticated;

commit;
