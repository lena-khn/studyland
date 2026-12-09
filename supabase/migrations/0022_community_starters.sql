-- StudyLand 0022: a welcoming community from day one.
--
-- * Ten clear corners: two new channels (Find a study partner, Cozy conversations), friendlier
--   names for existing ones, and a `featured` flag so the older corners stay readable (no posts
--   are moved or deleted) without crowding the navigation.
-- * Animated sticker reactions: five more reaction ids next to heart / star / sparkle.
-- * Official starter content: welcome notes, guides, announcements, conversation prompts and
--   polls published by the StudyLand team. They live in their own table, never under a fake
--   user account, and carry no invented likes or replies: every count shown next to them is
--   computed from real posts and real votes in the reader's own age group.
-- * Members answer a prompt with an ordinary post that references it ({prompt: id}).
--
-- Additive and safe on existing projects.

begin;

-- ───────────────────────── corners ─────────────────────────
alter table public.community_channels add column if not exists featured boolean not null default true;

insert into public.community_channels (slug, name, description, read_only, sort) values
  ('study-partner', 'Find a study partner', 'Share your subject and how long you like to study. Meet in public study rooms, never share contact details.', false, 3),
  ('cozy', 'Cozy conversations', 'Tea, rainy days, favourite snacks and everything between sessions.', false, 8)
on conflict (slug) do nothing;

update public.community_channels set name = 'General discussion', description = 'Say hi and chat about life in StudyLand.', sort = 1 where slug = 'general';
update public.community_channels set name = 'Study together', sort = 2 where slug = 'study-together';
update public.community_channels set sort = 3 where slug = 'study-partner';
update public.community_channels set name = 'House inspiration', sort = 4 where slug = 'house-showcase';
update public.community_channels set name = 'Garden inspiration', sort = 5 where slug = 'garden-inspiration';
update public.community_channels set name = 'Small wins', description = 'One thing you did today that you’re proud of. Every size counts.', sort = 6 where slug = 'achievements';
update public.community_channels set name = 'Productivity tips', description = 'Routines, focus tricks and gentle ways to get started.', sort = 7 where slug = 'study-tips';
update public.community_channels set sort = 8 where slug = 'cozy';
update public.community_channels set name = 'Community events', sort = 9 where slug = 'events';
update public.community_channels set name = 'Suggestions & feedback', description = 'What should we bring to StudyLand next?', sort = 10 where slug = 'suggestions';
update public.community_channels set sort = 0 where slug = 'announcements';
-- older corners stay open and readable, just out of the main list
update public.community_channels set featured = false, sort = 100 + sort
  where slug in ('motivation', 'academic-help', 'decoration-ideas', 'books', 'challenges') and featured;

-- ───────────────────────── stickers ─────────────────────────
alter table public.post_reactions drop constraint if exists post_reactions_reaction_check;
alter table public.post_reactions add constraint post_reactions_reaction_check
  check (reaction in ('heart', 'star', 'sparkle', 'wave', 'sprout', 'tea', 'clap', 'hug'));

-- ───────────────────────── official starters ─────────────────────────
create table if not exists public.community_starters (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  channel_slug text not null references public.community_channels(slug) on update cascade,
  kind text not null check (kind in ('welcome', 'announcement', 'guide', 'prompt', 'poll')),
  title text not null check (char_length(title) between 3 and 80),
  body text not null check (char_length(body) between 1 and 600),
  poll_options text[] check (poll_options is null or cardinality(poll_options) between 2 and 5),
  pinned boolean not null default false,
  sort int not null default 0,
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now()
);
alter table public.community_starters enable row level security;
drop policy if exists "read starters" on public.community_starters;
create policy "read starters" on public.community_starters for select to authenticated using (coalesce(public.my_age_group(), 'teen') <> 'child');

create table if not exists public.starter_poll_votes (
  starter_id text not null references public.community_starters(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option int not null check (option between 0 and 4),
  age_group text not null check (age_group in ('teen', 'adult')),
  created_at timestamptz not null default now(),
  primary key (starter_id, user_id)
);
alter table public.starter_poll_votes enable row level security;
drop policy if exists "read own votes" on public.starter_poll_votes;
create policy "read own votes" on public.starter_poll_votes for select to authenticated using (user_id = auth.uid());

insert into public.community_starters (id, channel_slug, kind, title, body, poll_options, pinned, sort) values
  ('welcome', 'general', 'welcome', 'Welcome to StudyLand!',
   'This is the town commons: a calm place to study together, share your little world and cheer each other on. Start by telling us what you’re studying today, or join a study room and work alongside others.', null, true, 0),
  ('how-community-works', 'general', 'guide', 'How the commons works',
   'Be kind, keep it about studying and your little world, and never share contact details or personal information. Meet study partners in public study rooms. You can mute, block or report anyone, and moderators read every report.', null, true, 1),
  ('commons-open', 'announcements', 'announcement', 'The commons has new corners',
   'Find a study partner, cozy conversations, small wins and more. Each corner has its own little mascot. Tell us what you think in Suggestions & feedback.', null, false, 2),
  ('studying-today', 'general', 'prompt', 'What are you studying today?',
   'Tell us about your goals for the day. Big or small, writing it down helps.', null, false, 10),
  ('find-partner', 'study-partner', 'prompt', 'Find a study partner',
   'Looking for someone to study alongside? Share your subject and your favourite session length. Meet in a public study room.', null, false, 11),
  ('dream-house', 'house-showcase', 'prompt', 'What’s your dream house?',
   'A peaceful countryside cottage, a modern apartment or a little house surrounded by flowers?', null, false, 12),
  ('small-wins-club', 'achievements', 'prompt', 'Small wins club',
   'What’s one thing you accomplished today that you’re proud of?', null, false, 13),
  ('study-setup', 'study-tips', 'prompt', 'Share your study setup',
   'What makes your study space feel comfortable and productive?', null, false, 14),
  ('garden-inspiration', 'garden-inspiration', 'prompt', 'Garden inspiration',
   'Which flowers, trees and decorations would you love to see in your little world?', null, false, 15),
  ('feature-ideas', 'suggestions', 'prompt', 'What should we bring to StudyLand next?',
   'Share an idea. The team reads this corner every week.', null, false, 16),
  ('cozy-break', 'cozy', 'prompt', 'What’s your favourite study break?',
   'A cup of tea, a short walk, a song on repeat? Tell us how you recharge.', null, false, 17),
  ('silence-or-sound', 'general', 'poll', 'Today’s discussion: silence or sound?',
   'Do you prefer studying in complete silence or with ambient sounds?', array['Complete silence', 'Rain or café sounds', 'Soft music', 'It depends on the day'], false, 20),
  ('dream-house-poll', 'house-showcase', 'poll', 'Pick a dream house',
   'If you could build only one, which would it be?', array['Countryside cottage', 'Modern apartment', 'Little house in the flowers', 'Treehouse'], false, 21)
on conflict (id) do nothing;

-- Starters for the reader, with real answer counts and poll results from their own age group.
create or replace function public.community_starters_feed()
returns table (id text, channel_slug text, kind text, title text, body text, poll_options text[], pinned boolean, sort int,
               answers int, poll_counts jsonb, my_vote int)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id, age_of(auth.uid()) as ag)
  select s.id, s.channel_slug, s.kind, s.title, s.body, s.poll_options, s.pinned, s.sort,
    (select count(*)::int from community_posts p
       where p.attachment->>'prompt' = s.id and p.parent_id is null and not p.hidden and p.age_group = me.ag
         and not is_blocked_between(p.author, me.id) and not is_muted_by(me.id, p.author)),
    case when s.kind = 'poll' then coalesce((select jsonb_object_agg(v.option::text, v.n) from (
      select option, count(*) n from starter_poll_votes where starter_id = s.id and age_group = me.ag group by option) v), '{}'::jsonb) end,
    (select option from starter_poll_votes where starter_id = s.id and user_id = me.id)
  from community_starters s, me
  where me.ag is distinct from 'child'
    and (s.starts_on is null or s.starts_on <= current_date)
    and (s.ends_on is null or s.ends_on >= current_date)
  order by s.pinned desc, s.sort;
$$;

create or replace function public.vote_starter_poll(p_starter text, p_option int) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); s community_starters; ag text;
begin
  ag := age_of(u);
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  select * into s from community_starters where id = p_starter and kind = 'poll';
  if not found then raise exception 'unknown poll'; end if;
  if p_option is null or p_option < 0 or p_option >= cardinality(s.poll_options) then raise exception 'invalid option'; end if;
  insert into starter_poll_votes (starter_id, user_id, option, age_group) values (p_starter, u, p_option, ag)
    on conflict (starter_id, user_id) do update set option = excluded.option, created_at = now();
end $$;

-- create_post: same rules as 0011, plus answering an official prompt ({prompt: id}).
create or replace function public.create_post(p_channel uuid, p_body text, p_parent uuid, p_kind text, p_attachment jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); me profiles; ch community_channels; n int; v_body text := trim(p_body); pid uuid; parent community_posts; ag text;
begin
  select * into me from profiles where id = u;
  ag := age_of(u);
  if ag = 'child' then raise exception 'age restriction'; end if;
  if is_suspended(u) then raise exception 'blocked: your community access is paused'; end if;
  select * into ch from community_channels where id = p_channel;
  if not found then raise exception 'unknown channel'; end if;
  if ch.read_only and not is_moderator() then raise exception 'blocked: read-only channel'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 or not text_is_safe(v_body) then raise exception 'content not allowed'; end if;
  if p_parent is not null then
    select * into parent from community_posts where id = p_parent and channel_id = p_channel and parent_id is null and not hidden;
    if not found or parent.age_group <> ag or is_blocked_between(parent.author, u) then raise exception 'invalid thread'; end if;
  end if;
  if p_attachment is not null and (pg_column_size(p_attachment) > 200000 or not (p_attachment ? 'house' or p_attachment ? 'achievement' or p_attachment ? 'prompt')) then raise exception 'invalid attachment'; end if;
  if p_attachment ? 'achievement' and not exists (select 1 from user_achievements where user_id = u and achievement_id = p_attachment->>'achievement') then raise exception 'achievement not unlocked'; end if;
  if p_attachment ? 'prompt' and (p_parent is not null or not exists (select 1 from community_starters s where s.id = p_attachment->>'prompt' and s.kind in ('prompt', 'welcome', 'poll'))) then raise exception 'invalid attachment'; end if;
  -- spam prevention: 5 posts per 10 minutes, 60 per day, no identical repeats within an hour
  select count(*) into n from community_posts where author = u and created_at > now() - interval '10 minutes';
  if n >= 5 then raise exception 'rate limit'; end if;
  select count(*) into n from community_posts where author = u and created_at > now() - interval '1 day';
  if n >= 60 then raise exception 'rate limit'; end if;
  if exists (select 1 from community_posts cp where cp.author = u and cp.body = v_body and cp.created_at > now() - interval '1 hour') then raise exception 'rate limit: duplicate post'; end if;
  insert into community_posts (channel_id, author, parent_id, body, kind, attachment, age_group)
    values (p_channel, u, p_parent, v_body, case when p_kind in ('post', 'showcase', 'achievement') then p_kind else 'post' end,
            case
              -- an attached house is always the server copy, never the client payload
              when p_attachment ? 'house' then jsonb_build_object('house', (select layout from user_houses where user_id = u))
              when p_attachment ? 'prompt' then jsonb_build_object('prompt', p_attachment->>'prompt')
              else p_attachment end,
            ag)
    returning id into pid;
  if p_parent is not null then
    perform notify(parent.author, 'community', left(me.display_name, 30) || ' replied to your post', left(v_body, 120), '/app/community/c/' || ch.slug || '?post=' || p_parent, u);
  end if;
  return pid;
end $$;

revoke execute on function public.community_starters_feed(), public.vote_starter_poll(text, int) from public, anon;
grant execute on function public.community_starters_feed(), public.vote_starter_poll(text, int) to authenticated;

commit;
