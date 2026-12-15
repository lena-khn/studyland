-- 0025 · Hours studied replace XP and levels (Dec 2026, Phase 1 of the product audit).
--
-- `coin_wallets.xp` (and `coin_transactions.xp`) now hold COUNTED STUDY MINUTES: the minutes of
-- focus sessions of at least `focus_short_minutes`, solo or in a study room. Nothing else adds
-- to it any more (tasks, breaks, goals, achievements give Study Points only). The column keeps
-- its old name so every existing check keeps working; renaming it is a later cleanup.
--
-- `level_from_xp()` now turns those minutes into an *unlock step*; `item_catalog.min_level`
-- and the land tiers name steps. `unlock_hours()` says how many hours each step needs.
-- Mirrored by unlockHours()/stepFromMinutes() in src/game/config.ts.
--
-- Also drops the house-score achievement ('dream-home').

-- ───────────────────────── unlock steps ─────────────────────────
create or replace function public.unlock_hours(p_step int) returns int language sql immutable as $$
  select case when p_step <= 1 then 0 when p_step = 2 then 2 when p_step = 3 then 5 when p_step = 4 then 10
              when p_step = 5 then 15 when p_step = 6 then 20 when p_step = 7 then 30 when p_step = 8 then 40
              when p_step = 9 then 50 when p_step = 10 then 60 else 60 + 15 * (p_step - 10) end;
$$;

-- name kept for the callers (purchases, land tiers, gifting); the argument is now study minutes
create or replace function public.level_from_xp(p_xp int) returns int language plpgsql immutable as $$
declare n int := 1;
begin
  while n < 100 and unlock_hours(n + 1) * 60 <= coalesce(p_xp, 0) loop n := n + 1; end loop;
  return n;
end $$;

revoke all on function public.unlock_hours(int) from public, anon, authenticated;

-- ───────────────────────── only focus time counts ─────────────────────────
update public.economy_config set value = 0 where key in ('task_xp', 'break_xp', 'daily_goal_xp', 'weekly_xp', 'together_xp');

create or replace function public.complete_focus_session(p_client_id text, p_minutes numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s focus_sessions; elapsed numeric; mins numeric; pts int := 0; study int := 0;
begin
  select * into s from focus_sessions where user_id = u and client_id = p_client_id for update;
  if not found then raise exception 'unknown session'; end if;
  if s.rewarded then return wallet_json(u); end if;
  elapsed := extract(epoch from (now() - s.started_at)) / 60.0;
  -- never credit more minutes than actually elapsed on the server clock (+1 min tolerance)
  mins := greatest(0, least(coalesce(p_minutes, 0), elapsed + 1, coalesce(s.planned_minutes, 240), 240));
  if mins >= cfg('focus_full_minutes') then pts := cfg('focus_full_points');
  elsif mins >= cfg('focus_short_minutes') then pts := cfg('focus_short_points');
  end if;
  if mins >= cfg('focus_short_minutes') then study := floor(mins)::int; end if;
  update focus_sessions set completed_at = now(), minutes = mins, rewarded = true where user_id = u and client_id = p_client_id;
  return grant_reward(u, 'focus', 'focus:' || p_client_id, pts, study, 'Focus session complete', cfg('cap_focus'));
end $$;

-- Study-room minutes count as study time too, even alone; the "together" points still need
-- someone else who really studied in the same session.
create or replace function public.claim_room_reward(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; a room_attendance; mins numeric; others int; pts int := 0; study int := 0; w jsonb;
begin
  select * into s from study_room_sessions where id = p_session;
  if not found then raise exception 'unknown session'; end if;
  select * into a from room_attendance where session_id = p_session and user_id = u for update;
  if not found then return jsonb_build_object('minutes', 0, 'points', 0); end if;
  if a.rewarded_points is not null then return jsonb_build_object('minutes', round(a.focus_seconds / 60.0), 'points', a.rewarded_points, 'already', true); end if;
  mins := a.focus_seconds / 60.0;
  select count(*) into others from room_attendance o where o.session_id = p_session and o.user_id <> u and o.focus_seconds >= 300;
  if mins >= cfg('focus_short_minutes') then
    study := floor(mins)::int;
    if others >= 1 then
      w := grant_reward(u, 'together', 'room:' || p_session, cfg('together_points'), study, 'Studied together', cfg('cap_together'));
    else
      -- alone in the room: time only (kind 'focus', so it never counts as studying together)
      w := grant_reward(u, 'focus', 'room:' || p_session, 0, study, 'Studied in a room');
    end if;
    select points into pts from coin_transactions where user_id = u and idempotency_key = 'room:' || p_session;
  end if;
  update room_attendance set rewarded_points = coalesce(pts, 0) where session_id = p_session and user_id = u;
  return jsonb_build_object('minutes', round(mins), 'points', coalesce(pts, 0), 'xp', study, 'wallet', coalesce(w, wallet_json(u)));
end $$;

-- ───────────────────────── achievements: no house score, no XP ─────────────────────────
delete from public.user_achievements where achievement_id = 'dream-home';
delete from public.achievement_catalog where id = 'dream-home';

create or replace function public.claim_achievement(p_achievement text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); a achievement_catalog; ok boolean := false; h jsonb; land int;
  n_focus int; n_task int; n_buy int; n_floor int; n_wall int; n_roof int; n_furn int; n_garden int; n_upper int;
begin
  select * into a from achievement_catalog where id = p_achievement;
  if not found then raise exception 'unknown achievement'; end if;
  if exists (select 1 from user_achievements where user_id = u and achievement_id = p_achievement) then return wallet_json(u); end if;
  select count(*) into n_focus from focus_sessions where user_id = u and rewarded and minutes >= cfg('focus_short_minutes');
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
    when 'balanced-day' then exists (select 1 from coin_transactions b where b.user_id = u and b.kind = 'break' and exists (select 1 from focus_sessions f where f.user_id = u and f.rewarded and f.minutes >= cfg('focus_short_minutes') and f.completed_at::date = b.created_at::date))
    when 'goal-getter' then exists (select 1 from coin_transactions where user_id = u and kind = 'daily-goal')
    when 'friendly-face' then exists (select 1 from coin_transactions where user_id = u and kind = 'together')
    when 'town-regular' then exists (select 1 from community_posts where author = u)
    when 'looking-good' then exists (select 1 from avatars where user_id = u)
    when 'fresh-start' then exists (
      select 1 from (select completed_at::date d, lag(completed_at::date) over (order by completed_at) prev from focus_sessions where user_id = u and rewarded and minutes >= cfg('focus_short_minutes')) x where d - prev >= 3)
    else false end;
  if not ok then raise exception 'achievement not earned yet'; end if;
  insert into user_achievements (user_id, achievement_id) values (u, p_achievement);
  return grant_reward(u, 'achievement', 'ach:' || p_achievement, a.points, 0, 'Achievement · ' || a.title);
end $$;

-- ───────────────────────── profiles show hours studied, not a level ─────────────────────────
-- A profile as `viewer` is allowed to see it. Returns null when not visible at all.
-- Never includes email, location, age or auth data.
create or replace function public.get_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := require_user(); p profiles; fr boolean; rel text; full_view boolean; lvl int; mins numeric; req friend_requests;
begin
  select * into p from profiles where id = p_user;
  if not found then return null; end if;
  if p_user <> u and not can_interact(u, p_user) then return null; end if;
  fr := are_friends(u, p_user);
  select * into req from friend_requests where status = 'pending' and ((from_user = u and to_user = p_user) or (from_user = p_user and to_user = u)) limit 1;
  rel := case when p_user = u then 'self' when fr then 'friend'
              when req.id is not null and req.from_user = u then 'requested'
              when req.id is not null then 'incoming' else 'none' end;
  full_view := p_user = u or fr or p.profile_visibility = 'public';
  -- strangers only reach a private profile through search, rooms or posts; show the basics
  select floor(xp / 60.0)::int into lvl from coin_wallets where user_id = p_user; -- whole hours studied
  select coalesce(sum(minutes), 0) into mins from focus_sessions where user_id = p_user and completed_at > now() - interval '7 days';
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar', p.avatar, 'companion', p.companion,
    'relationship', rel, 'request_id', req.id,
    'muted', is_muted_by(u, p_user),
    'full', full_view,
    'bio', case when full_view then p.bio end,
    'study_hours', case when full_view then lvl end,
    'week_minutes', case when full_view and (p_user = u or p.activity_sharing or fr) then round(mins) end,
    'member_since', case when full_view then date_trunc('month', p.created_at) end,
    'house_visible', p_user = u or p.house_visibility = 'public' or (p.house_visibility = 'friends' and fr),
    'showcased', exists (select 1 from public_house_shares s where s.user_id = p_user) and p.showcase_opt_in,
    'can_message', p_user <> u and can_message(u, p_user),
    'can_request', p_user <> u and not fr and req.id is null and p.friend_requests = 'everyone',
    'achievements', case when full_view and (p_user = u or p.activity_sharing or fr)
                         then (select coalesce(jsonb_agg(achievement_id order by unlocked_at desc), '[]'::jsonb) from (select achievement_id, unlocked_at from user_achievements where user_id = p_user order by unlocked_at desc limit 12) a) end
  );
end $$;

-- ───────────────────────── backfill: wallets now count minutes ─────────────────────────
update public.coin_wallets w set xp =
    coalesce((select floor(sum(f.minutes))::int from public.focus_sessions f
               where f.user_id = w.user_id and f.rewarded and f.minutes >= cfg('focus_short_minutes')), 0)
  + coalesce((select sum(floor(a.focus_seconds / 60.0))::int from public.room_attendance a
               where a.user_id = w.user_id and a.focus_seconds >= cfg('focus_short_minutes') * 60), 0);
