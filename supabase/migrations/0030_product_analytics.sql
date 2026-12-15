-- StudyLand 0030: small, private product analytics. No third party, no cookies, no free text.
--
-- * An event is a name from a fixed list plus at most one feature id and one screen name. Anything
--   else is dropped, so messages, task names, notes or screen contents can't end up here by accident.
-- * Signed-out visits carry a random id that lives as long as the tab. No IP address is stored.
-- * Under-13s are never recorded. The app also sends nothing when the person has switched it off or
--   their browser asks not to be tracked.
-- * OFF until `analytics_enabled` is 'true': the privacy policy has to mention it first.
--     update public.billing_settings set value = 'true' where key = 'analytics_enabled';
-- * Only admins can read the report; nobody can read single events through the API.
--
-- Apply after 0029.

begin;

insert into public.billing_settings (key, value) values ('analytics_enabled', 'false') on conflict (key) do nothing;

create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  name text not null,
  user_id uuid references auth.users(id) on delete cascade,
  visit text check (char_length(visit) <= 24),
  feature text check (feature ~ '^[a-z0-9-]{1,40}$'),
  screen text check (screen ~ '^[a-z0-9-]{1,40}$'),
  at timestamptz not null default now()
);
create index if not exists app_events_name on public.app_events (name, at desc);
create index if not exists app_events_user on public.app_events (user_id, at desc) where user_id is not null;
create index if not exists app_events_at on public.app_events (at);
alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;

create or replace function public.track_event(p_name text, p_visit text default null, p_feature text default null, p_screen text default null) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if coalesce(billing_setting('analytics_enabled'), 'false') <> 'true' then return; end if;
  if p_name is null or p_name not in ('landing-viewed', 'demo-finished', 'signup-started', 'signup-finished', 'onboarding-finished', 'session-started', 'session-finished',
    'first-reward', 'first-decoration', 'companion-chosen', 'friend-invited', 'room-finished', 'preview-started', 'preview-finished',
    'upgrade-opened', 'upgrade-dismissed', 'pricing-viewed', 'checkout-started', 'trial-started', 'app-opened') then return; end if;
  if u is not null and age_of(u) = 'child' then return; end if;
  -- an honest client sends a handful of these an hour
  if (select count(*) from app_events where at > now() - interval '1 hour' and ((u is not null and user_id = u) or (u is null and visit = left(p_visit, 24)))) >= 120 then return; end if;
  if u is null and (select count(*) from app_events where user_id is null and at > now() - interval '1 minute') >= 600 then return; end if;
  insert into app_events (name, user_id, visit, feature, screen) values (p_name, u, case when u is null then left(p_visit, 24) end,
    case when p_feature ~ '^[a-z0-9-]{1,40}$' then p_feature end, case when p_screen ~ '^[a-z0-9-]{1,40}$' then p_screen end);
end $$;

-- Totals only. Sessions, retention and money come from the real tables, not from events.
create or replace function public.analytics_report(p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); d int := greatest(1, least(coalesce(p_days, 30), 180)); since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 180)));
begin
  if not exists (select 1 from profiles where id = u and role = 'admin') then raise exception 'admins only'; end if;
  delete from app_events where at < now() - interval '400 days';
  return (
    with active as (
      select user_id, completed_at as at from focus_sessions where completed_at > now() - interval '31 days' and not imported
      union all select user_id, last_seen from room_attendance where last_seen > now() - interval '31 days'
      union all select user_id, at from app_events where user_id is not null and at > now() - interval '31 days'
    ), signups as (
      select id, created_at from auth.users where created_at > now() - interval '120 days'
    ), came_back as (
      select s.id, s.created_at, f.completed_at::date - s.created_at::date as day
      from signups s join focus_sessions f on f.user_id = s.id and f.completed_at is not null and not f.imported
    ), paying as (
      select s.user_id, case when s.billing_interval = 'year' then p.amount_cents / 12.0 else p.amount_cents end as monthly, p.currency
      from subscriptions s join billing_prices p on p.provider_price_id = s.price_id
      where s.livemode and s.status = 'active' and s.current_period_end > now() and s.revoked_at is null
    )
    select jsonb_build_object(
      'days', d,
      'enabled', coalesce(billing_setting('analytics_enabled'), 'false') = 'true',
      'active', jsonb_build_object(
        'day', (select count(distinct user_id) from active where at > now() - interval '1 day'),
        'week', (select count(distinct user_id) from active where at > now() - interval '7 days'),
        'month', (select count(distinct user_id) from active where at > now() - interval '30 days')),
      -- of people who joined long enough ago, how many completed a session on that day or the six after it (day 1: that day only)
      'retention', (select jsonb_agg(jsonb_build_object('day', r.n,
          'joined', (select count(*) from signups where created_at < now() - make_interval(days => r.n + r.span)),
          'back', (select count(distinct id) from came_back where created_at < now() - make_interval(days => r.n + r.span) and day between r.n and r.n + r.span - 1)) order by r.n)
        from (values (1, 1), (7, 7), (30, 7)) r(n, span)),
      'signups', (select count(*) from auth.users where created_at > since),
      'sessions', (select count(*) from focus_sessions where completed_at > since and rewarded and not imported and minutes >= cfg('focus_short_minutes')),
      'sessions_per_person', (select round(count(*)::numeric / nullif(count(distinct user_id), 0), 1) from focus_sessions where completed_at > since and rewarded and not imported and minutes >= cfg('focus_short_minutes')),
      'trials', (select count(*) from plus_trials where started_at > since),
      'trials_to_paid', (select count(*) from plus_trials t where t.started_at > since and exists (select 1 from subscriptions s where s.user_id = t.user_id and s.livemode and s.created_at > t.started_at)),
      'paying', (select count(*) from paying),
      'mrr_cents', coalesce((select round(sum(monthly)) from paying where currency = 'usd'), 0),
      'new_paying', (select count(distinct user_id) from subscriptions where livemode and created_at > since),
      'ended', (select count(*) from subscriptions where livemode and ended_at > since),
      'funnel', coalesce((select jsonb_object_agg(name, n) from (select name, count(distinct coalesce(user_id::text, visit)) n from app_events where at > since group by name) e), '{}'::jsonb),
      'interest', coalesce((select jsonb_agg(jsonb_build_object('feature', feature, 'opened', o, 'tried', t) order by o + t desc) from (
          select feature, count(*) filter (where name = 'upgrade-opened') o, count(*) filter (where name = 'preview-started') t
          from app_events where at > since and feature is not null group by feature order by count(*) desc limit 20) i), '[]'::jsonb)
    )
  );
end $$;

revoke all on function public.track_event(text, text, text, text), public.analytics_report(int) from public, anon, authenticated;
grant execute on function public.track_event(text, text, text, text) to anon, authenticated;
grant execute on function public.analytics_report(int) to authenticated;

commit;
