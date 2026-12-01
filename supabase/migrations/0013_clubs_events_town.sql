-- StudyLand 0013: study clubs, collaborative building projects, community events and the
-- live town.
--
-- * Clubs are small (30 members), belong to one age group, and are open or invite-only.
--   Each club has a chat (conversation kind 'club') and at most one building project at a
--   time. Members chip in Study Points (atomic, capped daily, kind 'project', never refunded
--   once spent and never counted as study stats); the build grows in stages until finished.
-- * Events are created by moderators (whole community, per age group) or by club hosts
--   (club members only). Progress is the sum of participants' server-verified focus minutes
--   during the event window, never client-reported numbers.
-- * Live town: walking around (Presence) and sending moves/emotes (Broadcast) on `town:` and
--   `community:` topics now require the public presence opt-in (online_visibility =
--   'everyone'). Everyone allowed in a neighbourhood can still watch, and offline residents'
--   shared houses stay visible through list_town_homes (0008).
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── clubs ─────────────────────────
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 40),
  description text not null default '' check (char_length(description) <= 280),
  emblem text not null default 'sprout' check (emblem in ('sprout', 'book', 'star', 'moon', 'flask', 'palette', 'music', 'globe')),
  color text not null default 'mint' check (color in ('mint', 'pink', 'sky', 'butter', 'lav', 'peach')),
  owner uuid not null references public.profiles(id) on delete cascade,
  age_group text not null check (age_group in ('teen', 'adult')),
  visibility text not null default 'open' check (visibility in ('open', 'invite')),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists clubs_age on public.clubs (age_group, created_at desc);

create table if not exists public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'officer', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index if not exists club_members_user on public.club_members (user_id);

create table if not exists public.club_invites (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create table if not exists public.club_projects (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  kind text not null check (kind in ('gazebo', 'fountain', 'library-nook', 'flower-garden', 'lighthouse')),
  title text not null check (char_length(title) between 1 and 40),
  goal int not null check (goal between 100 and 5000),
  progress int not null default 0 check (progress >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (progress <= goal)
);
create unique index if not exists club_projects_one_active on public.club_projects (club_id) where completed_at is null;

create table if not exists public.project_contributions (
  id uuid primary key,                          -- client request id (idempotency)
  project_id uuid not null references public.club_projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  points int not null check (points > 0),
  created_at timestamptz not null default now()
);
create index if not exists project_contributions_user on public.project_contributions (user_id, created_at desc);

alter table public.conversations drop constraint if exists conversations_club_id_fkey;
alter table public.conversations add constraint conversations_club_id_fkey foreign key (club_id) references public.clubs(id) on delete cascade;

-- ───────────────────────── events ─────────────────────────
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 60),
  description text not null default '' check (char_length(description) <= 400),
  kind text not null check (kind in ('study-marathon', 'focus-sprint', 'reading-hour', 'garden-festival')),
  age_group text not null check (age_group in ('teen', 'adult')),
  club_id uuid references public.clubs(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  goal_minutes int not null default 0 check (goal_minutes between 0 and 100000),
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '7 days')
);
create index if not exists community_events_time on public.community_events (age_group, ends_at);

create table if not exists public.event_participants (
  event_id uuid not null references public.community_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

do $$
declare t text;
begin
  foreach t in array array['clubs', 'club_members', 'club_invites', 'club_projects', 'project_contributions', 'community_events', 'event_participants'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
  end loop;
end $$;

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.is_club_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = c and user_id = auth.uid());
$$;

create or replace function public.club_role(c uuid, u uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from club_members where club_id = c and user_id = u;
$$;

create or replace function public.can_see_club(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from clubs k where k.id = c and k.age_group = age_of(auth.uid()) and age_of(auth.uid()) <> 'child'
      and (not k.hidden or is_moderator()) and not is_blocked_between(k.owner, auth.uid())
  );
$$;

create policy "see clubs in my community" on public.clubs for select to authenticated using (public.can_see_club(id));
create policy "see club members" on public.club_members for select to authenticated using (public.is_club_member(club_id));
create policy "see my club invites" on public.club_invites for select to authenticated using (user_id = auth.uid() or invited_by = auth.uid());
create policy "see club projects" on public.club_projects for select to authenticated using (public.can_see_club(club_id));
create policy "see my contributions" on public.project_contributions for select to authenticated using (user_id = auth.uid());
create policy "see events for me" on public.community_events for select to authenticated using (
  age_group = coalesce(public.my_age_group(), 'teen') and (club_id is null or public.is_club_member(club_id))
);
create policy "see my event participation" on public.event_participants for select to authenticated using (user_id = auth.uid());

-- ───────────────────────── club functions ─────────────────────────
create or replace function public.create_club(p_name text, p_description text, p_emblem text, p_color text, p_visibility text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); ag text := age_of(u); cid uuid;
begin
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if not text_is_safe(coalesce(p_name, '')) or not text_is_safe(coalesce(p_description, '')) then raise exception 'content not allowed'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 3 then raise exception 'content not allowed: name needs at least 3 letters'; end if;
  if (select count(*) from clubs where owner = u) >= 3 then raise exception 'limit: you can host up to 3 clubs'; end if;
  if (select count(*) from club_members where user_id = u) >= 10 then raise exception 'limit: you can be in up to 10 clubs'; end if;
  insert into clubs (name, description, emblem, color, owner, age_group, visibility)
    values (left(trim(p_name), 40), left(trim(coalesce(p_description, '')), 280),
            case when p_emblem in ('sprout', 'book', 'star', 'moon', 'flask', 'palette', 'music', 'globe') then p_emblem else 'sprout' end,
            case when p_color in ('mint', 'pink', 'sky', 'butter', 'lav', 'peach') then p_color else 'mint' end,
            u, ag, case when p_visibility = 'invite' then 'invite' else 'open' end)
    returning id into cid;
  insert into club_members (club_id, user_id, role) values (cid, u, 'owner');
  return cid;
end $$;

create or replace function public.update_club(p_club uuid, p_description text, p_emblem text, p_color text, p_visibility text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user();
begin
  if club_role(p_club, u) not in ('owner', 'officer') then raise exception 'only club hosts can change this'; end if;
  if p_description is not null and not text_is_safe(p_description) then raise exception 'content not allowed'; end if;
  update clubs set
    description = coalesce(left(trim(p_description), 280), description),
    emblem = case when p_emblem in ('sprout', 'book', 'star', 'moon', 'flask', 'palette', 'music', 'globe') then p_emblem else emblem end,
    color = case when p_color in ('mint', 'pink', 'sky', 'butter', 'lav', 'peach') then p_color else color end,
    visibility = case when p_visibility in ('open', 'invite') then p_visibility else visibility end
  where id = p_club;
end $$;

create or replace function public.join_club(p_club uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); k clubs;
begin
  select * into k from clubs where id = p_club;
  if not found or not can_see_club(p_club) or is_suspended(u) then raise exception 'not available'; end if;
  if is_club_member(p_club) then return; end if;
  if k.visibility = 'invite' and not exists (select 1 from club_invites where club_id = p_club and user_id = u) then raise exception 'blocked: this club is invite-only'; end if;
  if exists (select 1 from club_members m where m.club_id = p_club and is_blocked_between(m.user_id, u)) then raise exception 'not available'; end if;
  if (select count(*) from club_members where club_id = p_club) >= 30 then raise exception 'limit: this club is full'; end if;
  if (select count(*) from club_members where user_id = u) >= 10 then raise exception 'limit: you can be in up to 10 clubs'; end if;
  insert into club_members (club_id, user_id) values (p_club, u);
  delete from club_invites where club_id = p_club and user_id = u;
end $$;

create or replace function public.invite_to_club(p_club uuid, p_friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); k clubs;
begin
  select * into k from clubs where id = p_club;
  if not found or not is_club_member(p_club) then raise exception 'not allowed'; end if;
  if not are_friends(u, p_friend) or not can_interact(u, p_friend) or k.age_group <> age_of(p_friend) then raise exception 'blocked: you can only invite friends'; end if;
  if exists (select 1 from club_members where club_id = p_club and user_id = p_friend) then return; end if;
  if (select count(*) from club_invites where invited_by = u and created_at > now() - interval '1 hour') >= 20 then raise exception 'rate limit'; end if;
  insert into club_invites (club_id, user_id, invited_by) values (p_club, p_friend, u) on conflict (club_id, user_id) do update set invited_by = excluded.invited_by, created_at = now();
  perform notify(p_friend, 'club', (select left(display_name, 30) from profiles where id = u) || ' invited you to the club ' || k.name, null, '/app/community/clubs/' || p_club, u);
end $$;

create or replace function public.decline_club_invite(p_club uuid) returns void
language sql security definer set search_path = public as $$
  delete from club_invites where club_id = p_club and user_id = auth.uid();
$$;

create or replace function public.leave_club(p_club uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); heir uuid;
begin
  if club_role(p_club, u) is null then return; end if;
  delete from club_members where club_id = p_club and user_id = u;
  if (select owner from clubs where id = p_club) = u then
    select user_id into heir from club_members where club_id = p_club order by (role = 'officer') desc, joined_at limit 1;
    if heir is null then delete from clubs where id = p_club;
    else
      update clubs set owner = heir where id = p_club;
      update club_members set role = 'owner' where club_id = p_club and user_id = heir;
    end if;
  end if;
end $$;

create or replace function public.manage_club_member(p_club uuid, p_user uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); mine text := club_role(p_club, u); theirs text := club_role(p_club, p_user);
begin
  if theirs is null or p_user = u then raise exception 'not allowed'; end if;
  if p_action = 'remove' and (mine = 'owner' or (mine = 'officer' and theirs = 'member')) then
    delete from club_members where club_id = p_club and user_id = p_user;
  elsif p_action in ('promote', 'demote') and mine = 'owner' then
    update club_members set role = case when p_action = 'promote' then 'officer' else 'member' end where club_id = p_club and user_id = p_user;
  else
    raise exception 'only club hosts can do that';
  end if;
end $$;

-- Clubs I can see: mine first, then open clubs, with this week's verified focus minutes.
create or replace function public.list_clubs(p_search text, p_mine boolean)
returns table (id uuid, name text, description text, emblem text, color text, visibility text, members int, is_member boolean,
               my_role text, invited boolean, week_minutes int, active_project text, project_progress int, project_goal int, completed_projects int)
language sql stable security definer set search_path = public as $$
  select k.id, k.name, k.description, k.emblem, k.color, k.visibility,
    (select count(*)::int from club_members m where m.club_id = k.id),
    is_club_member(k.id), club_role(k.id, auth.uid()),
    exists (select 1 from club_invites i where i.club_id = k.id and i.user_id = auth.uid()),
    (select coalesce(round(sum(f.minutes)), 0)::int from focus_sessions f join club_members m on m.user_id = f.user_id and m.club_id = k.id
      where f.rewarded and f.completed_at >= date_trunc('week', now())),
    pj.title, pj.progress, pj.goal,
    (select count(*)::int from club_projects x where x.club_id = k.id and x.completed_at is not null)
  from clubs k
  left join lateral (select title, progress, goal from club_projects p where p.club_id = k.id and p.completed_at is null limit 1) pj on true
  where can_see_club(k.id)
    and (not coalesce(p_mine, false) or is_club_member(k.id) or exists (select 1 from club_invites i where i.club_id = k.id and i.user_id = auth.uid()))
    and (k.visibility = 'open' or is_club_member(k.id) or exists (select 1 from club_invites i where i.club_id = k.id and i.user_id = auth.uid()))
    and (coalesce(p_search, '') = '' or k.name ilike '%' || replace(replace(p_search, '%', ''), '_', '') || '%')
  order by is_club_member(k.id) desc, exists (select 1 from club_invites i where i.club_id = k.id and i.user_id = auth.uid()) desc,
           (select count(*) from club_members m where m.club_id = k.id) desc, k.created_at desc
  limit 60;
$$;

-- Members of a club I belong to. Personal minutes only for people who share activity.
create or replace function public.club_roster(p_club uuid)
returns table (user_id uuid, display_name text, username citext, avatar jsonb, companion jsonb, role text, week_minutes int, is_friend boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_club_member(p_club) then raise exception 'not a member'; end if;
  return query
    select p.id, p.display_name, p.username, p.avatar, p.companion, m.role,
      case when p.id = auth.uid() or p.activity_sharing then
        (select coalesce(round(sum(f.minutes)), 0)::int from focus_sessions f where f.user_id = p.id and f.rewarded and f.completed_at >= date_trunc('week', now())) end,
      are_friends(auth.uid(), p.id)
    from club_members m join profiles p on p.id = m.user_id
    where m.club_id = p_club and not is_blocked_between(p.id, auth.uid())
    order by case m.role when 'owner' then 0 when 'officer' then 1 else 2 end, p.display_name;
end $$;

create or replace function public.open_club_chat(p_club uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not is_club_member(p_club) then raise exception 'not a member'; end if;
  select id into cid from conversations where club_id = p_club;
  if cid is null then
    insert into conversations (kind, club_id) values ('club', p_club) on conflict (club_id) do nothing returning id into cid;
    if cid is null then select id into cid from conversations where club_id = p_club; end if;
  end if;
  return cid;
end $$;

create or replace function public.can_read_conversation(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversations v where v.id = c and (
      (v.kind = 'direct' and exists (select 1 from conversation_members m where m.conversation_id = c and m.user_id = auth.uid()))
      or (v.kind = 'room' and is_room_member(v.room_id) and exists (select 1 from study_rooms r where r.id = v.room_id and r.chat_enabled and not r.is_public))
      or (v.kind = 'club' and is_club_member(v.club_id) and exists (select 1 from clubs k where k.id = v.club_id and not k.hidden))
    )
  );
$$;

-- ───────────────────────── building projects ─────────────────────────
create or replace function public.project_goal(p_kind text) returns int
language sql immutable as $$
  select case p_kind when 'flower-garden' then 300 when 'gazebo' then 500 when 'fountain' then 800 when 'library-nook' then 1000 when 'lighthouse' then 1500 end;
$$;

create or replace function public.start_club_project(p_club uuid, p_kind text, p_title text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); pid uuid; g int := project_goal(p_kind);
begin
  if club_role(p_club, u) not in ('owner', 'officer') then raise exception 'only club hosts can start a project'; end if;
  if g is null then raise exception 'unknown project'; end if;
  if not text_is_safe(coalesce(p_title, '')) then raise exception 'content not allowed'; end if;
  if exists (select 1 from club_projects where club_id = p_club and completed_at is null) then raise exception 'limit: finish the current project first'; end if;
  insert into club_projects (club_id, kind, title, goal, created_by)
    values (p_club, p_kind, coalesce(nullif(left(trim(p_title), 40), ''), initcap(replace(p_kind, '-', ' '))), g, u) returning id into pid;
  return pid;
end $$;

-- Chip in Study Points. Only what the project still needs is taken; idempotent per request.
create or replace function public.contribute_to_project(p_project uuid, p_points int, p_request uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); pj club_projects; today int; take int; bal int;
begin
  if p_request is null then raise exception 'invalid request'; end if;
  if exists (select 1 from project_contributions where id = p_request) then
    if (select user_id from project_contributions where id = p_request) <> u then raise exception 'invalid request'; end if;
    return jsonb_build_object('duplicate', true, 'wallet', wallet_json(u));
  end if;
  select * into pj from club_projects where id = p_project for update;
  if not found or not is_club_member(pj.club_id) then raise exception 'not a member'; end if;
  if pj.completed_at is not null then raise exception 'limit: this project is already finished'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  if p_points is null or p_points < 5 or p_points > 50 then raise exception 'limit: chip in 5 to 50 points at a time'; end if;
  select coalesce(sum(points), 0) into today from project_contributions where user_id = u and created_at >= date_trunc('day', now());
  if today + p_points > 100 then raise exception 'limit: you can chip in up to 100 points a day'; end if;
  take := least(p_points, pj.goal - pj.progress);
  select points into bal from coin_wallets where user_id = u for update;
  if bal < take then raise exception 'insufficient points'; end if;
  insert into project_contributions (id, project_id, user_id, points) values (p_request, p_project, u, take);
  update coin_wallets set points = points - take, updated_at = now() where user_id = u;
  insert into coin_transactions (user_id, kind, points, xp, idempotency_key, label) values (u, 'project', -take, 0, 'project:' || p_request, 'Club project · ' || pj.title);
  update club_projects set progress = progress + take, completed_at = case when progress + take >= goal then now() end where id = p_project returning * into pj;
  if pj.completed_at is not null then
    perform notify(m.user_id, 'club', 'Your club finished building ' || pj.title || '!', null, '/app/community/clubs/' || pj.club_id, null)
      from club_members m where m.club_id = pj.club_id;
  end if;
  return jsonb_build_object('taken', take, 'progress', pj.progress, 'goal', pj.goal, 'completed', pj.completed_at is not null, 'wallet', wallet_json(u));
end $$;

create or replace function public.club_projects_list(p_club uuid)
returns table (id uuid, kind text, title text, goal int, progress int, completed_at timestamptz, created_at timestamptz, contributors int, my_points int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not can_see_club(p_club) then raise exception 'not available'; end if;
  return query
    select p.id, p.kind, p.title, p.goal, p.progress, p.completed_at, p.created_at,
      (select count(distinct c.user_id)::int from project_contributions c where c.project_id = p.id),
      (select coalesce(sum(c.points), 0)::int from project_contributions c where c.project_id = p.id and c.user_id = auth.uid())
    from club_projects p where p.club_id = p_club
    order by p.completed_at is null desc, p.created_at desc;
end $$;

-- ───────────────────────── events ─────────────────────────
create or replace function public.create_event(p_title text, p_description text, p_kind text, p_starts timestamptz, p_ends timestamptz, p_goal int, p_club uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); ag text; eid uuid;
begin
  if p_club is null then
    if not is_moderator() then raise exception 'only moderators can create community-wide events'; end if;
    ag := case when age_of(u) = 'adult' then 'adult' else 'teen' end;
  else
    if club_role(p_club, u) not in ('owner', 'officer') then raise exception 'only club hosts can create club events'; end if;
    select age_group into ag from clubs where id = p_club;
  end if;
  if not text_is_safe(coalesce(p_title, '')) or not text_is_safe(coalesce(p_description, '')) then raise exception 'content not allowed'; end if;
  if p_ends <= p_starts or p_ends > p_starts + interval '7 days' or p_ends < now() then raise exception 'invalid event time'; end if;
  if p_club is not null and (select count(*) from community_events where club_id = p_club and ends_at > now() and not cancelled) >= 5 then raise exception 'limit: up to 5 upcoming events per club'; end if;
  insert into community_events (title, description, kind, age_group, club_id, created_by, starts_at, ends_at, goal_minutes)
    values (left(trim(p_title), 60), left(trim(coalesce(p_description, '')), 400),
            case when p_kind in ('study-marathon', 'focus-sprint', 'reading-hour', 'garden-festival') then p_kind else 'study-marathon' end,
            ag, p_club, u, p_starts, p_ends, greatest(0, least(coalesce(p_goal, 0), 100000)))
    returning id into eid;
  return eid;
end $$;

-- A moderator may also create the same event for the other age group's community.
create or replace function public.create_event_for_group(p_title text, p_description text, p_kind text, p_starts timestamptz, p_ends timestamptz, p_goal int, p_group text) returns uuid
language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  if not is_moderator() then raise exception 'only moderators can create community-wide events'; end if;
  if p_group not in ('teen', 'adult') then raise exception 'invalid group'; end if;
  eid := create_event(p_title, p_description, p_kind, p_starts, p_ends, p_goal, null);
  update community_events set age_group = p_group where id = eid;
  return eid;
end $$;

create or replace function public.cancel_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e community_events;
begin
  select * into e from community_events where id = p_event;
  if not found then raise exception 'not found'; end if;
  if not (is_moderator() or (e.club_id is not null and club_role(e.club_id, require_user()) in ('owner', 'officer'))) then raise exception 'not allowed'; end if;
  update community_events set cancelled = true where id = p_event;
end $$;

create or replace function public.join_event(p_event uuid, p_join boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); e community_events;
begin
  select * into e from community_events where id = p_event and not cancelled and ends_at > now();
  if not found or e.age_group <> age_of(u) or (e.club_id is not null and not is_club_member(e.club_id)) then raise exception 'not available'; end if;
  if p_join then insert into event_participants (event_id, user_id) values (p_event, u) on conflict do nothing;
  else delete from event_participants where event_id = p_event and user_id = u; end if;
end $$;

-- Upcoming and live events for me, with verified progress.
create or replace function public.list_events(p_club uuid default null)
returns table (id uuid, title text, description text, kind text, club_id uuid, club_name text, starts_at timestamptz, ends_at timestamptz,
               goal_minutes int, participants int, joined boolean, minutes int, my_minutes int, live boolean, can_manage boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.description, e.kind, e.club_id, k.name, e.starts_at, e.ends_at, e.goal_minutes,
    (select count(*)::int from event_participants p where p.event_id = e.id),
    exists (select 1 from event_participants p where p.event_id = e.id and p.user_id = auth.uid()),
    (select coalesce(round(sum(least(f.minutes, extract(epoch from (least(f.completed_at, e.ends_at) - greatest(f.started_at, e.starts_at))) / 60))), 0)::int
       from focus_sessions f join event_participants p on p.user_id = f.user_id and p.event_id = e.id
       where f.rewarded and f.completed_at > e.starts_at and f.started_at < e.ends_at),
    (select coalesce(round(sum(least(f.minutes, extract(epoch from (least(f.completed_at, e.ends_at) - greatest(f.started_at, e.starts_at))) / 60))), 0)::int
       from focus_sessions f where f.user_id = auth.uid() and f.rewarded and f.completed_at > e.starts_at and f.started_at < e.ends_at
         and exists (select 1 from event_participants p where p.event_id = e.id and p.user_id = auth.uid())),
    now() between e.starts_at and e.ends_at,
    is_moderator() or (e.club_id is not null and club_role(e.club_id, auth.uid()) in ('owner', 'officer'))
  from community_events e left join clubs k on k.id = e.club_id
  where not e.cancelled and e.ends_at > now() - interval '1 day'
    and e.age_group = age_of(auth.uid()) and age_of(auth.uid()) <> 'child'
    and (e.club_id is null or is_club_member(e.club_id))
    and (p_club is null or e.club_id = p_club)
  order by (now() between e.starts_at and e.ends_at) desc, e.starts_at
  limit 30;
$$;

-- ───────────────────────── live town ─────────────────────────
create or replace function public.i_have_public_presence() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select online_visibility = 'everyone' and not is_suspended(id) from profiles where id = auth.uid()), false);
$$;

drop policy if exists "town channel send" on realtime.messages;
create policy "town channel send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) like 'town:%'
  and public.can_enter_town(substring((select realtime.topic()) from 6)::uuid)
  and public.i_have_public_presence()
);
drop policy if exists "community presence send" on realtime.messages;
create policy "community presence send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) like 'community:%'
  and public.can_enter_community_presence(substring((select realtime.topic()) from 11))
  and public.i_have_public_presence()
);

-- ───────────────────────── realtime & grants ─────────────────────────
alter publication supabase_realtime add table public.club_projects, public.community_events;

revoke execute on function
  public.is_club_member(uuid), public.club_role(uuid, uuid), public.can_see_club(uuid), public.create_club(text, text, text, text, text),
  public.update_club(uuid, text, text, text, text), public.join_club(uuid), public.invite_to_club(uuid, uuid), public.decline_club_invite(uuid),
  public.leave_club(uuid), public.manage_club_member(uuid, uuid, text), public.list_clubs(text, boolean), public.club_roster(uuid),
  public.open_club_chat(uuid), public.can_read_conversation(uuid), public.project_goal(text), public.start_club_project(uuid, text, text),
  public.contribute_to_project(uuid, int, uuid), public.club_projects_list(uuid),
  public.create_event(text, text, text, timestamptz, timestamptz, int, uuid), public.create_event_for_group(text, text, text, timestamptz, timestamptz, int, text),
  public.cancel_event(uuid), public.join_event(uuid, boolean), public.list_events(uuid), public.i_have_public_presence()
from public, anon;
revoke execute on function public.club_role(uuid, uuid) from authenticated;
grant execute on function
  public.is_club_member(uuid), public.can_see_club(uuid), public.create_club(text, text, text, text, text),
  public.update_club(uuid, text, text, text, text), public.join_club(uuid), public.invite_to_club(uuid, uuid), public.decline_club_invite(uuid),
  public.leave_club(uuid), public.manage_club_member(uuid, uuid, text), public.list_clubs(text, boolean), public.club_roster(uuid),
  public.open_club_chat(uuid), public.can_read_conversation(uuid), public.project_goal(text), public.start_club_project(uuid, text, text),
  public.contribute_to_project(uuid, int, uuid), public.club_projects_list(uuid),
  public.create_event(text, text, text, timestamptz, timestamptz, int, uuid), public.create_event_for_group(text, text, text, timestamptz, timestamptz, int, text),
  public.cancel_event(uuid), public.join_event(uuid, boolean), public.list_events(uuid), public.i_have_public_presence()
to authenticated;

commit;
