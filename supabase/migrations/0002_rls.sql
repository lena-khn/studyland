-- Row Level Security. Default stance: deny. Users read their own rows; shared data is
-- exposed only through narrowly scoped policies or SECURITY DEFINER functions.

-- ───────── helper predicates (SECURITY DEFINER so they can read across RLS) ─────────
create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocked_users where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_id = a and friend_id = b);
$$;

create or replace function public.is_room_member(r uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from study_room_members where room_id = r and user_id = auth.uid());
$$;

create or replace function public.shares_room(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from study_room_members a join study_room_members b on a.room_id = b.room_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create or replace function public.has_public_presence(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from community_posts where author = other and not hidden)
      or exists (select 1 from public_house_shares where user_id = other)
      or exists (select 1 from profiles where id = other and (ranking_opt_in or discoverable));
$$;

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

create or replace function public.my_age_group() returns text
language sql stable security definer set search_path = public as $$
  select age_group from profiles where id = auth.uid();
$$;

-- ───────── enable RLS everywhere ─────────
do $$
declare t text;
begin
  foreach t in array array[
    'economy_config','item_catalog','achievement_catalog','house_templates','neighborhoods','town_plots',
    'profiles','avatars','user_preferences','coin_wallets','coin_transactions','user_inventory',
    'user_houses','house_objects','house_upgrades','public_house_shares','house_reactions',
    'subjects','tasks','subtasks','recurring_tasks','calendar_events','notes','user_goals','focus_sessions',
    'user_achievements','sound_presets','notifications','friend_requests','friendships','blocked_users',
    'reports','moderation_actions','study_rooms','study_room_members','study_room_sessions','invitation_links',
    'community_channels','community_posts','post_reactions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ───────── public reference data (read-only) ─────────
create policy "read economy config" on public.economy_config for select to anon, authenticated using (true);
create policy "read catalog" on public.item_catalog for select to anon, authenticated using (active);
create policy "read achievements" on public.achievement_catalog for select to anon, authenticated using (true);
create policy "read templates" on public.house_templates for select to anon, authenticated using (true);
create policy "read neighborhoods" on public.neighborhoods for select to anon, authenticated using (true);
create policy "read plots" on public.town_plots for select to authenticated using (true);

-- ───────── profiles: column-limited, relationship-scoped visibility ─────────
revoke select on public.profiles from anon, authenticated;
grant select (id, username, display_name, avatar, companion) on public.profiles to authenticated;
create policy "see self, friends, roommates and public contributors" on public.profiles for select to authenticated using (
  id = auth.uid()
  or (not public.is_blocked_between(id, auth.uid()) and (public.are_friends(auth.uid(), id) or public.shares_room(id) or public.has_public_presence(id)))
);
-- no direct insert/update/delete: handled by trigger and update_my_profile()

-- ───────── owner-only private data ─────────
create policy "own avatar" on public.avatars for select to authenticated using (user_id = auth.uid());
create policy "own preferences read" on public.user_preferences for select to authenticated using (user_id = auth.uid());
create policy "own preferences write" on public.user_preferences for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own wallet" on public.coin_wallets for select to authenticated using (user_id = auth.uid());
create policy "own transactions" on public.coin_transactions for select to authenticated using (user_id = auth.uid());
create policy "own inventory" on public.user_inventory for select to authenticated using (user_id = auth.uid());
create policy "own house" on public.user_houses for select to authenticated using (user_id = auth.uid());
create policy "own house objects" on public.house_objects for select to authenticated using (user_id = auth.uid());
create policy "own upgrades" on public.house_upgrades for select to authenticated using (user_id = auth.uid());
create policy "own sessions" on public.focus_sessions for select to authenticated using (user_id = auth.uid());
create policy "own achievements" on public.user_achievements for select to authenticated using (user_id = auth.uid());
create policy "own goals" on public.user_goals for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sound presets" on public.sound_presets for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "own notifications update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications delete" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- planner data: owner may read/write directly (no economic value)
create policy "own subjects" on public.subjects for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.tasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own subtasks" on public.subtasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own recurring" on public.recurring_tasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own events" on public.calendar_events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notes" on public.notes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────── friends & safety ─────────
create policy "see my requests" on public.friend_requests for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
create policy "cancel my outgoing request" on public.friend_requests for delete to authenticated using (from_user = auth.uid() and status = 'pending');
create policy "see my friendships" on public.friendships for select to authenticated using (user_id = auth.uid());
create policy "see my blocks" on public.blocked_users for select to authenticated using (blocker = auth.uid());
create policy "unblock" on public.blocked_users for delete to authenticated using (blocker = auth.uid());
create policy "moderators read reports" on public.reports for select to authenticated using (public.is_moderator());
create policy "moderators read actions" on public.moderation_actions for select to authenticated using (public.is_moderator());

-- ───────── study rooms ─────────
create policy "see rooms I belong to or public spaces" on public.study_rooms for select to authenticated using (is_public or public.is_room_member(id));
create policy "see room members" on public.study_room_members for select to authenticated using (public.is_room_member(room_id));
create policy "leave room" on public.study_room_members for delete to authenticated using (user_id = auth.uid() and role <> 'owner');
create policy "see room sessions" on public.study_room_sessions for select to authenticated using (public.is_room_member(room_id));
create policy "owner sees invites" on public.invitation_links for select to authenticated using (created_by = auth.uid());
revoke update on public.invitation_links from authenticated;
grant update (revoked) on public.invitation_links to authenticated;
create policy "owner revokes invites" on public.invitation_links for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid() and revoked);

-- ───────── community ─────────
create policy "read channels" on public.community_channels for select to authenticated using (coalesce(public.my_age_group(), 'teen') <> 'child');
create policy "read visible posts" on public.community_posts for select to authenticated using (
  coalesce(public.my_age_group(), 'teen') <> 'child'
  and (not hidden or author = auth.uid() or public.is_moderator())
  and not public.is_blocked_between(author, auth.uid())
);
revoke update on public.community_posts from authenticated;
grant update (hidden) on public.community_posts to authenticated;
create policy "authors hide own posts" on public.community_posts for update to authenticated using (author = auth.uid()) with check (author = auth.uid() and hidden);
create policy "read reactions" on public.post_reactions for select to authenticated using (true);

-- ───────── showcase ─────────
create policy "read showcase" on public.public_house_shares for select to authenticated using (not public.is_blocked_between(user_id, auth.uid()));
create policy "remove my showcase" on public.public_house_shares for delete to authenticated using (user_id = auth.uid());
create policy "see reactions to my house" on public.house_reactions for select to authenticated using (owner = auth.uid() or reactor = auth.uid());

-- ───────── realtime ─────────
alter publication supabase_realtime add table public.community_posts;

-- Private Realtime channels: only room members may join `room:<uuid>` topics; any
-- signed-in user may join the voluntary `town-presence` topic.
create policy "room channel access" on realtime.messages for select to authenticated using (
  (select realtime.topic()) = 'town-presence'
  or ((select realtime.topic()) like 'room:%' and public.is_room_member(substring((select realtime.topic()) from 6)::uuid))
);
create policy "room channel send" on realtime.messages for insert to authenticated with check (
  (select realtime.topic()) = 'town-presence'
  or ((select realtime.topic()) like 'room:%' and public.is_room_member(substring((select realtime.topic()) from 6)::uuid))
);
