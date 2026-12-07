-- StudyLand 0018: immersive study rooms — seats, pause/resume, room settings.
--
-- * Seats: `room_seats` reserves one chair per person. The primary key makes a double booking
--   impossible; claim_seat() releases seats whose owner has gone (no heartbeat for 90 s, or no
--   longer a member) before trying. Public spaces keep separate seating per age group, matching
--   their separate Realtime topics.
-- * Pause/resume: a session can be paused by the host. Paused time (`paused_sec`, plus the open
--   `paused_at`) is left out of the elapsed time, so every client still derives the same phase
--   from the server timestamps. A pause longer than 2 hours ends the session.
-- * Only the host (room owner, or a moderator) starts, pauses, resumes or ends the shared timer
--   in a private room. Public spaces have no host, so any member may start one there.
-- * Room settings: subject, access ('invite' | 'friends' | 'public'), capacity and default
--   ambience. 'friends' rooms are open to the host's friends; 'public' rooms are listed for the
--   host's age group and keep chat filtering, reporting and blocking.
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── schema ─────────────────────────
alter table public.study_rooms add column if not exists subject text not null default '' check (char_length(subject) <= 40);
alter table public.study_rooms add column if not exists access text not null default 'invite' check (access in ('invite', 'friends', 'public'));
alter table public.study_rooms add column if not exists ambience text not null default 'cafe' check (char_length(ambience) <= 20);

alter table public.study_room_sessions add column if not exists paused_at timestamptz;
alter table public.study_room_sessions add column if not exists paused_sec int not null default 0 check (paused_sec >= 0);

create table if not exists public.room_seats (
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  age_group text not null check (age_group in ('teen', 'adult')),
  seat int not null check (seat between 0 and 23),
  user_id uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (room_id, age_group, seat),
  unique (room_id, user_id)
);
alter table public.room_seats enable row level security;
revoke all on public.room_seats from anon;
revoke insert, update, delete on public.room_seats from authenticated;

-- Leaving or being removed frees the chair at once.
create or replace function public.release_seat_on_leave() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from room_seats where room_id = old.room_id and user_id = old.user_id;
  return old;
end $$;
drop trigger if exists study_room_members_release_seat on public.study_room_members;
create trigger study_room_members_release_seat after delete on public.study_room_members
  for each row execute function public.release_seat_on_leave();

-- ───────────────────────── helpers ─────────────────────────
-- Chairs per environment; kept in step with the client scenes (src/features/rooms).
create or replace function public.room_seat_count(p_env text) returns int
language sql immutable as $$
  select case when p_env in ('cafe', 'rainy-cafe') then 12 when p_env = 'library' then 9 when p_env = 'home' then 10 else 8 end;
$$;

-- Session minutes elapsed at t, leaving out paused time.
create or replace function public.room_elapsed_min(s study_room_sessions, t timestamptz) returns numeric
language sql immutable as $$
  select (extract(epoch from (least(t, coalesce(s.paused_at, t)) - s.started_at)) - s.paused_sec) / 60.0;
$$;

create or replace function public.room_phase(s study_room_sessions, t timestamptz) returns text
language plpgsql immutable as $$
declare el numeric := room_elapsed_min(s, t); cyc numeric := coalesce(s.focus_min, s.duration_min) + s.break_min; pos numeric;
begin
  if s.ended_at is not null and t >= s.ended_at then return 'done'; end if;
  if el < 0 or el >= s.duration_min then return 'done'; end if;
  if s.paused_at is not null and t >= s.paused_at then return 'paused'; end if;
  pos := el - floor(el / cyc) * cyc;
  return case when pos < coalesce(s.focus_min, s.duration_min) then 'focus' else 'break' end;
end $$;

create or replace function public.live_room_session(p_room uuid) returns study_room_sessions
language sql stable security definer set search_path = public as $$
  select * from study_room_sessions s
  where s.room_id = p_room and s.ended_at is null
    and (case when s.paused_at is not null then s.paused_at > now() - interval '2 hours'
              else s.started_at + make_interval(mins => s.duration_min, secs => s.paused_sec) > now() end)
  order by s.started_at desc limit 1;
$$;

create or replace function public.is_room_host(p_room uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from study_rooms where id = p_room and owner = u and not is_public)
    or (u = auth.uid() and is_moderator());
$$;

-- May this user control the shared timer?
create or replace function public.can_run_room_timer(p_room uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_room_host(p_room, u) or exists (select 1 from study_rooms where id = p_room and is_public);
$$;

-- Which seating a user shares: public spaces are split by age group.
create or replace function public.seat_group(p_room uuid, u uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when r.is_public then age_of(u) else coalesce(r.age_group, age_of(u)) end from study_rooms r where r.id = p_room;
$$;

-- Friends-only and public rooms can be entered without an invite (same age group, not blocked).
create or replace function public.can_enter_open_room(p_room uuid, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from study_rooms r
    where r.id = p_room and not r.is_public and r.access in ('friends', 'public')
      and can_join_room(r.id, u)
      and (r.access = 'public' or are_friends(r.owner, u))
  );
$$;

-- ───────────────────────── rooms ─────────────────────────
drop function if exists public.create_study_room(text, text, int, int);
create or replace function public.create_study_room(p_name text, p_environment text, p_focus int default 25, p_break int default 5,
  p_subject text default '', p_access text default 'invite', p_capacity int default 8, p_ambience text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); rid uuid; n int; ag text := age_of(u); subj text := left(trim(coalesce(p_subject, '')), 40);
begin
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not text_is_safe(coalesce(p_name, '')) or char_length(trim(coalesce(p_name, ''))) < 1 then raise exception 'content not allowed'; end if;
  if not text_is_safe(subj) then raise exception 'content not allowed'; end if;
  if coalesce(p_access, 'invite') not in ('invite', 'friends', 'public') then raise exception 'unknown access mode'; end if;
  select count(*) into n from study_rooms where owner = u;
  if n >= 10 then raise exception 'rate limit: you can own up to 10 rooms'; end if;
  insert into study_rooms (owner, name, environment, age_group, focus_min, break_min, subject, access, max_members, ambience)
    values (u, left(trim(p_name), 40), left(coalesce(p_environment, 'cafe'), 20), ag,
            greatest(5, least(coalesce(p_focus, 25), 90)), greatest(1, least(coalesce(p_break, 5), 30)),
            subj, coalesce(p_access, 'invite'),
            greatest(2, least(coalesce(p_capacity, 8), least(12, room_seat_count(coalesce(p_environment, 'cafe'))))),
            left(coalesce(p_ambience, p_environment, 'cafe'), 20))
    returning id into rid;
  insert into study_room_members (room_id, user_id, role) values (rid, u, 'owner');
  return rid;
end $$;

drop function if exists public.update_room(uuid, text, text, int, int, boolean);
create or replace function public.update_room(p_room uuid, p_name text, p_environment text, p_focus int, p_break int, p_chat boolean,
  p_subject text default null, p_access text default null, p_capacity int default null, p_ambience text default null)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); env text;
begin
  if not exists (select 1 from study_rooms where id = p_room and owner = u and not is_public) then raise exception 'only the host can change the room'; end if;
  if p_name is not null and (not text_is_safe(p_name) or char_length(trim(p_name)) < 1) then raise exception 'content not allowed'; end if;
  if p_subject is not null and not text_is_safe(p_subject) then raise exception 'content not allowed'; end if;
  if p_access is not null and p_access not in ('invite', 'friends', 'public') then raise exception 'unknown access mode'; end if;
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
  update study_rooms set max_members = greatest(2, least(coalesce(p_capacity, max_members), least(12, room_seat_count(env))))
    where id = p_room;
  -- a smaller room: chairs past the new count are released
  delete from room_seats where room_id = p_room and seat >= room_seat_count(env);
end $$;

create or replace function public.join_open_room(p_room uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r study_rooms; n int;
begin
  select * into r from study_rooms where id = p_room;
  if not found then raise exception 'room not found'; end if;
  if exists (select 1 from study_room_members where room_id = p_room and user_id = u) then return p_room; end if;
  if not can_enter_open_room(p_room, u) then raise exception 'not allowed: ask the host for an invitation'; end if;
  select count(*) into n from study_room_members where room_id = p_room;
  if n >= r.max_members then raise exception 'room is full'; end if;
  insert into study_room_members (room_id, user_id) values (p_room, u) on conflict do nothing;
  delete from room_member_invites where room_id = p_room and user_id = u;
  return p_room;
end $$;

-- ───────────────────────── seats ─────────────────────────
-- Free the chairs of people who have gone. A chair whose owner never sent a heartbeat stays
-- reserved for 2 minutes after it was claimed, so a slow first heartbeat doesn't lose it.
create or replace function public.sweep_room_seats(p_room uuid) returns void
language sql security definer set search_path = public as $$
  delete from room_seats s
  where s.room_id = p_room and s.claimed_at < now() - interval '2 minutes'
    and not exists (select 1 from room_presence p where p.room_id = s.room_id and p.user_id = s.user_id and p.last_seen > now() - interval '90 seconds');
$$;

-- Claim a chair (p_seat null = the first free one). Returns the chair number.
create or replace function public.claim_seat(p_room uuid, p_seat int default null) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); r study_rooms; g text; cnt int; pick int; mine int;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  select * into r from study_rooms where id = p_room;
  g := seat_group(p_room, u);
  cnt := room_seat_count(r.environment);
  perform sweep_room_seats(p_room);
  select seat into mine from room_seats where room_id = p_room and user_id = u;
  if p_seat is null then
    if mine is not null then return mine; end if;
    select s into pick from generate_series(0, cnt - 1) s
      where not exists (select 1 from room_seats x where x.room_id = p_room and x.age_group = g and x.seat = s)
      order by s limit 1;
    if pick is null then raise exception 'no free seats'; end if;
  else
    if p_seat < 0 or p_seat >= cnt then raise exception 'unknown seat'; end if;
    if mine = p_seat then return mine; end if;
    pick := p_seat;
  end if;
  begin
    delete from room_seats where room_id = p_room and user_id = u;
    insert into room_seats (room_id, age_group, seat, user_id) values (p_room, g, pick, u);
  exception when unique_violation then
    raise exception 'seat taken';
  end;
  return pick;
end $$;

create or replace function public.release_seat(p_room uuid) returns void
language sql security definer set search_path = public as $$
  delete from room_seats where room_id = p_room and user_id = auth.uid();
$$;

-- Who sits where (my seating group only, without blocked people).
create or replace function public.room_seat_map(p_room uuid) returns table (seat int, user_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  return query
    select s.seat, s.user_id from room_seats s
    where s.room_id = p_room and s.age_group = seat_group(p_room, auth.uid())
      and not is_blocked_between(s.user_id, auth.uid())
    order by s.seat;
end $$;

-- ───────────────────────── leave ─────────────────────────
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
  delete from room_seats where room_id = p_room and user_id = u;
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

-- ───────────────────────── shared timer ─────────────────────────
create or replace function public.start_room_timer(p_room uuid, p_focus int, p_break int, p_cycles int) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions; f int := greatest(5, least(coalesce(p_focus, 25), 90)); b int := greatest(0, least(coalesce(p_break, 5), 30)); c int := greatest(1, least(coalesce(p_cycles, 1), 4));
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  s := live_room_session(p_room);
  if s.id is not null then return s; end if; -- one live session at a time
  if not can_run_room_timer(p_room, u) then raise exception 'only the host can start the timer'; end if;
  insert into study_room_sessions (room_id, started_by, duration_min, focus_min, break_min, cycles)
    values (p_room, u, c * f + (c - 1) * b, f, b, c) returning * into s;
  return s;
end $$;

create or replace function public.pause_room_timer(p_room uuid) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  s := live_room_session(p_room);
  if s.id is null then raise exception 'no session is running'; end if;
  if not (can_run_room_timer(p_room, u) or s.started_by = u) then raise exception 'only the host can pause the timer'; end if;
  if s.paused_at is not null then return s; end if;
  update study_room_sessions set paused_at = now() where id = s.id returning * into s;
  return s;
end $$;

create or replace function public.resume_room_timer(p_room uuid) returns study_room_sessions
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions;
begin
  if not is_room_member(p_room) then raise exception 'not a member'; end if;
  s := live_room_session(p_room);
  if s.id is null then raise exception 'no session is running'; end if;
  if not (can_run_room_timer(p_room, u) or s.started_by = u) then raise exception 'only the host can resume the timer'; end if;
  if s.paused_at is null then return s; end if;
  -- attendance must not credit the paused stretch: restart everyone's continuity window
  update room_attendance set last_seen = now() where session_id = s.id;
  update study_room_sessions set paused_sec = paused_sec + floor(extract(epoch from (now() - paused_at)))::int, paused_at = null
    where id = s.id returning * into s;
  return s;
end $$;

create or replace function public.end_room_session(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s study_room_sessions;
begin
  s := live_room_session(p_room);
  if s.id is null then return; end if;
  if s.started_by <> u and not is_room_host(p_room, u) then
    raise exception 'only the host can end the session';
  end if;
  update study_room_sessions set ended_at = now() where id = s.id;
end $$;

-- Heartbeat: unchanged contract, but paused time is never credited.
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
    if gap <= 75 and s.paused_at is null and room_phase(s, now()) = 'focus' and room_phase(s, a.last_seen) = 'focus' then credit := floor(gap); end if;
    update room_attendance set last_seen = now(), focus_seconds = least(focus_seconds + credit, s.duration_min * 60)
      where session_id = s.id and user_id = u returning * into a;
  end if;
  return jsonb_build_object('session', s.id, 'focus_seconds', a.focus_seconds, 'phase', room_phase(s, now()));
end $$;

-- ───────────────────────── lobby ─────────────────────────
drop function if exists public.room_lobby();
create or replace function public.room_lobby()
returns table (id uuid, name text, environment text, is_public boolean, owner_name text, mine boolean, invited_by text,
               member_count int, here_now int, friends_here int, focus_min int, break_min int, chat_enabled boolean,
               session_id uuid, session_started_at timestamptz, session_focus int, session_break int, session_cycles int, session_duration int,
               subject text, access text, max_members int, open_to_me boolean, session_paused_at timestamptz, session_paused_sec int)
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
    union all
    -- friends-only rooms of my friends, and public rooms of my age group, that I'm not in yet
    select r.*, null::text from study_rooms r, me
    where me.ag <> 'child' and not r.is_public and r.access in ('friends', 'public')
      and not exists (select 1 from study_room_members m where m.room_id = r.id and m.user_id = me.id)
      and not exists (select 1 from room_member_invites i where i.room_id = r.id and i.user_id = me.id)
      and can_enter_open_room(r.id, me.id)
  )
  select v.id, v.name, v.environment, v.is_public,
    (select display_name from profiles where id = v.owner),
    exists (select 1 from study_room_members m, me where m.room_id = v.id and m.user_id = me.id),
    v.inviter,
    (select count(*)::int from study_room_members m where m.room_id = v.id),
    (select count(*)::int from room_presence rp, me where rp.room_id = v.id and rp.age_group = me.ag and rp.last_seen > now() - interval '90 seconds' and not is_blocked_between(rp.user_id, me.id)),
    (select count(*)::int from room_presence rp join friendships f on f.friend_id = rp.user_id, me where f.user_id = me.id and rp.room_id = v.id and rp.last_seen > now() - interval '90 seconds'),
    v.focus_min, v.break_min, v.chat_enabled,
    s.id, s.started_at, s.focus_min, s.break_min, s.cycles, s.duration_min,
    v.subject, v.access, v.max_members,
    (not v.is_public and v.inviter is null and not exists (select 1 from study_room_members m, me where m.room_id = v.id and m.user_id = me.id)),
    s.paused_at, s.paused_sec
  from visible v
  left join lateral (select * from live_room_session(v.id) x where x.id is not null) s on true
  order by v.inviter is not null desc, v.is_public, v.name;
$$;

-- ───────────────────────── grants ─────────────────────────
revoke execute on function
  public.release_seat_on_leave(), public.room_seat_count(text), public.room_elapsed_min(study_room_sessions, timestamptz),
  public.is_room_host(uuid, uuid), public.can_run_room_timer(uuid, uuid), public.seat_group(uuid, uuid),
  public.can_enter_open_room(uuid, uuid), public.sweep_room_seats(uuid),
  public.create_study_room(text, text, int, int, text, text, int, text),
  public.update_room(uuid, text, text, int, int, boolean, text, text, int, text),
  public.join_open_room(uuid), public.claim_seat(uuid, int), public.release_seat(uuid), public.room_seat_map(uuid),
  public.pause_room_timer(uuid), public.resume_room_timer(uuid), public.room_lobby(),
  public.room_phase(study_room_sessions, timestamptz), public.live_room_session(uuid)
from public, anon;
revoke execute on function
  public.release_seat_on_leave(), public.is_room_host(uuid, uuid), public.can_run_room_timer(uuid, uuid), public.seat_group(uuid, uuid),
  public.can_enter_open_room(uuid, uuid), public.sweep_room_seats(uuid), public.live_room_session(uuid)
from authenticated;
grant execute on function
  public.room_seat_count(text), public.room_elapsed_min(study_room_sessions, timestamptz),
  public.create_study_room(text, text, int, int, text, text, int, text),
  public.update_room(uuid, text, text, int, int, boolean, text, text, int, text),
  public.join_open_room(uuid), public.claim_seat(uuid, int), public.release_seat(uuid), public.room_seat_map(uuid),
  public.pause_room_timer(uuid), public.resume_room_timer(uuid), public.room_lobby(),
  public.room_phase(study_room_sessions, timestamptz)
to authenticated;

commit;
