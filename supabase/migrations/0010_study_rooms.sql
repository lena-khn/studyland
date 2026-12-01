-- StudyLand 0010: multiplayer study rooms.
--
-- * Lobby: public spaces, my rooms, and rooms I was invited to, with how many people are
--   in each right now (counted per age group, so teens and adults never see each other).
-- * Private rooms belong to one age group (the host's). Invites (friend invites and share
--   links) only work inside that group. Public spaces have no chat and their Realtime topic
--   carries the age group: `room:<id>:teen` / `room:<id>:adult`.
-- * Synced timer: a session stores focus/break lengths, number of cycles and its start time;
--   every client derives the phase from the server clock.
-- * Backend-verified points: each participant's client calls room_heartbeat() about every
--   30 seconds. Only continuous presence during focus phases is credited (gaps over 75 s are
--   not). Points are granted by claim_room_reward() from those server-side minutes, once per
--   session, within the existing daily "together" cap. Leaving early never costs anything:
--   minutes already earned still count.
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── schema ─────────────────────────
alter table public.study_rooms add column if not exists age_group text check (age_group is null or age_group in ('teen', 'adult'));
alter table public.study_rooms add column if not exists focus_min int not null default 25 check (focus_min between 5 and 90);
alter table public.study_rooms add column if not exists break_min int not null default 5 check (break_min between 1 and 30);
alter table public.study_rooms add column if not exists chat_enabled boolean not null default true;
alter table public.study_rooms add column if not exists max_members int not null default 8 check (max_members between 2 and 12);
update public.study_rooms r set age_group = case when coalesce(p.age_group, 'teen') = 'adult' then 'adult' else 'teen' end
  from public.profiles p where p.id = r.owner and r.age_group is null and not r.is_public;
update public.study_rooms set chat_enabled = false where is_public;

alter table public.study_room_sessions drop constraint if exists study_room_sessions_duration_min_check;
alter table public.study_room_sessions add constraint study_room_sessions_duration_min_check check (duration_min between 5 and 240);
alter table public.study_room_sessions add column if not exists focus_min int;
alter table public.study_room_sessions add column if not exists break_min int not null default 0;
alter table public.study_room_sessions add column if not exists cycles int not null default 1 check (cycles between 1 and 4);
alter table public.study_room_sessions add column if not exists ended_at timestamptz;
update public.study_room_sessions set focus_min = duration_min where focus_min is null;

-- who is in a room right now (heartbeat, not a log)
create table if not exists public.room_presence (
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  age_group text not null,
  status text not null default 'available' check (status in ('focusing', 'break', 'available')),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- server-measured participation in a synced session
create table if not exists public.room_attendance (
  session_id uuid not null references public.study_room_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  focus_seconds int not null default 0 check (focus_seconds >= 0),
  rewarded_points int,
  primary key (session_id, user_id)
);

create table if not exists public.room_member_invites (
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.room_presence enable row level security;
alter table public.room_attendance enable row level security;
alter table public.room_member_invites enable row level security;
revoke all on public.room_presence, public.room_attendance, public.room_member_invites from anon;
revoke insert, update, delete on public.room_presence, public.room_attendance, public.room_member_invites from authenticated;

create policy "see my attendance" on public.room_attendance for select to authenticated using (user_id = auth.uid());
create policy "see my room invites" on public.room_member_invites for select to authenticated using (user_id = auth.uid() or invited_by = auth.uid());

-- ───────────────────────── helpers ─────────────────────────
-- Phase of a session at time t: 'focus', 'break' or 'done'.
create or replace function public.room_phase(s study_room_sessions, t timestamptz) returns text
language plpgsql immutable as $$
declare el numeric := extract(epoch from (t - s.started_at)) / 60.0; cyc numeric := coalesce(s.focus_min, s.duration_min) + s.break_min; pos numeric;
begin
  if s.ended_at is not null and t >= s.ended_at then return 'done'; end if;
  if el < 0 or el >= s.duration_min then return 'done'; end if;
  pos := el - floor(el / cyc) * cyc;
  return case when pos < coalesce(s.focus_min, s.duration_min) then 'focus' else 'break' end;
end $$;

create or replace function public.live_room_session(p_room uuid) returns study_room_sessions
language sql stable security definer set search_path = public as $$
  select * from study_room_sessions
  where room_id = p_room and ended_at is null and started_at + make_interval(mins => duration_min) > now()
  order by started_at desc limit 1;
$$;

create or replace function public.can_join_room(p_room uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from study_rooms r
    where r.id = p_room and age_of(u) <> 'child' and not is_suspended(u)
      and (r.is_public or (r.age_group = age_of(u) and not is_blocked_between(r.owner, u)))
  );
$$;

-- ───────────────────────── rooms ─────────────────────────
drop function if exists public.create_study_room(text, text);
create or replace function public.create_study_room(p_name text, p_environment text, p_focus int default 25, p_break int default 5)
returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); rid uuid; n int; ag text := age_of(u);
begin
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not text_is_safe(coalesce(p_name, '')) or char_length(trim(coalesce(p_name, ''))) < 1 then raise exception 'content not allowed'; end if;
  select count(*) into n from study_rooms where owner = u;
  if n >= 10 then raise exception 'rate limit: you can own up to 10 rooms'; end if;
  insert into study_rooms (owner, name, environment, age_group, focus_min, break_min)
    values (u, left(trim(p_name), 40), left(coalesce(p_environment, 'cafe'), 20), ag,
            greatest(5, least(coalesce(p_focus, 25), 90)), greatest(1, least(coalesce(p_break, 5), 30)))
    returning id into rid;
  insert into study_room_members (room_id, user_id, role) values (rid, u, 'owner');
  return rid;
end $$;

create or replace function public.join_room_with_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); inv invitation_links; r study_rooms; n int;
begin
  select * into inv from invitation_links where token_hash = encode(digest(p_token, 'sha256'), 'hex') for update;
  if not found or inv.revoked then raise exception 'invalid invitation'; end if;
  if inv.expires_at < now() then raise exception 'invitation expired'; end if;
  if exists (select 1 from study_room_members where room_id = inv.room_id and user_id = u) then return inv.room_id; end if;
  if inv.uses >= inv.max_uses then raise exception 'invalid invitation: no uses left'; end if;
  select * into r from study_rooms where id = inv.room_id;
  if age_of(u) = 'child' or age_of(u) <> r.age_group then raise exception 'age restriction: this room is for a different age group'; end if;
  if not can_join_room(r.id, u) then raise exception 'invalid invitation'; end if;
  select count(*) into n from study_room_members where room_id = r.id;
  if n >= r.max_members then raise exception 'room is full'; end if;
  insert into study_room_members (room_id, user_id) values (r.id, u);
  update invitation_links set uses = uses + 1 where id = inv.id;
  delete from room_member_invites where room_id = r.id and user_id = u;
  return r.id;
end $$;

create or replace function public.join_public_space(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if age_of(u) = 'child' then raise exception 'age restriction'; end if;
  if not exists (select 1 from study_rooms where id = p_room and is_public) then raise exception 'not a public space'; end if;
  insert into study_room_members (room_id, user_id) values (p_room, u) on conflict do nothing;
end $$;

-- Any member of a private room may invite a friend from the same age group.
create or replace function public.invite_friend_to_room(p_room uuid, p_friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r study_rooms; n int;
begin
  select * into r from study_rooms where id = p_room;
  if not found or r.is_public or not is_room_member(p_room) then raise exception 'not allowed'; end if;
  if not are_friends(u, p_friend) or not can_join_room(p_room, p_friend) then raise exception 'blocked: you can only invite friends'; end if;
  if exists (select 1 from study_room_members where room_id = p_room and user_id = p_friend) then return; end if;
  select count(*) into n from room_member_invites where invited_by = u and created_at > now() - interval '1 hour';
  if n >= 20 then raise exception 'rate limit'; end if;
  insert into room_member_invites (room_id, user_id, invited_by) values (p_room, p_friend, u)
    on conflict (room_id, user_id) do update set invited_by = excluded.invited_by, created_at = now();
  perform notify(p_friend, 'room', (select left(display_name, 30) from profiles where id = u) || ' invited you to study in ' || r.name, null, '/app/community/rooms', u);
end $$;

create or replace function public.respond_room_invite(p_room uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r study_rooms; n int;
begin
  if not exists (select 1 from room_member_invites where room_id = p_room and user_id = u) then raise exception 'invitation not found'; end if;
  delete from room_member_invites where room_id = p_room and user_id = u;
  if not p_accept then return null; end if;
  select * into r from study_rooms where id = p_room;
  if not can_join_room(p_room, u) then raise exception 'invalid invitation'; end if;
  select count(*) into n from study_room_members where room_id = p_room;
  if n >= r.max_members then raise exception 'room is full'; end if;
  insert into study_room_members (room_id, user_id) values (p_room, u) on conflict do nothing;
  return p_room;
end $$;

-- Leave at any time without losing minutes already earned. A host who leaves hands the
-- room to the longest-standing member; an empty private room is removed.
create or replace function public.leave_room(p_room uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r study_rooms; s study_room_sessions; heir uuid; res jsonb := null;
begin
  select * into r from study_rooms where id = p_room;
  if not found then return null; end if;
  s := live_room_session(p_room);
  if s.id is not null and exists (select 1 from room_attendance where session_id = s.id and user_id = u) then
    res := claim_room_reward(s.id);
  end if;
  delete from room_presence where room_id = p_room and user_id = u;
  delete from study_room_members where room_id = p_room and user_id = u;
  if not r.is_public and r.owner = u then
    select user_id into heir from study_room_members where room_id = p_room order by joined_at limit 1;
    if heir is null then delete from study_rooms where id = p_room;
    else
      update study_rooms set owner = heir where id = p_room;
      update study_room_members set role = 'owner' where room_id = p_room and user_id = heir;
    end if;
  end if;
  return res;
end $$;

create or replace function public.update_room(p_room uuid, p_name text, p_environment text, p_focus int, p_break int, p_chat boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if not exists (select 1 from study_rooms where id = p_room and owner = u and not is_public) then raise exception 'only the host can change the room'; end if;
  if p_name is not null and (not text_is_safe(p_name) or char_length(trim(p_name)) < 1) then raise exception 'content not allowed'; end if;
  update study_rooms set
    name = coalesce(left(trim(p_name), 40), name),
    environment = coalesce(left(p_environment, 20), environment),
    focus_min = coalesce(greatest(5, least(p_focus, 90)), focus_min),
    break_min = coalesce(greatest(1, least(p_break, 30)), break_min),
    chat_enabled = coalesce(p_chat, chat_enabled)
  where id = p_room;
end $$;

-- ───────────────────────── synced timer ─────────────────────────
create or replace function public.start_room_timer(p_room uuid, p_focus int, p_break int, p_cycles int) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; f int := greatest(5, least(coalesce(p_focus, 25), 90)); b int := greatest(0, least(coalesce(p_break, 5), 30)); c int := greatest(1, least(coalesce(p_cycles, 1), 4));
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  s := live_room_session(p_room);
  if s.id is not null then return s; end if; -- one live session at a time
  insert into study_room_sessions (room_id, started_by, duration_min, focus_min, break_min, cycles)
    values (p_room, u, c * f + (c - 1) * b, f, b, c) returning * into s;
  return s;
end $$;

-- kept for older clients: a single focus block
create or replace function public.start_room_session(p_room uuid, p_minutes int) returns study_room_sessions
language sql security definer set search_path = public as $$
  select start_room_timer(p_room, p_minutes, 0, 1);
$$;

create or replace function public.end_room_session(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions;
begin
  s := live_room_session(p_room);
  if s.id is null then return; end if;
  if s.started_by <> u and not exists (select 1 from study_rooms where id = p_room and owner = u) and not is_moderator() then
    raise exception 'only the host can end the session';
  end if;
  update study_room_sessions set ended_at = now() where id = s.id;
end $$;

-- Called by every participant's client about every 30 s while the room is open.
create or replace function public.room_heartbeat(p_room uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; a room_attendance; gap numeric; credit int := 0;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  insert into room_presence (room_id, user_id, age_group, status, last_seen)
    values (p_room, u, age_of(u), case when p_status in ('focusing', 'break', 'available') then p_status else 'available' end, now())
  on conflict (room_id, user_id) do update set status = excluded.status, last_seen = now(), age_group = excluded.age_group;
  s := live_room_session(p_room);
  if s.id is null then return jsonb_build_object('session', null); end if;
  select * into a from room_attendance where session_id = s.id and user_id = u for update;
  if not found then
    insert into room_attendance (session_id, user_id) values (s.id, u) returning * into a;
  else
    gap := extract(epoch from (now() - a.last_seen));
    -- only continuous presence counts, and only while the shared timer is in a focus phase
    if gap <= 75 and room_phase(s, now()) = 'focus' and room_phase(s, a.last_seen) = 'focus' then credit := floor(gap); end if;
    update room_attendance set last_seen = now(), focus_seconds = least(focus_seconds + credit, s.duration_min * 60)
      where session_id = s.id and user_id = u returning * into a;
  end if;
  return jsonb_build_object('session', s.id, 'focus_seconds', a.focus_seconds, 'phase', room_phase(s, now()));
end $$;

-- Grant the together bonus from server-measured minutes. Idempotent per session.
create or replace function public.claim_room_reward(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; a room_attendance; mins numeric; others int; pts int := 0; xp int := 0; w jsonb;
begin
  select * into s from study_room_sessions where id = p_session;
  if not found then raise exception 'unknown session'; end if;
  select * into a from room_attendance where session_id = p_session and user_id = u for update;
  if not found then return jsonb_build_object('minutes', 0, 'points', 0); end if;
  if a.rewarded_points is not null then return jsonb_build_object('minutes', round(a.focus_seconds / 60.0), 'points', a.rewarded_points, 'already', true); end if;
  mins := a.focus_seconds / 60.0;
  -- someone else really studied in the same session (anti-farming: no solo "together" points)
  select count(*) into others from room_attendance o where o.session_id = p_session and o.user_id <> u and o.focus_seconds >= 300;
  if mins >= 10 and others >= 1 then
    pts := cfg('together_points');
    xp := cfg('together_xp') + floor(least(mins, 60) / 10)::int;
    w := grant_reward(u, 'together', 'room:' || p_session, pts, xp, 'Studied together', cfg('cap_together'));
    select points into pts from coin_transactions where user_id = u and idempotency_key = 'room:' || p_session;
  end if;
  update room_attendance set rewarded_points = coalesce(pts, 0) where session_id = p_session and user_id = u;
  return jsonb_build_object('minutes', round(mins), 'points', coalesce(pts, 0), 'xp', xp, 'wallet', coalesce(w, wallet_json(u)));
end $$;

-- Everyone's minutes in a session, for the end-of-session celebration.
create or replace function public.room_session_summary(p_session uuid)
returns table (user_id uuid, display_name text, avatar jsonb, companion jsonb, minutes int, is_me boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare s study_room_sessions;
begin
  select * into s from study_room_sessions where id = p_session;
  if not found or not is_room_member(s.room_id) then raise exception 'not a member'; end if;
  return query
    select a.user_id, p.display_name, p.avatar, p.companion, round(a.focus_seconds / 60.0)::int, a.user_id = auth.uid()
    from room_attendance a join profiles p on p.id = a.user_id
    where a.session_id = p_session and not is_blocked_between(a.user_id, auth.uid())
      and age_of(a.user_id) = age_of(auth.uid())
    order by a.focus_seconds desc;
end $$;

-- People in a room right now, filtered to my age group and without blocked people.
create or replace function public.room_people(p_room uuid)
returns table (user_id uuid, display_name text, username citext, avatar jsonb, companion jsonb, status text, role text, here boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare pub boolean;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  select is_public into pub from study_rooms where id = p_room;
  return query
    select p.id, p.display_name, p.username, p.avatar, p.companion,
      coalesce(case when rp.last_seen > now() - interval '90 seconds' then rp.status end, 'away'),
      m.role, coalesce(rp.last_seen > now() - interval '90 seconds', false)
    from study_room_members m join profiles p on p.id = m.user_id
    left join room_presence rp on rp.room_id = m.room_id and rp.user_id = m.user_id
    where m.room_id = p_room
      and not is_blocked_between(p.id, auth.uid())
      and age_of(p.id) = age_of(auth.uid())
      -- in public spaces only people who are here right now are listed
      and (not pub or rp.last_seen > now() - interval '90 seconds' or p.id = auth.uid())
    order by (p.id = auth.uid()) desc, m.role desc, p.display_name;
end $$;

-- ───────────────────────── lobby ─────────────────────────
create or replace function public.room_lobby()
returns table (id uuid, name text, environment text, is_public boolean, owner_name text, mine boolean, invited_by text,
               member_count int, here_now int, friends_here int, focus_min int, break_min int, chat_enabled boolean,
               session_id uuid, session_started_at timestamptz, session_focus int, session_break int, session_cycles int, session_duration int)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id, age_of(auth.uid()) as ag),
  visible as (
    select r.*, null::text as inviter from study_rooms r, me
    where me.ag <> 'child' and (r.is_public or exists (select 1 from study_room_members m where m.room_id = r.id and m.user_id = me.id))
    union all
    select r.*, ip.display_name from study_rooms r join room_member_invites i on i.room_id = r.id
    join profiles ip on ip.id = i.invited_by, me
    where i.user_id = me.id and not r.is_public and r.age_group = me.ag and not is_blocked_between(i.invited_by, me.id)
      and not exists (select 1 from study_room_members m where m.room_id = r.id and m.user_id = me.id)
  )
  select v.id, v.name, v.environment, v.is_public,
    (select display_name from profiles where id = v.owner),
    exists (select 1 from study_room_members m, me where m.room_id = v.id and m.user_id = me.id),
    v.inviter,
    (select count(*)::int from study_room_members m where m.room_id = v.id),
    (select count(*)::int from room_presence rp, me where rp.room_id = v.id and rp.age_group = me.ag and rp.last_seen > now() - interval '90 seconds' and not is_blocked_between(rp.user_id, me.id)),
    (select count(*)::int from room_presence rp join friendships f on f.friend_id = rp.user_id, me where f.user_id = me.id and rp.room_id = v.id and rp.last_seen > now() - interval '90 seconds'),
    v.focus_min, v.break_min, v.chat_enabled,
    s.id, s.started_at, s.focus_min, s.break_min, s.cycles, s.duration_min
  from visible v
  left join lateral (select * from live_room_session(v.id) x where x.id is not null) s on true
  order by v.inviter is not null desc, v.is_public, v.name;
$$;

-- Chat for a private room (public spaces have none).
create or replace function public.open_room_chat(p_room uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  if not exists (select 1 from study_rooms where id = p_room and not is_public and chat_enabled) then raise exception 'chat is off in this room'; end if;
  select id into cid from conversations where room_id = p_room;
  if cid is null then
    insert into conversations (kind, room_id) values ('room', p_room) on conflict (room_id) do nothing returning id into cid;
    if cid is null then select id into cid from conversations where room_id = p_room; end if;
  end if;
  return cid;
end $$;

-- room chat also stops when the host turns chat off
create or replace function public.can_read_conversation(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversations v where v.id = c and (
      (v.kind = 'direct' and exists (select 1 from conversation_members m where m.conversation_id = c and m.user_id = auth.uid()))
      or (v.kind = 'room' and is_room_member(v.room_id) and exists (select 1 from study_rooms r where r.id = v.room_id and r.chat_enabled and not r.is_public))
    )
  );
$$;

-- legacy reward path: now requires server-measured attendance as well
create or replace function public.complete_together_session(p_room_session uuid) returns jsonb
language sql security definer set search_path = public as $$
  select claim_room_reward(p_room_session);
$$;

-- ───────────────────────── realtime ─────────────────────────
-- Private rooms: `room:<uuid>`; public spaces: `room:<uuid>:<my age group>`.
create or replace function public.can_use_room_topic(p_topic text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when r.is_public then split_part(p_topic, ':', 3) = age_of(auth.uid()) and is_room_member(r.id)
      else split_part(p_topic, ':', 3) = '' and is_room_member(r.id) and r.age_group = age_of(auth.uid())
    end
    from study_rooms r
    where p_topic ~ '^room:[0-9a-f-]{36}(:(teen|adult))?$' and r.id = split_part(p_topic, ':', 2)::uuid
  ), false);
$$;

drop policy if exists "room channel access" on realtime.messages;
drop policy if exists "room channel send" on realtime.messages;
create policy "room channel access" on realtime.messages for select to authenticated using (
  (select realtime.topic()) like 'room:%' and public.can_use_room_topic((select realtime.topic()))
);
create policy "room channel send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) like 'room:%' and public.can_use_room_topic((select realtime.topic()))
);

-- ───────────────────────── grants ─────────────────────────
revoke execute on function
  public.room_phase(study_room_sessions, timestamptz), public.live_room_session(uuid), public.can_join_room(uuid, uuid),
  public.create_study_room(text, text, int, int), public.join_room_with_invite(text), public.join_public_space(uuid),
  public.invite_friend_to_room(uuid, uuid), public.respond_room_invite(uuid, boolean), public.leave_room(uuid),
  public.update_room(uuid, text, text, int, int, boolean), public.start_room_timer(uuid, int, int, int), public.start_room_session(uuid, int),
  public.end_room_session(uuid), public.room_heartbeat(uuid, text), public.claim_room_reward(uuid), public.room_session_summary(uuid),
  public.room_people(uuid), public.room_lobby(), public.open_room_chat(uuid), public.can_read_conversation(uuid),
  public.complete_together_session(uuid), public.can_use_room_topic(text)
from public, anon;
revoke execute on function public.live_room_session(uuid), public.can_join_room(uuid, uuid) from authenticated;
grant execute on function
  public.create_study_room(text, text, int, int), public.join_room_with_invite(text), public.join_public_space(uuid),
  public.invite_friend_to_room(uuid, uuid), public.respond_room_invite(uuid, boolean), public.leave_room(uuid),
  public.update_room(uuid, text, text, int, int, boolean), public.start_room_timer(uuid, int, int, int), public.start_room_session(uuid, int),
  public.end_room_session(uuid), public.room_heartbeat(uuid, text), public.claim_room_reward(uuid), public.room_session_summary(uuid),
  public.room_people(uuid), public.room_lobby(), public.open_room_chat(uuid), public.can_read_conversation(uuid),
  public.complete_together_session(uuid), public.can_use_room_topic(text), public.room_phase(study_room_sessions, timestamptz)
to authenticated;

commit;
