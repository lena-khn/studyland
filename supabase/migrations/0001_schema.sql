-- StudyLand schema. Apply with `supabase db push` (or paste into the SQL editor in order).
-- Every table has Row Level Security enabled. Economy and social mutations happen only
-- through SECURITY DEFINER functions in 0003_functions.sql, which re-validate everything.

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ───────────────────────── reference data ─────────────────────────
create table public.economy_config (
  key text primary key,
  value int not null check (value >= 0)
);

create table public.item_catalog (
  id text primary key,
  name text not null,
  category text not null,
  price int not null check (price >= 0),
  placement text not null,
  one_time boolean not null default false,       -- paint, upgrades
  min_level int not null default 1,
  requires_item text references public.item_catalog(id),
  active boolean not null default true,
  is_premium boolean not null default false      -- reserved for future optional cosmetics; never sold for real money today
);

create table public.achievement_catalog (
  id text primary key,
  title text not null,
  description text not null,
  points int not null default 0 check (points between 0 and 100)
);

create table public.house_templates (
  id text primary key,
  name text not null,
  land_size int not null check (land_size between 4 and 16),
  layout jsonb not null
);

create table public.neighborhoods (
  id text primary key,
  name text not null
);

create table public.town_plots (
  id int primary key,
  neighborhood_id text not null references public.neighborhoods(id),
  x int not null,
  y int not null,
  owner uuid unique references auth.users(id) on delete set null
);

-- ───────────────────────── accounts ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username citext unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null default 'Friend' check (char_length(display_name) between 1 and 30),
  bio text not null default '' check (char_length(bio) <= 200),
  avatar jsonb,
  companion jsonb,
  age_group text check (age_group in ('child', 'teen', 'adult')),
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  discoverable boolean not null default false,
  friend_requests text not null default 'everyone' check (friend_requests in ('everyone', 'nobody')),
  profile_visibility text not null default 'private' check (profile_visibility in ('private', 'friends')),
  house_visibility text not null default 'private' check (house_visibility in ('private', 'friends', 'public')),
  showcase_opt_in boolean not null default false,
  ranking_opt_in boolean not null default false,
  online_status boolean not null default false,
  activity_sharing boolean not null default false,
  plot_id int references public.town_plots(id),
  guest_imported boolean not null default false,
  community_suspended_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  config jsonb not null check (pg_column_size(config) < 4000),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (pg_column_size(settings) < 20000),
  daily_goal_min int not null default 60 check (daily_goal_min between 0 and 600),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── economy ─────────────────────────
create table public.coin_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points int not null default 0 check (points >= 0),
  xp int not null default 0 check (xp >= 0),
  updated_at timestamptz not null default now()
);

create table public.coin_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('starter', 'focus', 'break', 'task', 'daily-goal', 'weekly', 'achievement', 'together', 'purchase', 'import')),
  points int not null,
  xp int not null default 0,
  idempotency_key text not null,
  label text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index coin_transactions_user_day on public.coin_transactions (user_id, kind, created_at desc);

-- Permanent XP as its own readable relation
create view public.experience_points with (security_invoker = true) as
  select user_id, xp, updated_at from public.coin_wallets;

create table public.user_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references public.item_catalog(id),
  quantity_owned int not null check (quantity_owned >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- ───────────────────────── houses & town ─────────────────────────
create table public.user_houses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  layout jsonb not null check (pg_column_size(layout) < 400000),
  land_size int not null default 8 check (land_size between 8 and 16),
  score int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.house_objects (
  user_id uuid not null references auth.users(id) on delete cascade,
  instance_id text not null,
  item_id text not null references public.item_catalog(id),
  level int not null check (level between 0 and 2),
  x int not null,
  y int not null,
  rotation int not null default 0 check (rotation in (0, 1)),
  color_variant int not null default 0,
  wall_key text,
  primary key (user_id, instance_id)
);
create index house_objects_item on public.house_objects (user_id, item_id);

create table public.house_upgrades (
  user_id uuid not null references auth.users(id) on delete cascade,
  upgrade_id text not null references public.item_catalog(id),
  purchased_at timestamptz not null default now(),
  primary key (user_id, upgrade_id)
);

create table public.public_house_shares (
  user_id uuid primary key references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 60),
  layout jsonb not null,
  score int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.house_reactions (
  owner uuid not null references auth.users(id) on delete cascade,
  reactor uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('love', 'cozy', 'creative', 'lovely-garden', 'dreamy')),
  created_at timestamptz not null default now(),
  primary key (owner, reactor)
);

-- ───────────────────────── productivity ─────────────────────────
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  name text not null check (char_length(name) <= 40),
  color text not null default '#f5b9cc',
  unique (user_id, client_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  title text not null check (char_length(title) <= 200),
  description text not null default '' check (char_length(description) <= 2000),
  due date,
  priority int not null default 2 check (priority between 1 and 3),
  subject_client_id text,
  estimate_min int check (estimate_min between 1 and 600),
  completed_at timestamptz,
  archived boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index tasks_user_due on public.tasks (user_id, due);

create table public.subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  done boolean not null default false,
  sort_order int not null default 0
);

create table public.recurring_tasks (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  recurrence text not null check (recurrence in ('daily', 'weekdays', 'weekly'))
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  title text not null check (char_length(title) <= 120),
  type text not null check (type in ('exam', 'assignment', 'personal', 'study')),
  date date not null,
  start_time time,
  end_time time,
  subject_client_id text,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly')),
  done_dates date[] not null default '{}',
  notes text not null default '' check (char_length(notes) <= 1000),
  unique (user_id, client_id)
);
create index calendar_events_user_date on public.calendar_events (user_id, date);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 20000),
  subject_client_id text,
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

create table public.user_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_focus_min int not null default 60 check (daily_focus_min between 0 and 600),
  weekly_days int not null default 4 check (weekly_days between 1 and 7)
);

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  mode text not null check (mode in ('focus', 'custom', 'stopwatch', 'short', 'long')),
  planned_minutes numeric check (planned_minutes is null or planned_minutes between 0 and 240),
  subject_client_id text,
  task_client_id text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  minutes numeric check (minutes is null or minutes between 0 and 240),
  rewarded boolean not null default false,
  imported boolean not null default false,
  unique (user_id, client_id)
);
create index focus_sessions_user_completed on public.focus_sessions (user_id, completed_at desc);

create table public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievement_catalog(id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.sound_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) <= 30),
  volumes jsonb not null check (pg_column_size(volumes) < 2000)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

-- ───────────────────────── friends & safety ─────────────────────────
create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create unique index friend_requests_pending_pair on public.friend_requests (least(from_user, to_user), greatest(from_user, to_user)) where status = 'pending';

create table public.friendships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create table public.blocked_users (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'post', 'house', 'room')),
  target_id text not null,
  target_user uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('harassment', 'inappropriate', 'personal_info', 'spam', 'underage_safety', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
-- Kept for compatibility with the original spec name
create view public.user_reports with (security_invoker = true) as select * from public.reports;

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator uuid not null references auth.users(id),
  report_id uuid references public.reports(id) on delete set null,
  action text not null,
  target text,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────────────────── study rooms ─────────────────────────
create table public.study_rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  environment text not null default 'cafe',
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.study_room_members (
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.study_room_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  started_by uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  duration_min int not null check (duration_min between 5 and 120)
);
create index study_room_sessions_room on public.study_room_sessions (room_id, started_at desc);
create view public.synchronized_sessions with (security_invoker = true) as select * from public.study_room_sessions;

create table public.invitation_links (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  max_uses int not null default 5 check (max_uses between 1 and 25),
  uses int not null default 0,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- ───────────────────────── community ─────────────────────────
create table public.community_channels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  read_only boolean not null default false,
  min_age_group text,
  sort int not null default 0
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.community_posts(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  kind text not null default 'post' check (kind in ('post', 'showcase', 'achievement')),
  attachment jsonb check (attachment is null or pg_column_size(attachment) < 200000),
  pinned boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index community_posts_channel on public.community_posts (channel_id, parent_id, created_at desc);
create index community_posts_author on public.community_posts (author, created_at desc);
-- Name used by the spec for chat-style messages: replies are messages within a post thread
create view public.community_messages with (security_invoker = true) as select * from public.community_posts where parent_id is not null;

create table public.post_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null check (reaction in ('heart', 'star', 'sparkle')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, reaction)
);
create view public.reactions with (security_invoker = true) as select * from public.post_reactions;
