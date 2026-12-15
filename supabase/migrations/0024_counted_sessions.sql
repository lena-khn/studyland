-- 0024 · Short focus sessions don't count as sessions (Phase 1 audit, Dec 2026).
--
-- A focus session shorter than `focus_short_minutes` (10) still records its minutes,
-- but it no longer counts toward session achievements (first-steps, bookworm),
-- balanced-day, fresh-start or the balanced-week focus days. Mirrors
-- `isCountedSession` in src/game/economy.ts. Only the session filters change.

create or replace function public.claim_weekly_balance(p_week date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); days int; breaks int;
begin
  if p_week <> date_trunc('week', now())::date and p_week <> (date_trunc('week', now()) - interval '7 days')::date then raise exception 'invalid week'; end if;
  select count(distinct completed_at::date) into days from focus_sessions
    where user_id = u and rewarded and minutes >= cfg('focus_short_minutes') and completed_at >= p_week and completed_at < p_week + 7;
  select count(*) into breaks from coin_transactions where user_id = u and kind = 'break' and created_at >= p_week and created_at < p_week + 7;
  if days < cfg('weekly_days_required') or breaks = 0 then raise exception 'milestone not reached'; end if;
  return grant_reward(u, 'weekly', 'weekly:' || p_week, cfg('weekly_points'), cfg('weekly_xp'), 'Balanced week bonus');
end $$;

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
    when 'dream-home' then coalesce((select score from user_houses where user_id = u), 0) >= 300
    else false end;
  if not ok then raise exception 'achievement not earned yet'; end if;
  insert into user_achievements (user_id, achievement_id) values (u, p_achievement);
  return grant_reward(u, 'achievement', 'ach:' || p_achievement, a.points, 10, 'Achievement · ' || a.title);
end $$;
