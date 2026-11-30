-- Secure functions. Every function that changes balances, ownership or shared data is
-- SECURITY DEFINER, pins search_path, derives the user from auth.uid() and re-validates input.

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.cfg(k text) returns int language sql stable set search_path = public as $$
  select value from economy_config where key = k;
$$;

create or replace function public.level_from_xp(p_xp int) returns int language plpgsql immutable as $$
declare n int := 1;
begin
  while 50 * n * (n + 1) <= p_xp loop n := n + 1; end loop;
  return n;
end $$;

create or replace function public.require_user() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'auth required' using errcode = '28000'; end if;
  return u;
end $$;

-- Text that contains contact details, links or blocked words is rejected (mirrors src/lib/sanitize.ts).
create or replace function public.text_is_safe(t text) returns boolean language sql immutable as $$
  select not (
    t ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
    or t ~ '(\+?\d[\s.-]?){8,}'
    or t ~* '(https?://|www\.)\S+'
    or t ~* '\m\S+\.(com|net|org|io|gg|me|app|xyz|ru|tk)\M'
    or t ~* '\m(snap(chat)?|insta(gram)?|discord|telegram|whatsapp|kik|tiktok)\M'
    or t ~* '\m(fuck|shit|bitch|cunt|nigg\w*|fag\w*|retard\w*|kys)\M'
  );
$$;

create or replace function public.wallet_json(u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('points', points, 'xp', xp) from coin_wallets where user_id = u;
$$;

-- Apply a reward exactly once per idempotency key, respecting the daily cap for its kind.
create or replace function public.grant_reward(u uuid, p_kind text, p_key text, p_points int, p_xp int, p_label text, p_cap int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare earned int; pts int := greatest(0, p_points);
begin
  if exists (select 1 from coin_transactions where user_id = u and idempotency_key = p_key) then
    return wallet_json(u);
  end if;
  if p_cap is not null then
    select coalesce(sum(points), 0) into earned from coin_transactions
      where user_id = u and kind = p_kind and points > 0 and created_at >= date_trunc('day', now());
    pts := least(pts, greatest(0, p_cap - earned));
  end if;
  insert into coin_transactions (user_id, kind, points, xp, idempotency_key, label) values (u, p_kind, pts, greatest(0, p_xp), p_key, left(p_label, 120));
  update coin_wallets set points = points + pts, xp = xp + greatest(0, p_xp), updated_at = now() where user_id = u;
  return wallet_json(u);
end $$;

-- ───────────────────────── account lifecycle ─────────────────────────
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
  insert into user_houses (user_id, layout) select new.id, layout from house_templates where id = 'empty-land';
  insert into user_inventory (user_id, item_id, quantity_owned) values (new.id, 'paint-cream', 1);
  perform grant_reward(new.id, 'starter', 'starter', cfg('starter_points'), 0, 'Welcome gift');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth as $$
declare u uuid := require_user();
begin
  update town_plots set owner = null where owner = u;
  delete from auth.users where id = u; -- cascades to every table referencing the user
end $$;

create or replace function public.update_my_profile(p_patch jsonb) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); v text; p jsonb;
begin
  if p_patch ? 'display_name' then
    v := left(trim(p_patch->>'display_name'), 30);
    if v = '' or not text_is_safe(v) then raise exception 'content not allowed'; end if;
    update profiles set display_name = v where id = u;
  end if;
  if p_patch ? 'bio' then
    v := left(trim(p_patch->>'bio'), 200);
    if not text_is_safe(v) then raise exception 'content not allowed'; end if;
    update profiles set bio = v where id = u;
  end if;
  if p_patch ? 'avatar' and pg_column_size(p_patch->'avatar') < 4000 then
    insert into avatars (user_id, config) values (u, p_patch->'avatar') on conflict (user_id) do update set config = excluded.config, updated_at = now();
    update profiles set avatar = p_patch->'avatar' where id = u;
  end if;
  if p_patch ? 'daily_goal_min' then
    update user_goals set daily_focus_min = greatest(0, least((p_patch->>'daily_goal_min')::int, 600)) where user_id = u;
  end if;
  if p_patch ? 'companion' and pg_column_size(p_patch->'companion') < 1000 then
    update profiles set companion = p_patch->'companion' where id = u;
  end if;
  if p_patch ? 'age_group' and p_patch->>'age_group' in ('child', 'teen', 'adult') then
    -- age group can be lowered by the user at any time, but only set upward once
    update profiles set age_group = p_patch->>'age_group' where id = u and (age_group is null or p_patch->>'age_group' < age_group or age_group = 'child' and p_patch->>'age_group' = 'teen');
  end if;
  if p_patch ? 'plot_id' then
    update town_plots set owner = null where owner = u;
    update town_plots set owner = u where id = (p_patch->>'plot_id')::int and owner is null;
    update profiles set plot_id = (select id from town_plots where owner = u) where id = u;
  end if;
  if p_patch ? 'privacy' then
    p := p_patch->'privacy';
    update profiles set
      profile_visibility = coalesce(nullif(p->>'profileVisibility', ''), profile_visibility),
      house_visibility = coalesce(nullif(p->>'houseVisibility', ''), house_visibility),
      showcase_opt_in = coalesce((p->>'showcaseOptIn')::boolean, showcase_opt_in),
      ranking_opt_in = coalesce((p->>'rankingOptIn')::boolean, ranking_opt_in),
      online_status = coalesce((p->>'onlineStatus')::boolean, online_status),
      activity_sharing = coalesce((p->>'activitySharing')::boolean, activity_sharing),
      discoverable = coalesce((p->>'discoverable')::boolean, discoverable) and coalesce(age_group, 'teen') <> 'child',
      friend_requests = coalesce(nullif(p->>'friendRequests', ''), friend_requests)
    where id = u;
    if not coalesce((p->>'showcaseOptIn')::boolean, true) then delete from public_house_shares where user_id = u; end if;
  end if;
end $$;

create or replace function public.server_now() returns timestamptz language sql stable as $$ select now(); $$;

-- ───────────────────────── focus & rewards ─────────────────────────
create or replace function public.start_focus_session(p_client_id text, p_mode text, p_planned_minutes numeric, p_subject text, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if length(p_client_id) > 80 then raise exception 'invalid id'; end if;
  insert into focus_sessions (user_id, client_id, mode, planned_minutes, subject_client_id, task_client_id)
    values (u, p_client_id, p_mode, least(p_planned_minutes, 240), left(p_subject, 80), left(p_task, 80))
    on conflict (user_id, client_id) do nothing;
end $$;

create or replace function public.complete_focus_session(p_client_id text, p_minutes numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s focus_sessions; elapsed numeric; mins numeric; pts int := 0; xp int;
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
  xp := floor(least(mins, cfg('focus_xp_cap_minutes'))) + case when mins >= cfg('focus_short_minutes') then cfg('focus_xp_bonus') else 0 end;
  update focus_sessions set completed_at = now(), minutes = mins, rewarded = true where user_id = u and client_id = p_client_id;
  return grant_reward(u, 'focus', 'focus:' || p_client_id, pts, xp, 'Focus session complete', cfg('cap_focus'));
end $$;

create or replace function public.complete_break(p_client_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  return grant_reward(u, 'break', 'break:' || left(p_client_id, 80), cfg('break_points'), cfg('break_xp'), 'Break taken', cfg('cap_break'));
end $$;

create or replace function public.reward_task_completion(p_task_client_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  update tasks set completed_at = coalesce(completed_at, now()) where user_id = u and client_id = p_task_client_id;
  return grant_reward(u, 'task', 'task:' || left(p_task_client_id, 80), cfg('task_points'), cfg('task_xp'), 'Task completed', cfg('cap_task'));
end $$;

create or replace function public.claim_daily_goal(p_day date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); goal int; done numeric;
begin
  if p_day < current_date - 1 or p_day > current_date + 1 then raise exception 'invalid day'; end if;
  select greatest(daily_focus_min, 30) into goal from user_goals where user_id = u;
  select coalesce(sum(minutes), 0) into done from focus_sessions
    where user_id = u and rewarded and completed_at >= p_day - interval '14 hours' and completed_at < p_day + interval '38 hours';
  if done < coalesce(goal, 60) then raise exception 'goal not reached'; end if;
  return grant_reward(u, 'daily-goal', 'daily-goal:' || p_day, cfg('daily_goal_points'), cfg('daily_goal_xp'), 'Daily goal reached');
end $$;

create or replace function public.claim_weekly_balance(p_week date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); days int; breaks int;
begin
  if p_week <> date_trunc('week', now())::date and p_week <> (date_trunc('week', now()) - interval '7 days')::date then raise exception 'invalid week'; end if;
  select count(distinct completed_at::date) into days from focus_sessions where user_id = u and rewarded and completed_at >= p_week and completed_at < p_week + 7;
  select count(*) into breaks from coin_transactions where user_id = u and kind = 'break' and created_at >= p_week and created_at < p_week + 7;
  if days < cfg('weekly_days_required') or breaks = 0 then raise exception 'milestone not reached'; end if;
  return grant_reward(u, 'weekly', 'weekly:' || p_week, cfg('weekly_points'), cfg('weekly_xp'), 'Balanced week bonus');
end $$;

create or replace function public.complete_together_session(p_room_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; members int;
begin
  select * into s from study_room_sessions where id = p_room_session;
  if not found or not is_room_member(s.room_id) then raise exception 'not a member'; end if;
  if now() < s.started_at + make_interval(mins => greatest(5, s.duration_min / 2)) then raise exception 'session not finished'; end if;
  select count(*) into members from study_room_members where room_id = s.room_id;
  if members < 2 then raise exception 'study together needs friends'; end if;
  return grant_reward(u, 'together', 'together:' || p_room_session, cfg('together_points'), cfg('together_xp'), 'Studied together', cfg('cap_together'));
end $$;

-- Achievements are verified from server-side data before being granted.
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
    when 'room-to-grow' then land > 8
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

-- ───────────────────────── purchases ─────────────────────────
create or replace function public.purchase_item(p_item text, p_qty int, p_request uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); it item_catalog; q int; cost int; w coin_wallets; have int; land int;
begin
  if exists (select 1 from coin_transactions where user_id = u and idempotency_key = 'buy:' || p_request) then return wallet_json(u); end if;
  select * into it from item_catalog where id = p_item and active;
  if not found then raise exception 'unknown item'; end if;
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

-- ───────────────────────── houses ─────────────────────────
-- Validates a layout against ownership, land size and storey permits. Returns the score.
create or replace function public.validate_house(u uuid, p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare land int; max_level int; used jsonb := '{}'; k text; v jsonb; rec record; tiles int := 0; furn int := 0; storeys int; roofs int; openings int := 0; garden int := 0;
begin
  if jsonb_typeof(p_layout) <> 'object' or pg_column_size(p_layout) > 400000 then raise exception 'invalid layout'; end if;
  select land_size into land from user_houses where user_id = u;
  if coalesce((p_layout->>'land')::int, 0) > land then raise exception 'land not owned'; end if;
  max_level := case when exists (select 1 from user_inventory where user_id = u and item_id = 'permit-floor-3') then 3
                    when exists (select 1 from user_inventory where user_id = u and item_id = 'permit-floor-2') then 2 else 1 end;
  -- floors & roofs: "L:x,y"
  for k, v in select * from jsonb_each(coalesce(p_layout->'floors', '{}')) union all select * from jsonb_each(coalesce(p_layout->'roofs', '{}')) loop
    if k !~ '^[0-2]:\d{1,2},\d{1,2}$' then raise exception 'bad tile key'; end if;
    if split_part(k, ':', 1)::int >= max_level then raise exception 'storey permit required'; end if;
    if split_part(split_part(k, ':', 2), ',', 1)::int >= land or split_part(k, ',', 2)::int >= land then raise exception 'outside land'; end if;
    used := jsonb_set(used, array[v->>'m'], to_jsonb(coalesce((used->>(v->>'m'))::int, 0) + 1));
  end loop;
  for k, v in select * from jsonb_each(coalesce(p_layout->'walls', '{}')) loop
    if k !~ '^[0-2]:[hv]:\d{1,2},\d{1,2}$' then raise exception 'bad wall key'; end if;
    if split_part(k, ':', 1)::int >= max_level then raise exception 'storey permit required'; end if;
    used := jsonb_set(used, array[v->>'m'], to_jsonb(coalesce((used->>(v->>'m'))::int, 0) + 1));
    if v ? 'open' then
      used := jsonb_set(used, array[v->>'open'], to_jsonb(coalesce((used->>(v->>'open'))::int, 0) + 1));
      openings := openings + 1;
    end if;
  end loop;
  for v in select * from jsonb_array_elements(coalesce(p_layout->'objects', '[]')) loop
    if (v->>'level')::int >= max_level or (v->>'x')::int >= land or (v->>'y')::int >= land or (v->>'x')::int < 0 or (v->>'y')::int < 0 then raise exception 'object out of bounds'; end if;
    used := jsonb_set(used, array[v->>'item'], to_jsonb(coalesce((used->>(v->>'item'))::int, 0) + 1));
  end loop;
  -- every used item must exist and be owned in sufficient quantity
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

create or replace function public.save_house(p_layout jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); sc int;
begin
  sc := validate_house(u, p_layout);
  update user_houses set layout = p_layout, score = sc, updated_at = now() where user_id = u;
  delete from house_objects where user_id = u;
  insert into house_objects (user_id, instance_id, item_id, level, x, y, rotation, color_variant, wall_key)
    select u, left(o->>'id', 80), o->>'item', (o->>'level')::int, (o->>'x')::int, (o->>'y')::int, coalesce((o->>'rot')::int, 0), coalesce((o->>'color')::int, 0), o->>'wall'
    from jsonb_array_elements(coalesce(p_layout->'objects', '[]')) o
    on conflict do nothing;
  update public_house_shares set layout = p_layout, score = sc, updated_at = now() where user_id = u;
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
    'house', (select layout from user_houses where user_id = u),
    'achievements', coalesce((select jsonb_object_agg(achievement_id, unlocked_at) from user_achievements where user_id = u), '{}'),
    'profile', (select jsonb_build_object('display_name', display_name, 'username', username, 'bio', bio, 'avatar', avatar, 'companion', companion, 'role', role, 'age_group', age_group, 'guest_imported', guest_imported, 'plot_id', plot_id) from profiles where id = u)
  );
end $$;

-- One-time, capped import of guest-mode progress into a fresh account.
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
      if rec.item like 'land-%' then update user_houses set land_size = greatest(land_size, split_part(rec.item, '-', 2)::int) where user_id = u; end if;
    end if;
  end loop;
  pts := least(greatest(coalesce((p_payload->>'points')::int, 0), 0), cfg('import_points_cap'));
  v_xp := least(greatest(coalesce((p_payload->>'xp')::int, 0), 0), cfg('import_xp_cap'));
  insert into coin_transactions (user_id, kind, points, xp, idempotency_key, label) values (u, 'import', pts, v_xp, 'import', 'Guest progress imported');
  update coin_wallets set points = points + pts, xp = coin_wallets.xp + v_xp where user_id = u;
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

-- ───────────────────────── friends ─────────────────────────
create or replace function public.search_users(p_query text) returns table (id uuid, username citext, display_name text, avatar jsonb, companion jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar, p.companion from profiles p, profiles me
  where me.id = auth.uid() and p.id <> me.id and p.discoverable and p.username is not null
    and length(p_query) >= 3 and p.username like lower(p_query) || '%'
    and coalesce(me.age_group, 'teen') <> 'child' and coalesce(p.age_group, 'teen') <> 'child'
    and coalesce(p.age_group, 'teen') = coalesce(me.age_group, 'teen') -- discovery stays within the same age group
    and not is_blocked_between(p.id, me.id)
  order by p.username limit 10;
$$;

create or replace function public.send_friend_request(p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); me profiles; t profiles; n int;
begin
  select * into me from profiles where id = u;
  select * into t from profiles where id = p_to;
  if not found or p_to = u then raise exception 'user not found'; end if;
  if is_blocked_between(u, p_to) or t.friend_requests = 'nobody' then raise exception 'blocked'; end if;
  if coalesce(me.age_group, 'teen') = 'child' or coalesce(t.age_group, 'teen') = 'child' then raise exception 'age restriction'; end if;
  if coalesce(me.age_group, 'teen') <> coalesce(t.age_group, 'teen') then raise exception 'age restriction'; end if;
  if are_friends(u, p_to) then return; end if;
  select count(*) into n from friend_requests where from_user = u and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'rate limit'; end if;
  insert into friend_requests (from_user, to_user) values (u, p_to) on conflict do nothing;
  insert into notifications (user_id, type, title, link) values (p_to, 'friend', left(me.display_name, 30) || ' sent you a friend request', '/app/friends');
end $$;

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r friend_requests;
begin
  select * into r from friend_requests where id = p_request and to_user = u and status = 'pending' for update;
  if not found then raise exception 'request not found'; end if;
  update friend_requests set status = case when p_accept then 'accepted' else 'declined' end where id = p_request;
  if p_accept and not is_blocked_between(r.from_user, u) then
    insert into friendships (user_id, friend_id) values (u, r.from_user), (r.from_user, u) on conflict do nothing;
  end if;
end $$;

create or replace function public.list_friends() returns table (id uuid, username citext, display_name text, avatar jsonb, companion jsonb, plot_id int)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar, p.companion, p.plot_id
  from friendships f join profiles p on p.id = f.friend_id
  where f.user_id = auth.uid() and not is_blocked_between(p.id, auth.uid())
  order by p.display_name;
$$;

create or replace function public.remove_friend(p_friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  delete from friendships where (user_id = u and friend_id = p_friend) or (user_id = p_friend and friend_id = u);
end $$;

create or replace function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if p_user = u then raise exception 'cannot block yourself'; end if;
  insert into blocked_users (blocker, blocked) values (u, p_user) on conflict do nothing;
  delete from friendships where (user_id = u and friend_id = p_user) or (user_id = p_user and friend_id = u);
  delete from friend_requests where (from_user = u and to_user = p_user) or (from_user = p_user and to_user = u);
  delete from study_room_members m using study_rooms r where m.room_id = r.id and r.owner = u and m.user_id = p_user;
  delete from house_reactions where owner = u and reactor = p_user;
end $$;

create or replace function public.get_visitable_house(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); p profiles;
begin
  select * into p from profiles where id = p_user;
  if not found or is_blocked_between(u, p_user) then return null; end if;
  if p_user = u or p.house_visibility = 'public' or (p.house_visibility = 'friends' and are_friends(u, p_user)) then
    return (select jsonb_build_object('layout', layout, 'display_name', p.display_name) from user_houses where user_id = p_user);
  end if;
  return null;
end $$;

create or replace function public.react_to_house(p_owner uuid, p_reaction text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); n int;
begin
  if p_owner = u then raise exception 'cannot react to your own house'; end if;
  if get_visitable_house(p_owner) is null and not exists (select 1 from public_house_shares where user_id = p_owner) then raise exception 'house not visible'; end if;
  select count(*) into n from house_reactions where reactor = u and created_at > now() - interval '1 hour';
  if n >= 30 then raise exception 'rate limit'; end if;
  insert into house_reactions (owner, reactor, reaction) values (p_owner, u, p_reaction) on conflict (owner, reactor) do update set reaction = excluded.reaction;
end $$;

create or replace function public.submit_report(p_target_type text, p_target_id text, p_target_user uuid, p_reason text, p_details text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); n int;
begin
  select count(*) into n from reports where reporter = u and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'rate limit'; end if;
  insert into reports (reporter, target_type, target_id, target_user, reason, details) values (u, p_target_type, left(p_target_id, 80), p_target_user, p_reason, left(coalesce(p_details, ''), 1000));
end $$;

-- ───────────────────────── study rooms ─────────────────────────
create or replace function public.create_study_room(p_name text, p_environment text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); rid uuid; n int;
begin
  if coalesce(my_age_group(), 'teen') = 'child' then raise exception 'age restriction'; end if;
  if not text_is_safe(p_name) then raise exception 'content not allowed'; end if;
  select count(*) into n from study_rooms where owner = u;
  if n >= 10 then raise exception 'rate limit: you can own up to 10 rooms'; end if;
  insert into study_rooms (owner, name, environment) values (u, left(trim(p_name), 40), left(p_environment, 20)) returning id into rid;
  insert into study_room_members (room_id, user_id, role) values (rid, u, 'owner');
  return rid;
end $$;

create or replace function public.list_my_rooms() returns setof study_rooms
language sql stable security definer set search_path = public as $$
  select r.* from study_rooms r join study_room_members m on m.room_id = r.id where m.user_id = auth.uid() and not r.is_public order by r.created_at desc;
$$;

create or replace function public.create_room_invite(p_room uuid, p_hours int, p_max_uses int) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); token text;
begin
  if not exists (select 1 from study_rooms where id = p_room and owner = u and not is_public) then raise exception 'only the host can invite'; end if;
  token := translate(encode(gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into invitation_links (room_id, created_by, token_hash, expires_at, max_uses)
    values (p_room, u, encode(digest(token, 'sha256'), 'hex'), now() + make_interval(hours => greatest(1, least(p_hours, 168))), greatest(1, least(p_max_uses, 25)));
  return token;
end $$;

create or replace function public.join_room_with_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); inv invitation_links; owner uuid; n int;
begin
  if coalesce(my_age_group(), 'teen') = 'child' then raise exception 'age restriction'; end if;
  select * into inv from invitation_links where token_hash = encode(digest(p_token, 'sha256'), 'hex') for update;
  if not found or inv.revoked then raise exception 'invalid invitation'; end if;
  if inv.expires_at < now() then raise exception 'invitation expired'; end if;
  if exists (select 1 from study_room_members where room_id = inv.room_id and user_id = u) then return inv.room_id; end if;
  if inv.uses >= inv.max_uses then raise exception 'invalid invitation: no uses left'; end if;
  select r.owner into owner from study_rooms r where r.id = inv.room_id;
  if is_blocked_between(owner, u) then raise exception 'invalid invitation'; end if;
  select count(*) into n from study_room_members where room_id = inv.room_id;
  if n >= 12 then raise exception 'room is full'; end if;
  insert into study_room_members (room_id, user_id) values (inv.room_id, u);
  update invitation_links set uses = uses + 1 where id = inv.id;
  return inv.room_id;
end $$;

create or replace function public.join_public_space(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if coalesce(my_age_group(), 'teen') = 'child' then raise exception 'age restriction'; end if;
  if not exists (select 1 from study_rooms where id = p_room and is_public) then raise exception 'not a public space'; end if;
  insert into study_room_members (room_id, user_id) values (p_room, u) on conflict do nothing;
end $$;

create or replace function public.remove_room_member(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if not exists (select 1 from study_rooms where id = p_room and owner = u) and not is_moderator() then raise exception 'not allowed'; end if;
  delete from study_room_members where room_id = p_room and user_id = p_user and role <> 'owner';
end $$;

create or replace function public.start_room_session(p_room uuid, p_minutes int) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  select * into s from study_room_sessions where room_id = p_room and started_at + make_interval(mins => duration_min) > now() order by started_at desc limit 1;
  if found then return s; end if; -- one live session at a time
  insert into study_room_sessions (room_id, started_by, duration_min) values (p_room, u, greatest(5, least(p_minutes, 120))) returning * into s;
  return s;
end $$;

-- ───────────────────────── community ─────────────────────────
create or replace function public.create_post(p_channel uuid, p_body text, p_parent uuid, p_kind text, p_attachment jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); me profiles; ch community_channels; n int; v_body text := trim(p_body); pid uuid;
begin
  select * into me from profiles where id = u;
  if coalesce(me.age_group, 'teen') = 'child' then raise exception 'age restriction'; end if;
  if me.community_suspended_until is not null and me.community_suspended_until > now() then raise exception 'blocked: your community access is paused'; end if;
  select * into ch from community_channels where id = p_channel;
  if not found then raise exception 'unknown channel'; end if;
  if ch.read_only and not is_moderator() then raise exception 'blocked: read-only channel'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 or not text_is_safe(v_body) then raise exception 'content not allowed'; end if;
  if p_parent is not null and not exists (select 1 from community_posts where id = p_parent and channel_id = p_channel and parent_id is null and not hidden) then raise exception 'invalid thread'; end if;
  if p_attachment is not null and (pg_column_size(p_attachment) > 200000 or not (p_attachment ? 'house' or p_attachment ? 'achievement')) then raise exception 'invalid attachment'; end if;
  if p_attachment ? 'achievement' and not exists (select 1 from user_achievements where user_id = u and achievement_id = p_attachment->>'achievement') then raise exception 'achievement not unlocked'; end if;
  -- spam prevention: 5 posts per 10 minutes, 60 per day, no identical repeats within an hour
  select count(*) into n from community_posts where author = u and created_at > now() - interval '10 minutes';
  if n >= 5 then raise exception 'rate limit'; end if;
  select count(*) into n from community_posts where author = u and created_at > now() - interval '1 day';
  if n >= 60 then raise exception 'rate limit'; end if;
  if exists (select 1 from community_posts cp where cp.author = u and cp.body = v_body and cp.created_at > now() - interval '1 hour') then raise exception 'rate limit: duplicate post'; end if;
  insert into community_posts (channel_id, author, parent_id, body, kind, attachment)
    values (p_channel, u, p_parent, v_body, case when p_kind in ('post', 'showcase', 'achievement') then p_kind else 'post' end,
            case when p_attachment ? 'house' then jsonb_build_object('house', (select layout from user_houses where user_id = u)) else p_attachment end)
    returning id into pid;
  return pid;
end $$;

create or replace function public.toggle_post_reaction(p_post uuid, p_reaction text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); a uuid;
begin
  select author into a from community_posts where id = p_post and not hidden;
  if not found or is_blocked_between(a, u) or coalesce(my_age_group(), 'teen') = 'child' then raise exception 'not allowed'; end if;
  if exists (select 1 from post_reactions where post_id = p_post and user_id = u and reaction = p_reaction) then
    delete from post_reactions where post_id = p_post and user_id = u and reaction = p_reaction;
  else
    insert into post_reactions (post_id, user_id, reaction) values (p_post, u, p_reaction);
  end if;
end $$;

create or replace function public.moderate(p_report uuid, p_action text, p_target text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if not is_moderator() then raise exception 'moderators only'; end if;
  case p_action
    when 'hide_post' then update community_posts set hidden = true where id = p_target::uuid;
    when 'restore_post' then update community_posts set hidden = false where id = p_target::uuid;
    when 'pin_post' then update community_posts set pinned = true where id = p_target::uuid;
    when 'unpin_post' then update community_posts set pinned = false where id = p_target::uuid;
    when 'warn_user' then insert into notifications (user_id, type, title, body) values (p_target::uuid, 'system', 'A note from the StudyLand moderators', 'Please review the community guidelines. Thank you for helping keep the town kind.');
    when 'suspend_user' then update profiles set community_suspended_until = now() + interval '7 days' where id = p_target::uuid;
    when 'dismiss' then null;
    else raise exception 'unknown action';
  end case;
  if p_report is not null then update reports set status = case when p_action = 'dismiss' then 'dismissed' else 'resolved' end where id = p_report; end if;
  insert into moderation_actions (moderator, report_id, action, target, note) values (u, p_report, p_action, p_target, left(coalesce(p_note, ''), 500));
end $$;

-- ───────────────────────── showcase ─────────────────────────
create or replace function public.publish_house_share(p_layout jsonb, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); h user_houses;
begin
  if coalesce(my_age_group(), 'teen') = 'child' then raise exception 'age restriction'; end if;
  if not text_is_safe(coalesce(p_title, '')) then raise exception 'content not allowed'; end if;
  select * into h from user_houses where user_id = u; -- the server copy is published, never the client payload
  update profiles set showcase_opt_in = true where id = u;
  insert into public_house_shares (user_id, title, layout, score) values (u, left(coalesce(p_title, ''), 60), h.layout, h.score)
    on conflict (user_id) do update set title = excluded.title, layout = excluded.layout, score = excluded.score, updated_at = now();
end $$;

create or replace function public.list_showcase(p_sort text) returns table (user_id uuid, display_name text, avatar jsonb, layout jsonb, score int, reactions bigint, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.user_id, p.display_name, p.avatar, s.layout, s.score, (select count(*) from house_reactions r where r.owner = s.user_id), s.updated_at
  from public_house_shares s join profiles p on p.id = s.user_id
  where p.showcase_opt_in and not is_blocked_between(s.user_id, auth.uid()) and coalesce(my_age_group(), 'teen') <> 'child'
  order by case when p_sort = 'biggest' then s.score end desc nulls last,
           case when p_sort = 'favorites' then (select count(*) from house_reactions r where r.owner = s.user_id) end desc nulls last,
           s.updated_at desc
  limit 40;
$$;

-- Capped, opt-in ranking: each day counts at most `rank_daily_cap` points from balanced activity.
create or replace function public.weekly_balanced_ranking() returns table (user_id uuid, display_name text, avatar jsonb, points bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.avatar, sum(d.pts)::bigint
  from profiles p
  join (
    select t.user_id, t.created_at::date as day, least(sum(t.points), cfg('rank_daily_cap')) as pts
    from coin_transactions t
    where t.kind in ('focus', 'break', 'task') and t.points > 0 and t.created_at >= date_trunc('week', now())
    group by t.user_id, t.created_at::date
  ) d on d.user_id = p.id
  where p.ranking_opt_in and not is_blocked_between(p.id, auth.uid()) and coalesce(p.age_group, 'teen') = coalesce(my_age_group(), 'teen')
  group by p.id, p.display_name, p.avatar
  order by 4 desc limit 20;
$$;

-- ───────────────────────── grants ─────────────────────────
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.server_now(), public.update_my_profile(jsonb), public.delete_my_account(),
  public.start_focus_session(text, text, numeric, text, text), public.complete_focus_session(text, numeric), public.complete_break(text),
  public.reward_task_completion(text), public.claim_daily_goal(date), public.claim_weekly_balance(date), public.complete_together_session(uuid),
  public.claim_achievement(text), public.purchase_item(text, int, uuid), public.save_house(jsonb), public.get_my_state(), public.import_guest_progress(jsonb),
  public.search_users(text), public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean), public.list_friends(), public.remove_friend(uuid),
  public.block_user(uuid), public.get_visitable_house(uuid), public.react_to_house(uuid, text), public.submit_report(text, text, uuid, text, text),
  public.create_study_room(text, text), public.list_my_rooms(), public.create_room_invite(uuid, int, int), public.join_room_with_invite(text),
  public.join_public_space(uuid), public.remove_room_member(uuid, uuid), public.start_room_session(uuid, int),
  public.create_post(uuid, text, uuid, text, jsonb), public.toggle_post_reaction(uuid, text), public.moderate(uuid, text, text, text),
  public.publish_house_share(jsonb, text), public.list_showcase(text), public.weekly_balanced_ranking(),
  public.is_blocked_between(uuid, uuid), public.are_friends(uuid, uuid), public.is_room_member(uuid), public.shares_room(uuid),
  public.has_public_presence(uuid), public.is_moderator(), public.my_age_group()
to authenticated;
-- internal helpers (grant_reward, validate_house, wallet_json, cfg, level_from_xp, require_user, text_is_safe) are NOT callable by clients
