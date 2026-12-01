-- StudyLand 0011: community feed, replies and house showcases.
--
-- * Posts belong to the author's age group; teens and adults read separate communities.
-- * feed_posts(): one paginated, cursor-based query for a channel, everything, or friends
--   only, already filtered for blocks, mutes, hidden posts and age group, with reaction and
--   reply counts.
-- * Replies notify the post author (respecting their mutes and blocks).
-- * Showcases list real, server-copied houses (publish_house_share copies user_houses), are
--   age-separated, paginated and can be filtered to friends.
--
-- Additive and safe on existing projects.

begin;

alter table public.community_posts add column if not exists age_group text;
update public.community_posts p set age_group = case when coalesce(pr.age_group, 'teen') = 'adult' then 'adult' else 'teen' end
  from public.profiles pr where pr.id = p.author and p.age_group is null;
alter table public.community_posts alter column age_group set default 'teen';
alter table public.community_posts drop constraint if exists community_posts_age_group_check;
alter table public.community_posts add constraint community_posts_age_group_check check (age_group in ('teen', 'adult'));
create index if not exists community_posts_feed on public.community_posts (age_group, created_at desc) where parent_id is null and not hidden;

drop policy if exists "read visible posts" on public.community_posts;
create policy "read visible posts" on public.community_posts for select to authenticated using (
  coalesce(public.my_age_group(), 'teen') <> 'child'
  and age_group = coalesce(public.my_age_group(), 'teen')
  and (not hidden or author = auth.uid() or public.is_moderator())
  and not public.is_blocked_between(author, auth.uid())
  and not public.i_muted(author)
);

-- reactions are only visible on posts you can see
drop policy if exists "read reactions" on public.post_reactions;
create policy "read reactions" on public.post_reactions for select to authenticated using (
  exists (select 1 from public.community_posts p where p.id = post_id)
);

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
  if p_attachment is not null and (pg_column_size(p_attachment) > 200000 or not (p_attachment ? 'house' or p_attachment ? 'achievement')) then raise exception 'invalid attachment'; end if;
  if p_attachment ? 'achievement' and not exists (select 1 from user_achievements where user_id = u and achievement_id = p_attachment->>'achievement') then raise exception 'achievement not unlocked'; end if;
  -- spam prevention: 5 posts per 10 minutes, 60 per day, no identical repeats within an hour
  select count(*) into n from community_posts where author = u and created_at > now() - interval '10 minutes';
  if n >= 5 then raise exception 'rate limit'; end if;
  select count(*) into n from community_posts where author = u and created_at > now() - interval '1 day';
  if n >= 60 then raise exception 'rate limit'; end if;
  if exists (select 1 from community_posts cp where cp.author = u and cp.body = v_body and cp.created_at > now() - interval '1 hour') then raise exception 'rate limit: duplicate post'; end if;
  insert into community_posts (channel_id, author, parent_id, body, kind, attachment, age_group)
    values (p_channel, u, p_parent, v_body, case when p_kind in ('post', 'showcase', 'achievement') then p_kind else 'post' end,
            -- an attached house is always the server copy, never the client payload
            case when p_attachment ? 'house' then jsonb_build_object('house', (select layout from user_houses where user_id = u)) else p_attachment end,
            ag)
    returning id into pid;
  if p_parent is not null then
    perform notify(parent.author, 'community', left(me.display_name, 30) || ' replied to your post', left(v_body, 120), '/app/community/c/' || ch.slug || '?post=' || p_parent, u);
  end if;
  return pid;
end $$;

-- Paginated feed. p_scope: 'all' | 'friends' | 'mine'. Pass the created_at of the last post
-- you have as p_before to get the next page.
create or replace function public.feed_posts(p_channel uuid, p_scope text, p_before timestamptz, p_limit int, p_search text, p_parent uuid default null)
returns table (id uuid, channel_id uuid, channel_slug text, channel_name text, author uuid, author_name text, author_username citext, author_avatar jsonb,
               body text, kind text, attachment jsonb, pinned boolean, created_at timestamptz, reply_count int,
               reactions jsonb, my_reactions text[])
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id, age_of(auth.uid()) as ag)
  select p.id, p.channel_id, c.slug, c.name, p.author, a.display_name, a.username, a.avatar,
    p.body, p.kind, p.attachment, p.pinned, p.created_at,
    (select count(*)::int from community_posts r where r.parent_id = p.id and not r.hidden and not is_blocked_between(r.author, me.id) and not is_muted_by(me.id, r.author)),
    coalesce((select jsonb_object_agg(reaction, n) from (select reaction, count(*) n from post_reactions pr where pr.post_id = p.id group by reaction) x), '{}'::jsonb),
    coalesce((select array_agg(reaction) from post_reactions pr where pr.post_id = p.id and pr.user_id = me.id), '{}')
  from community_posts p
  join community_channels c on c.id = p.channel_id
  join profiles a on a.id = p.author, me
  where me.ag <> 'child'
    and p.age_group = me.ag
    and (p_channel is null or p.channel_id = p_channel)
    and (case when p_parent is null then p.parent_id is null else p.parent_id = p_parent end)
    and (not p.hidden or p.author = me.id)
    and not is_blocked_between(p.author, me.id)
    and not is_muted_by(me.id, p.author)
    and (p_scope is distinct from 'friends' or are_friends(me.id, p.author) or p.author = me.id)
    and (p_scope is distinct from 'mine' or p.author = me.id)
    and (p_before is null or (case when p_parent is null then p.created_at < p_before else p.created_at > p_before end))
    and (coalesce(p_search, '') = '' or p.body ilike '%' || replace(replace(p_search, '%', ''), '_', '') || '%')
  order by
    case when p_parent is null and p_channel is not null and p_before is null then p.pinned end desc nulls last,
    case when p_parent is null then p.created_at end desc,
    case when p_parent is not null then p.created_at end asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

-- ───────────────────────── showcases ─────────────────────────
drop function if exists public.list_showcase(text);
create or replace function public.list_showcase(p_sort text, p_offset int default 0, p_friends boolean default false)
returns table (user_id uuid, display_name text, username citext, avatar jsonb, title text, layout jsonb, score int, reactions bigint, my_reaction text, is_friend boolean, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.user_id, p.display_name, p.username, p.avatar, s.title, s.layout, s.score,
    (select count(*) from house_reactions r where r.owner = s.user_id),
    (select r.reaction from house_reactions r where r.owner = s.user_id and r.reactor = auth.uid()),
    are_friends(auth.uid(), s.user_id),
    s.updated_at
  from public_house_shares s join profiles p on p.id = s.user_id
  where p.showcase_opt_in
    and age_of(auth.uid()) <> 'child'
    and (s.user_id = auth.uid() or (age_of(s.user_id) = age_of(auth.uid()) and not is_blocked_between(s.user_id, auth.uid())))
    and (not p_friends or are_friends(auth.uid(), s.user_id) or s.user_id = auth.uid())
  order by case when p_sort = 'biggest' then s.score end desc nulls last,
           case when p_sort = 'favorites' then (select count(*) from house_reactions r where r.owner = s.user_id) end desc nulls last,
           s.updated_at desc
  limit 24 offset greatest(0, least(coalesce(p_offset, 0), 1000));
$$;

-- showcase rows are only readable in the same age group
create or replace function public.list_showcase_visible(owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select age_of(owner) = age_of(auth.uid()) and age_of(auth.uid()) <> 'child';
$$;

drop policy if exists "read showcase" on public.public_house_shares;
create policy "read showcase" on public.public_house_shares for select to authenticated using (
  user_id = auth.uid() or (not public.is_blocked_between(user_id, auth.uid()) and exists (
    select 1 from public.profiles p where p.id = user_id and p.showcase_opt_in
  ) and public.list_showcase_visible(user_id))
);

create or replace function public.react_to_house(p_owner uuid, p_reaction text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := require_user(); n int;
begin
  if p_owner = u then raise exception 'cannot react to your own house'; end if;
  if p_reaction not in ('love', 'cozy', 'creative', 'lovely-garden', 'dreamy') then raise exception 'invalid reaction'; end if;
  if not can_interact(u, p_owner) then raise exception 'house not visible'; end if;
  if get_visitable_house(p_owner) is null and not exists (select 1 from public_house_shares s join profiles p on p.id = s.user_id where s.user_id = p_owner and p.showcase_opt_in) then
    raise exception 'house not visible';
  end if;
  select count(*) into n from house_reactions where reactor = u and created_at > now() - interval '1 hour';
  if n >= 30 then raise exception 'rate limit'; end if;
  insert into house_reactions (owner, reactor, reaction) values (p_owner, u, p_reaction)
    on conflict (owner, reactor) do update set reaction = excluded.reaction;
  perform notify(p_owner, 'community', (select left(display_name, 30) from profiles where id = u) || ' loved your house', null, '/app/community/showcases', u);
end $$;

revoke execute on function public.create_post(uuid, text, uuid, text, jsonb), public.feed_posts(uuid, text, timestamptz, int, text, uuid),
  public.list_showcase(text, int, boolean), public.list_showcase_visible(uuid), public.react_to_house(uuid, text) from public, anon;
grant execute on function public.create_post(uuid, text, uuid, text, jsonb), public.feed_posts(uuid, text, timestamptz, int, text, uuid),
  public.list_showcase(text, int, boolean), public.list_showcase_visible(uuid), public.react_to_house(uuid, text) to authenticated;

commit;
