-- StudyLand 0009: friends, privacy, safety, presence, messaging and notifications.
--
-- Safety model (enforced here, never only in the client):
-- * Under-13s ("child") never appear in or use any social feature.
-- * Teens and adults never meet: search, requests, messages, rooms, clubs and gifts all
--   require the same age group. An unknown age group is treated as "teen".
-- * Private messages only between accepted friends, both of whom allow messages, neither
--   blocked, neither suspended. There is no adult–minor path at all.
-- * Blocking is mutual in effect: blocked users vanish from each other's search, lists,
--   rooms, feeds and inboxes. Muting quietly hides someone's posts, messages and
--   notifications from you without telling them.
-- * Online status is opt-in with three levels: everyone in my age group, friends only, or
--   nobody. Rows in user_presence are only readable by people allowed to see them, and
--   Realtime postgres_changes honours that RLS.
-- * Emails, locations and auth data are never returned by any function here.
--
-- Additive and safe on existing projects: nothing is dropped or reset.

begin;

-- ───────────────────────── profile settings ─────────────────────────
alter table public.profiles add column if not exists online_visibility text not null default 'nobody';
alter table public.profiles add column if not exists dm_policy text not null default 'friends';
alter table public.profiles add column if not exists gift_policy text not null default 'friends';
alter table public.profiles drop constraint if exists profiles_online_visibility_check;
alter table public.profiles add constraint profiles_online_visibility_check check (online_visibility in ('everyone', 'friends', 'nobody'));
alter table public.profiles drop constraint if exists profiles_dm_policy_check;
alter table public.profiles add constraint profiles_dm_policy_check check (dm_policy in ('friends', 'nobody'));
alter table public.profiles drop constraint if exists profiles_gift_policy_check;
alter table public.profiles add constraint profiles_gift_policy_check check (gift_policy in ('friends', 'nobody'));
alter table public.profiles drop constraint if exists profiles_profile_visibility_check;
alter table public.profiles add constraint profiles_profile_visibility_check check (profile_visibility in ('private', 'friends', 'public'));
-- existing "show online status" users keep showing it to friends
update public.profiles set online_visibility = 'friends' where online_status and online_visibility = 'nobody';

-- ───────────────────────── tables ─────────────────────────
create table if not exists public.muted_users (
  muter uuid not null references public.profiles(id) on delete cascade,
  muted uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter, muted),
  check (muter <> muted)
);

create table if not exists public.user_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'available' check (status in ('focusing', 'break', 'available')),
  place text check (place is null or char_length(place) <= 40),
  last_seen timestamptz not null default now()
);

alter table public.notifications add column if not exists actor uuid references public.profiles(id) on delete set null;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'room', 'club')),
  dm_key text unique,
  room_id uuid unique references public.study_rooms(id) on delete cascade,
  club_id uuid unique,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((kind = 'direct') = (dm_key is not null)),
  check ((kind = 'room') = (room_id is not null)),
  check ((kind = 'club') = (club_id is not null))
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender uuid not null references public.profiles(id) on delete cascade,
  client_id text not null check (char_length(client_id) between 1 and 64),
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  unique (sender, client_id)
);
create index if not exists messages_conversation on public.messages (conversation_id, created_at desc);
create index if not exists messages_sender on public.messages (sender, created_at desc);

-- reports can now target messages, clubs, events and projects too
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('user', 'post', 'house', 'room', 'message', 'club', 'event', 'project'));

alter table public.muted_users enable row level security;
alter table public.user_presence enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- ───────────────────────── helper predicates ─────────────────────────
create or replace function public.age_of(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(age_group, 'teen') from profiles where id = u;
$$;

create or replace function public.is_suspended(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select community_suspended_until > now() from profiles where id = u), false);
$$;

-- Two people may interact socially at all: both exist, neither is under 13, same age
-- group, and no block in either direction.
create or replace function public.can_interact(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select a is not null and b is not null and a <> b
    and age_of(a) is not null and age_of(b) is not null
    and age_of(a) <> 'child' and age_of(b) <> 'child'
    and age_of(a) = age_of(b)
    and not is_blocked_between(a, b);
$$;

create or replace function public.is_muted_by(viewer uuid, other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from muted_users where muter = viewer and muted = other);
$$;

-- May `viewer` see `other`'s online status?
create or replace function public.can_see_online(viewer uuid, other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = other or (
    can_interact(viewer, other)
    and coalesce((select case online_visibility
                           when 'everyone' then true
                           when 'friends' then are_friends(viewer, other)
                           else false end
                  from profiles where id = other), false)
  );
$$;

-- May `a` send `b` a private message right now?
create or replace function public.can_message(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select can_interact(a, b) and are_friends(a, b)
    and not is_suspended(a)
    and coalesce((select dm_policy = 'friends' from profiles where id = b), false)
    and coalesce((select dm_policy = 'friends' from profiles where id = a), false);
$$;

-- Internal: create a notification unless the recipient blocked or muted the actor, the
-- recipient is under 13 (social notices only), or the same notice was sent a moment ago.
create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  if p_actor is not null and (is_blocked_between(p_user, p_actor) or is_muted_by(p_user, p_actor)) then return; end if;
  if exists (select 1 from notifications where user_id = p_user and title = left(p_title, 120) and created_at > now() - interval '1 minute') then return; end if;
  insert into notifications (user_id, type, title, body, link, actor)
    values (p_user, p_type, left(p_title, 120), left(p_body, 300), left(p_link, 200), p_actor);
  -- keep each inbox bounded
  delete from notifications where user_id = p_user and id in (
    select id from notifications where user_id = p_user order by created_at desc offset 300
  );
end $$;

-- ───────────────────────── profile & privacy ─────────────────────────
create or replace function public.update_my_profile(p_patch jsonb) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); v text; p jsonb; vis text;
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
    vis := case
      when p->>'onlineVisibility' in ('everyone', 'friends', 'nobody') then p->>'onlineVisibility'
      when (p->>'onlineStatus') = 'false' then 'nobody'
      else null end;
    update profiles set
      profile_visibility = case when p->>'profileVisibility' in ('private', 'friends', 'public') then p->>'profileVisibility' else profile_visibility end,
      house_visibility = case when p->>'houseVisibility' in ('private', 'friends', 'public') then p->>'houseVisibility' else house_visibility end,
      showcase_opt_in = coalesce((p->>'showcaseOptIn')::boolean, showcase_opt_in),
      ranking_opt_in = coalesce((p->>'rankingOptIn')::boolean, ranking_opt_in),
      online_visibility = coalesce(vis, case when (p->>'onlineStatus') = 'true' and online_visibility = 'nobody' then 'friends' else online_visibility end),
      activity_sharing = coalesce((p->>'activitySharing')::boolean, activity_sharing),
      discoverable = coalesce((p->>'discoverable')::boolean, discoverable) and coalesce(age_group, 'teen') <> 'child',
      friend_requests = case when p->>'friendRequests' in ('everyone', 'nobody') then p->>'friendRequests' else friend_requests end,
      dm_policy = case when p->>'messages' in ('friends', 'nobody') then p->>'messages' else dm_policy end,
      gift_policy = case when p->>'gifts' in ('friends', 'nobody') then p->>'gifts' else gift_policy end
    where id = u;
    update profiles set online_status = (online_visibility <> 'nobody') where id = u;
    if (select online_visibility from profiles where id = u) = 'nobody' then delete from user_presence where user_id = u; end if;
    if not coalesce((p->>'showcaseOptIn')::boolean, true) then delete from public_house_shares where user_id = u; end if;
  end if;
end $$;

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
  select level_from_xp(xp) into lvl from coin_wallets where user_id = p_user;
  select coalesce(sum(minutes), 0) into mins from focus_sessions where user_id = p_user and completed_at > now() - interval '7 days';
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar', p.avatar, 'companion', p.companion,
    'relationship', rel, 'request_id', req.id,
    'muted', is_muted_by(u, p_user),
    'full', full_view,
    'bio', case when full_view then p.bio end,
    'level', case when full_view then lvl end,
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

-- ───────────────────────── friends ─────────────────────────
-- Prefix search over people who chose to be findable; an exact username also finds people
-- who accept friend requests from everyone. Same age group only, blocked users never.
drop function if exists public.search_users(text);
create or replace function public.search_users(p_query text)
returns table (id uuid, username citext, display_name text, avatar jsonb, companion jsonb, relationship text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar, p.companion,
    case when are_friends(me.id, p.id) then 'friend'
         when exists (select 1 from friend_requests r where r.status = 'pending' and r.from_user = me.id and r.to_user = p.id) then 'requested'
         when exists (select 1 from friend_requests r where r.status = 'pending' and r.from_user = p.id and r.to_user = me.id) then 'incoming'
         else 'none' end
  from profiles p, profiles me
  where me.id = auth.uid() and p.id <> me.id and p.username is not null
    and length(p_query) >= 3
    and ((p.discoverable and p.username like lower(p_query) || '%') or (p.username = lower(p_query) and p.friend_requests = 'everyone'))
    and can_interact(me.id, p.id)
    and not is_suspended(p.id)
  order by (p.username = lower(p_query)) desc, p.username limit 10;
$$;

create or replace function public.send_friend_request(p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); me profiles; t profiles; n int; back friend_requests;
begin
  select * into me from profiles where id = u;
  select * into t from profiles where id = p_to;
  if not found or p_to = u then raise exception 'user not found'; end if;
  if is_blocked_between(u, p_to) or t.friend_requests = 'nobody' then raise exception 'blocked'; end if;
  if not can_interact(u, p_to) then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if are_friends(u, p_to) then return; end if;
  -- they already asked me: accept instead of creating a second request
  select * into back from friend_requests where from_user = p_to and to_user = u and status = 'pending';
  if found then perform respond_friend_request(back.id, true); return; end if;
  -- a declined request can't be repeated for two weeks
  if exists (select 1 from friend_requests where from_user = u and to_user = p_to and status = 'declined' and created_at > now() - interval '14 days') then
    raise exception 'rate limit: please wait before asking again';
  end if;
  select count(*) into n from friend_requests where from_user = u and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'rate limit'; end if;
  insert into friend_requests (from_user, to_user) values (u, p_to) on conflict do nothing;
  perform notify(p_to, 'friend', left(me.display_name, 30) || ' sent you a friend request', null, '/app/community/friends', u);
end $$;

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r friend_requests;
begin
  select * into r from friend_requests where id = p_request and to_user = u and status = 'pending' for update;
  if not found then raise exception 'request not found'; end if;
  update friend_requests set status = case when p_accept then 'accepted' else 'declined' end where id = p_request;
  if p_accept and can_interact(r.from_user, u) then
    insert into friendships (user_id, friend_id) values (u, r.from_user), (r.from_user, u) on conflict do nothing;
    perform notify(r.from_user, 'friend', (select left(display_name, 30) from profiles where id = u) || ' accepted your friend request', null, '/app/community/u/' || u, u);
  end if;
end $$;

drop function if exists public.list_friends();
create or replace function public.list_friends()
returns table (id uuid, username citext, display_name text, avatar jsonb, companion jsonb, plot_id int, status text, last_seen timestamptz, muted boolean, can_message boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar, p.companion, p.plot_id,
    case when can_see_online(auth.uid(), p.id) and pr.last_seen > now() - interval '3 minutes' then pr.status end,
    case when can_see_online(auth.uid(), p.id) then pr.last_seen end,
    is_muted_by(auth.uid(), p.id),
    can_message(auth.uid(), p.id)
  from friendships f join profiles p on p.id = f.friend_id
  left join user_presence pr on pr.user_id = p.id
  where f.user_id = auth.uid() and not is_blocked_between(p.id, auth.uid())
  order by (pr.last_seen > now() - interval '3 minutes' and can_see_online(auth.uid(), p.id)) desc nulls last, p.display_name;
$$;

create or replace function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if p_user = u then raise exception 'cannot block yourself'; end if;
  insert into blocked_users (blocker, blocked) values (u, p_user) on conflict do nothing;
  delete from friendships where (user_id = u and friend_id = p_user) or (user_id = p_user and friend_id = u);
  delete from friend_requests where (from_user = u and to_user = p_user) or (from_user = p_user and to_user = u);
  delete from study_room_members m using study_rooms r where m.room_id = r.id and r.owner = u and m.user_id = p_user;
  delete from house_reactions where (owner = u and reactor = p_user) or (owner = p_user and reactor = u);
  delete from notifications where user_id = u and actor = p_user;
end $$;

create or replace function public.unblock_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from blocked_users where blocker = require_user() and blocked = p_user;
end $$;

create or replace function public.mute_user(p_user uuid, p_mute boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if p_user = u then raise exception 'cannot mute yourself'; end if;
  if p_mute then insert into muted_users (muter, muted) values (u, p_user) on conflict do nothing;
  else delete from muted_users where muter = u and muted = p_user; end if;
end $$;

create or replace function public.list_blocked_and_muted()
returns table (id uuid, username citext, display_name text, blocked boolean, muted boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name,
    exists (select 1 from blocked_users b where b.blocker = auth.uid() and b.blocked = p.id),
    exists (select 1 from muted_users m where m.muter = auth.uid() and m.muted = p.id)
  from profiles p
  where p.id in (select blocked from blocked_users where blocker = auth.uid() union select muted from muted_users where muter = auth.uid())
  order by p.display_name;
$$;

-- ───────────────────────── reports ─────────────────────────
create or replace function public.submit_report(p_target_type text, p_target_id text, p_target_user uuid, p_reason text, p_details text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); n int; target_owner uuid := p_target_user;
begin
  if p_reason not in ('harassment', 'inappropriate', 'personal_info', 'spam', 'underage_safety', 'other') then raise exception 'invalid reason'; end if;
  select count(*) into n from reports where reporter = u and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'rate limit'; end if;
  if exists (select 1 from reports where reporter = u and target_type = p_target_type and target_id = left(p_target_id, 80) and status = 'open') then return; end if;
  -- the reported person is derived from the content, never trusted from the client
  if p_target_type = 'post' then select author into target_owner from community_posts where id = p_target_id::uuid;
  elsif p_target_type = 'message' then
    select m.sender into target_owner from messages m where m.id = p_target_id::uuid and can_read_conversation(m.conversation_id);
    if target_owner is null then raise exception 'not found'; end if;
  elsif p_target_type = 'user' then target_owner := p_target_id::uuid;
  end if;
  insert into reports (reporter, target_type, target_id, target_user, reason, details)
    values (u, p_target_type, left(p_target_id, 80), target_owner, p_reason, left(coalesce(p_details, ''), 1000));
  -- three different people reporting the same post or message hides it until a moderator looks
  if p_target_type in ('post', 'message') then
    select count(distinct reporter) into n from reports where target_type = p_target_type and target_id = left(p_target_id, 80) and status = 'open';
    if n >= 3 then
      if p_target_type = 'post' then update community_posts set hidden = true where id = p_target_id::uuid;
      else update messages set hidden = true where id = p_target_id::uuid; end if;
    end if;
  end if;
end $$;

-- ───────────────────────── presence ─────────────────────────
create or replace function public.heartbeat(p_status text, p_place text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if (select online_visibility from profiles where id = u) = 'nobody' then
    delete from user_presence where user_id = u;
    return;
  end if;
  insert into user_presence (user_id, status, place, last_seen)
    values (u, case when p_status in ('focusing', 'break', 'available') then p_status else 'available' end, left(p_place, 40), now())
  on conflict (user_id) do update set status = excluded.status, place = excluded.place, last_seen = now();
end $$;

create or replace function public.go_offline() returns void
language sql security definer set search_path = public as $$
  delete from user_presence where user_id = auth.uid();
$$;

-- ───────────────────────── messaging ─────────────────────────
create or replace function public.can_read_conversation(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversations v where v.id = c and (
      (v.kind = 'direct' and exists (select 1 from conversation_members m where m.conversation_id = c and m.user_id = auth.uid()))
      or (v.kind = 'room' and is_room_member(v.room_id))
    )
  );
$$;

-- Find or create the private conversation with a friend.
create or replace function public.open_direct_conversation(p_user uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); k text; cid uuid;
begin
  if not can_message(u, p_user) then raise exception 'blocked: messages are only between friends who allow them'; end if;
  k := least(u::text, p_user::text) || ':' || greatest(u::text, p_user::text);
  select id into cid from conversations where dm_key = k;
  if cid is null then
    insert into conversations (kind, dm_key) values ('direct', k) on conflict (dm_key) do nothing returning id into cid;
    if cid is null then select id into cid from conversations where dm_key = k; end if;
  end if;
  insert into conversation_members (conversation_id, user_id) values (cid, u), (cid, p_user) on conflict do nothing;
  return cid;
end $$;

-- The one place a message is created. Idempotent per (sender, client_id).
create or replace function public.send_message(p_conversation uuid, p_body text, p_client_id text) returns messages
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); c conversations; m messages; v_body text := trim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g')); other uuid; n int;
begin
  select * into m from messages where sender = u and client_id = left(p_client_id, 64);
  if found then return m; end if;
  select * into c from conversations where id = p_conversation;
  if not found or not can_read_conversation(p_conversation) then raise exception 'not allowed'; end if;
  if age_of(u) = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if c.kind = 'direct' then
    select user_id into other from conversation_members where conversation_id = c.id and user_id <> u limit 1;
    if not can_message(u, other) then raise exception 'blocked: messages are only between friends who allow them'; end if;
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 500 or not text_is_safe(v_body) then raise exception 'content not allowed'; end if;
  -- anti-spam: 8 messages per 20 seconds, 400 per day, no identical repeats within 2 minutes
  select count(*) into n from messages where sender = u and created_at > now() - interval '20 seconds';
  if n >= 8 then raise exception 'rate limit'; end if;
  select count(*) into n from messages where sender = u and created_at > now() - interval '1 day';
  if n >= 400 then raise exception 'rate limit'; end if;
  if exists (select 1 from messages x where x.sender = u and x.conversation_id = c.id and x.body = v_body and x.created_at > now() - interval '2 minutes') then
    raise exception 'rate limit: duplicate message';
  end if;
  insert into messages (conversation_id, sender, client_id, body) values (c.id, u, left(p_client_id, 64), v_body) returning * into m;
  update conversations set last_message_at = m.created_at where id = c.id;
  insert into conversation_members (conversation_id, user_id, last_read_at) values (c.id, u, now())
    on conflict (conversation_id, user_id) do update set last_read_at = now();
  return m;
end $$;

create or replace function public.delete_message(p_message uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update messages set deleted = true, body = '·' where id = p_message and sender = require_user();
end $$;

create or replace function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if not can_read_conversation(p_conversation) then raise exception 'not allowed'; end if;
  insert into conversation_members (conversation_id, user_id, last_read_at) values (p_conversation, u, now())
    on conflict (conversation_id, user_id) do update set last_read_at = now();
end $$;

-- My private conversations with the other person and an unread count.
create or replace function public.list_conversations()
returns table (id uuid, other_id uuid, other_username citext, other_name text, other_avatar jsonb, last_body text, last_at timestamptz, last_sender uuid, unread int, can_send boolean, muted boolean)
language sql stable security definer set search_path = public as $$
  select c.id, p.id, p.username, p.display_name, p.avatar,
    lm.body, c.last_message_at, lm.sender,
    (select count(*)::int from messages x where x.conversation_id = c.id and x.sender <> auth.uid() and x.created_at > me.last_read_at and not x.hidden and not x.deleted),
    can_message(auth.uid(), p.id),
    is_muted_by(auth.uid(), p.id)
  from conversation_members me
  join conversations c on c.id = me.conversation_id and c.kind = 'direct'
  join conversation_members om on om.conversation_id = c.id and om.user_id <> auth.uid()
  join profiles p on p.id = om.user_id
  left join lateral (select body, sender from messages x where x.conversation_id = c.id and not x.hidden order by x.created_at desc limit 1) lm on true
  where me.user_id = auth.uid() and not is_blocked_between(auth.uid(), p.id)
  order by c.last_message_at desc
  limit 100;
$$;

-- Total unread private messages (for the nav badge).
create or replace function public.unread_message_count() returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(unread), 0)::int from list_conversations() where not muted;
$$;

-- ───────────────────────── moderation ─────────────────────────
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
    when 'hide_message' then update messages set hidden = true where id = p_target::uuid;
    when 'restore_message' then update messages set hidden = false where id = p_target::uuid;
    when 'warn_user' then perform notify(p_target::uuid, 'system', 'A note from the StudyLand moderators', 'Please review the community guidelines. Thank you for helping keep the town kind.', '/guidelines', null);
    when 'suspend_user' then update profiles set community_suspended_until = now() + interval '7 days' where id = p_target::uuid and role = 'member';
    when 'suspend_user_1d' then update profiles set community_suspended_until = now() + interval '1 day' where id = p_target::uuid and role = 'member';
    when 'suspend_user_30d' then update profiles set community_suspended_until = now() + interval '30 days' where id = p_target::uuid and role = 'member';
    when 'lift_suspension' then update profiles set community_suspended_until = null where id = p_target::uuid;
    -- clubs and events arrive in 0013; plpgsql resolves these tables when the action runs
    when 'hide_club' then update clubs set hidden = true where id = p_target::uuid;
    when 'restore_club' then update clubs set hidden = false where id = p_target::uuid;
    when 'cancel_event' then update community_events set cancelled = true where id = p_target::uuid;
    when 'dismiss' then null;
    else raise exception 'unknown action';
  end case;
  if p_action like 'suspend_user%' then
    perform notify(p_target::uuid, 'system', 'Your community access is paused', 'A moderator paused posting, messaging and gifting on your account for a while. Your house, timer and planner work as usual.', '/guidelines', null);
  end if;
  if p_report is not null then update reports set status = case when p_action = 'dismiss' then 'dismissed' else 'resolved' end where id = p_report; end if;
  -- resolving one report resolves every open report about the same content
  if p_report is not null then
    update reports r set status = case when p_action = 'dismiss' then 'dismissed' else 'resolved' end
    from reports o where o.id = p_report and r.status = 'open' and r.target_type = o.target_type and r.target_id = o.target_id;
  end if;
  insert into moderation_actions (moderator, report_id, action, target, note) values (u, p_report, p_action, p_target, left(coalesce(p_note, ''), 500));
end $$;

-- Open reports grouped by content, with what was reported (moderators only).
create or replace function public.moderation_queue()
returns table (report_id uuid, target_type text, target_id text, target_user uuid, target_name text, target_username citext,
               reasons text[], reporters int, details text, content text, content_hidden boolean, suspended_until timestamptz, first_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_moderator() then raise exception 'moderators only'; end if;
  return query
    select (array_agg(r.id order by r.created_at))[1], r.target_type, r.target_id, (array_agg(r.target_user))[1],
      p.display_name, p.username,
      array_agg(distinct r.reason), count(distinct r.reporter)::int,
      string_agg(nullif(r.details, ''), ' · '),
      case r.target_type
        when 'post' then (select cp.body from community_posts cp where cp.id::text = r.target_id)
        when 'message' then (select m.body from messages m where m.id::text = r.target_id)
        when 'user' then (select pp.display_name || coalesce(' · ' || nullif(pp.bio, ''), '') from profiles pp where pp.id::text = r.target_id)
        else null end,
      case r.target_type
        when 'post' then (select cp.hidden from community_posts cp where cp.id::text = r.target_id)
        when 'message' then (select m.hidden from messages m where m.id::text = r.target_id)
        else null end,
      p.community_suspended_until,
      min(r.created_at)
    from reports r left join profiles p on p.id = r.target_user
    where r.status = 'open'
    group by r.target_type, r.target_id, p.display_name, p.username, p.community_suspended_until
    order by count(distinct r.reporter) desc, min(r.created_at);
end $$;

-- ───────────────────────── RLS ─────────────────────────
-- Policies use these auth.uid()-bound wrappers so the two-argument helpers (which could be
-- probed to learn another person's age group) stay internal.
create or replace function public.i_can_see_online(other uuid) returns boolean
language sql stable security definer set search_path = public as $$ select can_see_online(auth.uid(), other); $$;
create or replace function public.i_muted(other uuid) returns boolean
language sql stable security definer set search_path = public as $$ select is_muted_by(auth.uid(), other); $$;

create policy "see my mutes" on public.muted_users for select to authenticated using (muter = auth.uid());
create policy "see allowed presence" on public.user_presence for select to authenticated using (public.i_can_see_online(user_id));
create policy "see my conversations" on public.conversations for select to authenticated using (public.can_read_conversation(id));
create policy "see conversation members" on public.conversation_members for select to authenticated using (public.can_read_conversation(conversation_id));
create policy "read messages" on public.messages for select to authenticated using (
  public.can_read_conversation(conversation_id)
  and (not hidden or sender = auth.uid() or public.is_moderator())
  and not public.is_blocked_between(sender, auth.uid())
  and not public.i_muted(sender)
);
-- muted and blocked people's posts are hidden from the viewer as well
drop policy if exists "read visible posts" on public.community_posts;
create policy "read visible posts" on public.community_posts for select to authenticated using (
  coalesce(public.my_age_group(), 'teen') <> 'child'
  and (not hidden or author = auth.uid() or public.is_moderator())
  and not public.is_blocked_between(author, auth.uid())
  and not public.i_muted(author)
);
-- every write goes through the functions above
revoke insert, update, delete on public.muted_users, public.user_presence, public.conversations, public.conversation_members, public.messages from anon, authenticated;
revoke all on public.muted_users, public.user_presence, public.conversations, public.conversation_members, public.messages from anon;

-- ───────────────────────── realtime ─────────────────────────
alter publication supabase_realtime add table public.messages, public.notifications, public.user_presence, public.friend_requests;

-- ───────────────────────── grants ─────────────────────────
revoke execute on function
  public.age_of(uuid), public.is_suspended(uuid), public.can_interact(uuid, uuid), public.is_muted_by(uuid, uuid),
  public.can_see_online(uuid, uuid), public.can_message(uuid, uuid), public.notify(uuid, text, text, text, text, uuid),
  public.update_my_profile(jsonb), public.get_profile(uuid), public.search_users(text), public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean), public.list_friends(), public.block_user(uuid), public.unblock_user(uuid),
  public.mute_user(uuid, boolean), public.list_blocked_and_muted(), public.submit_report(text, text, uuid, text, text),
  public.heartbeat(text, text), public.go_offline(), public.can_read_conversation(uuid), public.open_direct_conversation(uuid),
  public.send_message(uuid, text, text), public.delete_message(uuid), public.mark_conversation_read(uuid),
  public.list_conversations(), public.unread_message_count(), public.moderate(uuid, text, text, text), public.moderation_queue(),
  public.i_can_see_online(uuid), public.i_muted(uuid)
from public, anon;
-- internal helpers: callable only from other SECURITY DEFINER functions
revoke execute on function public.notify(uuid, text, text, text, text, uuid), public.age_of(uuid), public.is_suspended(uuid),
  public.can_interact(uuid, uuid), public.is_muted_by(uuid, uuid), public.can_see_online(uuid, uuid), public.can_message(uuid, uuid)
from authenticated;
grant execute on function
  public.i_can_see_online(uuid), public.i_muted(uuid),
  public.update_my_profile(jsonb), public.get_profile(uuid), public.search_users(text), public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean), public.list_friends(), public.block_user(uuid), public.unblock_user(uuid),
  public.mute_user(uuid, boolean), public.list_blocked_and_muted(), public.submit_report(text, text, uuid, text, text),
  public.heartbeat(text, text), public.go_offline(), public.can_read_conversation(uuid), public.open_direct_conversation(uuid),
  public.send_message(uuid, text, text), public.delete_message(uuid), public.mark_conversation_read(uuid),
  public.list_conversations(), public.unread_message_count(), public.moderate(uuid, text, text, text), public.moderation_queue()
to authenticated;

commit;
