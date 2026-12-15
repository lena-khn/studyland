/**
 * Social features (friends, profiles, study rooms, community, showcase, moderation). All of
 * these require StudyLand Cloud (Supabase) and a signed-in account. Row-level security and
 * SECURITY DEFINER functions in supabase/migrations enforce privacy, blocking, age rules,
 * rate limits and moderation on the server; nothing here is trusted for safety.
 */
import { limitReached } from '@/services/access';
import type { FeatureId } from '@/game/access';
import { openLimit, usePlus } from '@/stores/plus';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import type { HouseLayout } from '@/engine/types';

export class CloudError extends Error {}

export function sb() {
  if (!supabase) throw new CloudError('StudyLand Cloud is not configured on this site.');
  const user = useAuth.getState().user;
  if (!user) throw new CloudError('Please sign in to use this feature.');
  return { client: supabase, me: user.id };
}
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  const limit = limitReached(res.error?.message);
  if (limit) {
    // the host's own limit: say so, and show what Plus adds (never over a running focus session)
    void usePlus.getState().refreshAccess();
    openLimit(limit);
    throw new CloudError(LIMIT_MSG[limit] ?? 'You’ve used your free tries for this.');
  }
  if (res.error) throw new CloudError(friendly(res.error.message));
  return res.data;
}
const LIMIT_MSG: Partial<Record<FeatureId, string>> = {
  'host-sessions': 'You’ve hosted your free sessions for this week. You can still join any friend’s room.',
  'study-places': 'Your free sessions in Plus places are used up. Pick a place without a star to keep hosting.',
  'study-clubs': 'Free accounts can host one club.',
};

/** Turns server errors into short, kind messages. Server messages prefixed `limit:` are shown as-is. */
export function friendly(msg: string) {
  const limit = /^(?:limit|insufficient points|insufficient items|blocked): ?(.+)$/i.exec(msg);
  if (limit && !/^blocked$/i.test(msg)) return capitalise(limit[1]);
  if (/rate/i.test(msg)) return 'Slow down a little — please wait a moment before trying again.';
  if (/blocked/i.test(msg)) return 'This action isn’t available.';
  if (/finish session first/i.test(msg)) return 'Finish this session first, then move to a Plus place.';
  if (/expired/i.test(msg)) return 'This invitation has expired.';
  if (/revoked|invalid invitation/i.test(msg)) return 'This invitation is no longer valid.';
  if (/different age group/i.test(msg)) return 'This room is for a different age group. Study rooms keep teens and adults apart.';
  if (/room is full/i.test(msg)) return 'This room is full right now. Ask the host to make space.';
  if (/no uses left/i.test(msg)) return 'This link has been used as many times as it allows. Ask for a new one.';
  if (/age/i.test(msg)) return 'This isn’t available for your account’s age group.';
  if (/content/i.test(msg)) return 'That couldn’t be sent. Please remove contact details, links or unkind words.';
  if (/insufficient/i.test(msg)) return 'You don’t have enough for that yet.';
  if (/JWT|auth required/i.test(msg)) return 'Your session expired. Please sign in again.';
  if (/not a member|not allowed|not available|not found/i.test(msg)) return 'That isn’t available any more.';
  return msg;
}
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string;
  avatar: unknown;
  companion: unknown;
}
export type Relationship = 'self' | 'friend' | 'requested' | 'incoming' | 'none';
export interface SearchResult extends PublicProfile {
  relationship: Relationship;
}
export interface FriendEntry extends PublicProfile {
  plot_id: number | null;
  status: 'focusing' | 'break' | 'available' | null;
  last_seen: string | null;
  muted: boolean;
  can_message: boolean;
}
export interface ProfileView extends PublicProfile {
  relationship: Relationship;
  request_id: string | null;
  muted: boolean;
  full: boolean;
  bio: string | null;
  /** whole hours studied (replaced level, migration 0025) */
  study_hours: number | null;
  week_minutes: number | null;
  member_since: string | null;
  house_visible: boolean;
  showcased: boolean;
  can_message: boolean;
  can_request: boolean;
  achievements: string[] | null;
}

/* ───────── friends & profiles ───────── */
export const friends = {
  async search(q: string): Promise<SearchResult[]> {
    const { client } = sb();
    const term = q.trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '');
    if (term.length < 3) return [];
    return check(await client.rpc('search_users', { p_query: term })) as SearchResult[];
  },
  async request(userId: string) {
    const { client } = sb();
    check(await client.rpc('send_friend_request', { p_to: userId }));
  },
  async requests() {
    const { client, me } = sb();
    const data = check(
      await client
        .from('friend_requests')
        .select('id, from_user, to_user, status, created_at, from:profiles!friend_requests_from_user_fkey(id,username,display_name,avatar), to:profiles!friend_requests_to_user_fkey(id,username,display_name,avatar)')
        .eq('status', 'pending')
        .or(`from_user.eq.${me},to_user.eq.${me}`)
        .order('created_at', { ascending: false }),
    );
    return (data ?? []) as unknown as Array<{ id: string; from_user: string; to_user: string; created_at: string; from: PublicProfile | null; to: PublicProfile | null }>;
  },
  async respond(requestId: string, accept: boolean) {
    const { client } = sb();
    check(await client.rpc('respond_friend_request', { p_request: requestId, p_accept: accept }));
  },
  async cancel(requestId: string) {
    const { client } = sb();
    check(await client.from('friend_requests').delete().eq('id', requestId));
  },
  async list(): Promise<FriendEntry[]> {
    const { client } = sb();
    return check(await client.rpc('list_friends')) as FriendEntry[];
  },
  async remove(userId: string) {
    const { client } = sb();
    check(await client.rpc('remove_friend', { p_friend: userId }));
  },
  async block(userId: string) {
    const { client } = sb();
    check(await client.rpc('block_user', { p_user: userId }));
  },
  async unblock(userId: string) {
    const { client } = sb();
    check(await client.rpc('unblock_user', { p_user: userId }));
  },
  async mute(userId: string, mute: boolean) {
    const { client } = sb();
    check(await client.rpc('mute_user', { p_user: userId, p_mute: mute }));
  },
  /** People I blocked (kept for Settings). */
  async blocked() {
    const list = await friends.blockedAndMuted();
    return list.filter((x) => x.blocked).map((x) => ({ blocked: x.id, profile: { id: x.id, username: x.username, display_name: x.display_name, avatar: null, companion: null } as PublicProfile }));
  },
  async blockedAndMuted(): Promise<Array<{ id: string; username: string; display_name: string; blocked: boolean; muted: boolean }>> {
    const { client } = sb();
    return check(await client.rpc('list_blocked_and_muted')) as Array<{ id: string; username: string; display_name: string; blocked: boolean; muted: boolean }>;
  },
  async profile(userId: string): Promise<ProfileView | null> {
    const { client } = sb();
    return (check(await client.rpc('get_profile', { p_user: userId })) as ProfileView | null) ?? null;
  },
  async visitHouse(userId: string): Promise<{ layout: HouseLayout; display_name: string } | null> {
    const { client } = sb();
    const data = check(await client.rpc('get_visitable_house', { p_user: userId }));
    return (data as { layout: HouseLayout; display_name: string } | null) ?? null;
  },
  async reactHouse(userId: string, reaction: string) {
    const { client } = sb();
    check(await client.rpc('react_to_house', { p_owner: userId, p_reaction: reaction === 'heart' ? 'love' : reaction }));
  },
};

export type ReportTarget = { type: 'user' | 'post' | 'house' | 'room' | 'message' | 'club' | 'event' | 'project'; id: string; userId?: string };
export async function report(target: ReportTarget, reason: string, details: string) {
  const { client } = sb();
  check(await client.rpc('submit_report', { p_target_type: target.type, p_target_id: target.id, p_target_user: target.userId ?? null, p_reason: reason, p_details: details.slice(0, 1000) }));
}

/* ───────── study rooms ───────── */
export interface StudyRoom {
  id: string;
  name: string;
  environment: string;
  owner: string | null;
  is_public: boolean;
  created_at: string;
  age_group?: string | null;
  focus_min?: number;
  break_min?: number;
  chat_enabled?: boolean;
  max_members?: number;
  subject?: string;
  access?: RoomAccess;
  ambience?: string;
  /** shared café light chosen by the host (migration 0019); 'auto' follows each person's clock */
  lighting?: RoomLighting;
}
export type RoomLighting = 'auto' | 'day' | 'golden' | 'night' | 'rain';
export type RoomAccess = 'invite' | 'friends' | 'public';
export interface RoomSession {
  id: string;
  room_id: string;
  started_at: string;
  duration_min: number;
  focus_min: number | null;
  break_min: number;
  cycles: number;
  ended_at: string | null;
  started_by: string;
  paused_at?: string | null;
  paused_sec?: number;
}
export interface LobbyRoom {
  id: string;
  name: string;
  environment: string;
  is_public: boolean;
  owner_name: string | null;
  mine: boolean;
  invited_by: string | null;
  member_count: number;
  here_now: number;
  friends_here: number;
  focus_min: number;
  break_min: number;
  chat_enabled: boolean;
  session_id: string | null;
  session_started_at: string | null;
  session_focus: number | null;
  session_break: number | null;
  session_cycles: number | null;
  session_duration: number | null;
  subject?: string;
  access?: RoomAccess;
  max_members?: number;
  /** a friends-only or public room I can walk into without an invite */
  open_to_me?: boolean;
  session_paused_at?: string | null;
  session_paused_sec?: number | null;
}
export interface RoomSettings {
  name: string;
  environment: string;
  focus: number;
  break: number;
  subject?: string;
  access?: RoomAccess;
  capacity?: number;
  ambience?: string;
}
export interface RoomPerson {
  user_id: string;
  display_name: string;
  username: string | null;
  avatar: unknown;
  companion: unknown;
  status: 'focusing' | 'break' | 'available' | 'away';
  role: string;
  here: boolean;
}
export interface SessionSummaryRow {
  user_id: string;
  display_name: string;
  avatar: unknown;
  companion: unknown;
  minutes: number;
  is_me: boolean;
}

export const rooms = {
  async mine(): Promise<StudyRoom[]> {
    const { client } = sb();
    return check(await client.rpc('list_my_rooms')) as StudyRoom[];
  },
  async publicSpaces(): Promise<StudyRoom[]> {
    const { client } = sb();
    return check(await client.from('study_rooms').select('*').eq('is_public', true).order('name')) as StudyRoom[];
  },
  async lobby(): Promise<LobbyRoom[]> {
    const { client } = sb();
    return check(await client.rpc('room_lobby')) as LobbyRoom[];
  },
  async get(id: string) {
    const { client } = sb();
    const room = check(await client.from('study_rooms').select('*').eq('id', id).maybeSingle()) as StudyRoom | null;
    const session = check(await client.from('study_room_sessions').select('*').eq('room_id', id).order('started_at', { ascending: false }).limit(1).maybeSingle()) as RoomSession | null;
    return { room, session };
  },
  async people(id: string): Promise<RoomPerson[]> {
    const { client } = sb();
    return check(await client.rpc('room_people', { p_room: id })) as RoomPerson[];
  },
  async create(r: RoomSettings) {
    const { client } = sb();
    return check(
      await client.rpc('create_study_room', {
        p_name: r.name.slice(0, 40),
        p_environment: r.environment,
        p_focus: r.focus,
        p_break: r.break,
        p_subject: (r.subject ?? '').slice(0, 40),
        p_access: r.access ?? 'invite',
        p_capacity: r.capacity ?? 8,
        p_ambience: r.ambience ?? null,
      }),
    ) as string;
  },
  async setLighting(id: string, lighting: RoomLighting) {
    const { client } = sb();
    check(await client.rpc('set_room_lighting', { p_room: id, p_lighting: lighting }));
  },
  async update(id: string, patch: Partial<RoomSettings> & { chat?: boolean }) {
    const { client } = sb();
    check(
      await client.rpc('update_room', {
        p_room: id,
        p_name: patch.name ?? null,
        p_environment: patch.environment ?? null,
        p_focus: patch.focus ?? null,
        p_break: patch.break ?? null,
        p_chat: patch.chat ?? null,
        p_subject: patch.subject ?? null,
        p_access: patch.access ?? null,
        p_capacity: patch.capacity ?? null,
        p_ambience: patch.ambience ?? null,
      }),
    );
  },
  async joinOpen(roomId: string) {
    const { client } = sb();
    return check(await client.rpc('join_open_room', { p_room: roomId })) as string;
  },
  /** Reserve a chair (null = first free one). The server refuses a taken chair. */
  async claimSeat(roomId: string, seat: number | null) {
    const { client } = sb();
    return check(await client.rpc('claim_seat', { p_room: roomId, p_seat: seat })) as number;
  },
  async releaseSeat(roomId: string) {
    const { client } = sb();
    check(await client.rpc('release_seat', { p_room: roomId }));
  },
  async seatMap(roomId: string) {
    const { client } = sb();
    return check(await client.rpc('room_seat_map', { p_room: roomId })) as Array<{ seat: number; user_id: string }>;
  },
  async pause(roomId: string) {
    const { client } = sb();
    return check(await client.rpc('pause_room_timer', { p_room: roomId }).single()) as RoomSession;
  },
  async resume(roomId: string) {
    const { client } = sb();
    return check(await client.rpc('resume_room_timer', { p_room: roomId }).single()) as RoomSession;
  },
  async invite(roomId: string, hours: number, maxUses: number) {
    const { client } = sb();
    return check(await client.rpc('create_room_invite', { p_room: roomId, p_hours: hours, p_max_uses: maxUses })) as string;
  },
  async inviteFriend(roomId: string, friendId: string) {
    const { client } = sb();
    check(await client.rpc('invite_friend_to_room', { p_room: roomId, p_friend: friendId }));
  },
  async respondInvite(roomId: string, accept: boolean) {
    const { client } = sb();
    return check(await client.rpc('respond_room_invite', { p_room: roomId, p_accept: accept })) as string | null;
  },
  async invites(roomId: string) {
    const { client } = sb();
    return check(await client.from('invitation_links').select('id, expires_at, revoked, uses, max_uses, created_at').eq('room_id', roomId).order('created_at', { ascending: false })) as Array<{
      id: string;
      expires_at: string;
      revoked: boolean;
      uses: number;
      max_uses: number;
    }>;
  },
  async revoke(inviteId: string) {
    const { client } = sb();
    check(await client.from('invitation_links').update({ revoked: true }).eq('id', inviteId));
  },
  async join(token: string) {
    const { client } = sb();
    return check(await client.rpc('join_room_with_invite', { p_token: token })) as string;
  },
  async joinPublic(roomId: string) {
    const { client } = sb();
    check(await client.rpc('join_public_space', { p_room: roomId }));
  },
  /** Leave without penalty; returns the reward earned so far (if a session was running). */
  async leave(roomId: string): Promise<{ minutes: number; points: number } | null> {
    const { client } = sb();
    return check(await client.rpc('leave_room', { p_room: roomId })) as { minutes: number; points: number } | null;
  },
  async removeMember(roomId: string, userId: string) {
    const { client } = sb();
    check(await client.rpc('remove_room_member', { p_room: roomId, p_user: userId }));
  },
  async startTimer(roomId: string, focus: number, brk: number, cycles: number) {
    const { client } = sb();
    return check(await client.rpc('start_room_timer', { p_room: roomId, p_focus: focus, p_break: brk, p_cycles: cycles })) as RoomSession;
  },
  async startSynced(roomId: string, minutes: number) {
    return rooms.startTimer(roomId, minutes, 0, 1);
  },
  async endSession(roomId: string) {
    const { client } = sb();
    check(await client.rpc('end_room_session', { p_room: roomId }));
  },
  async heartbeat(roomId: string, status: string) {
    const { client } = sb();
    return check(await client.rpc('room_heartbeat', { p_room: roomId, p_status: status })) as { session: string | null; focus_seconds?: number; phase?: string };
  },
  async claim(sessionId: string) {
    const { client } = sb();
    return check(await client.rpc('claim_room_reward', { p_session: sessionId })) as { minutes: number; points: number; xp?: number; already?: boolean; wallet?: { points: number; xp: number } };
  },
  async summary(sessionId: string): Promise<SessionSummaryRow[]> {
    const { client } = sb();
    return check(await client.rpc('room_session_summary', { p_session: sessionId })) as SessionSummaryRow[];
  },
  async openChat(roomId: string) {
    const { client } = sb();
    return check(await client.rpc('open_room_chat', { p_room: roomId })) as string;
  },
  async serverNow(): Promise<number> {
    const { client } = sb();
    const t0 = Date.now();
    const data = check(await client.rpc('server_now')) as string;
    const t1 = Date.now();
    return new Date(data).getTime() + (t1 - t0) / 2 - t1; // clock offset (server - local)
  },
  /** Realtime topic: private rooms share one; public spaces are split by age group (RLS-enforced). */
  channel(room: Pick<StudyRoom, 'id' | 'is_public'>, ageGroup: 'teen' | 'adult'): RealtimeChannel {
    const { client, me } = sb();
    const topic = room.is_public ? `room:${room.id}:${ageGroup}` : `room:${room.id}`;
    return client.channel(topic, { config: { private: true, presence: { key: me }, broadcast: { self: true } } });
  },
};

/* ───────── community ───────── */
export interface Channel {
  id: string;
  slug: string;
  name: string;
  description: string;
  read_only: boolean;
  min_age_group: string | null;
  /** false for older corners kept readable outside the main list (migration 0022) */
  featured?: boolean;
  sort?: number;
}
export interface Post {
  id: string;
  channel_id: string;
  channel_slug: string;
  channel_name: string;
  author: string;
  author_name: string;
  author_username: string | null;
  author_avatar: unknown;
  body: string;
  kind: 'post' | 'showcase' | 'achievement';
  attachment: { house?: HouseLayout; achievement?: string; prompt?: string } | null;
  pinned: boolean;
  created_at: string;
  reply_count: number;
  reactions: Record<string, number>;
  my_reactions: string[];
}
export const PAGE_SIZE = 15;

export const community = {
  async channels(): Promise<Channel[]> {
    const { client } = sb();
    return check(await client.from('community_channels').select('*').order('sort')) as Channel[];
  },
  /** One page of posts (or replies when `parentId` is set). Pass the last item's created_at as `before`. */
  async feed(opts: { channelId?: string | null; scope?: 'all' | 'friends' | 'mine'; before?: string | null; search?: string; parentId?: string | null; limit?: number }): Promise<Post[]> {
    const { client } = sb();
    return check(
      await client.rpc('feed_posts', {
        p_channel: opts.channelId ?? null,
        p_scope: opts.scope ?? 'all',
        p_before: opts.before ?? null,
        p_limit: opts.limit ?? PAGE_SIZE,
        p_search: opts.search?.trim() || null,
        p_parent: opts.parentId ?? null,
      }),
    ) as Post[];
  },
  async create(channelId: string, body: string, opts?: { parentId?: string; kind?: Post['kind']; attachment?: Post['attachment'] }) {
    const { client } = sb();
    return check(await client.rpc('create_post', { p_channel: channelId, p_body: body, p_parent: opts?.parentId ?? null, p_kind: opts?.kind ?? 'post', p_attachment: opts?.attachment ?? null })) as string;
  },
  async react(postId: string, reaction: string) {
    const { client } = sb();
    check(await client.rpc('toggle_post_reaction', { p_post: postId, p_reaction: reaction }));
  },
  async remove(postId: string) {
    const { client, me } = sb();
    check(await client.from('community_posts').update({ hidden: true }).eq('id', postId).eq('author', me));
  },
  /** Live updates for a channel (or every channel). RLS decides which rows arrive. */
  subscribe(channelId: string | null, onChange: () => void) {
    if (!supabase) return () => undefined;
    const ch = supabase
      .channel(`posts:${channelId ?? 'all'}:${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_posts', ...(channelId ? { filter: `channel_id=eq.${channelId}` } : {}) }, onChange)
      .subscribe();
    return () => {
      void supabase?.removeChannel(ch);
    };
  },
};

/**
 * Official StudyLand starters: welcome notes, guides, announcements, prompts and polls,
 * published by the team (never under a user account). Counts are real: answers are posts
 * that reference the prompt, poll results are real votes, both from the reader's age group.
 */
export interface Starter {
  id: string;
  channel_slug: string;
  kind: 'welcome' | 'announcement' | 'guide' | 'prompt' | 'poll';
  title: string;
  body: string;
  poll_options: string[] | null;
  pinned: boolean;
  sort: number;
  answers: number;
  poll_counts: Record<string, number> | null;
  my_vote: number | null;
}
export const starters = {
  async list(): Promise<Starter[]> {
    const { client } = sb();
    return check(await client.rpc('community_starters_feed')) as Starter[];
  },
  async vote(id: string, option: number) {
    const { client } = sb();
    check(await client.rpc('vote_starter_poll', { p_starter: id, p_option: option }));
  },
};

/* ───────── moderation ───────── */
export type ModAction =
  | 'hide_post'
  | 'restore_post'
  | 'pin_post'
  | 'unpin_post'
  | 'hide_message'
  | 'restore_message'
  | 'warn_user'
  | 'suspend_user_1d'
  | 'suspend_user'
  | 'suspend_user_30d'
  | 'lift_suspension'
  | 'hide_club'
  | 'restore_club'
  | 'cancel_event'
  | 'dismiss';
export interface QueueItem {
  report_id: string;
  target_type: string;
  target_id: string;
  target_user: string | null;
  target_name: string | null;
  target_username: string | null;
  reasons: string[];
  reporters: number;
  details: string | null;
  content: string | null;
  content_hidden: boolean | null;
  suspended_until: string | null;
  first_at: string;
}
export const moderation = {
  async queue(): Promise<QueueItem[]> {
    const { client } = sb();
    return check(await client.rpc('moderation_queue')) as QueueItem[];
  },
  async act(reportId: string | null, action: ModAction, targetId: string | null, note: string) {
    const { client } = sb();
    check(await client.rpc('moderate', { p_report: reportId, p_action: action, p_target: targetId, p_note: note.slice(0, 500) }));
  },
  async log() {
    const { client } = sb();
    return check(await client.from('moderation_actions').select('*').order('created_at', { ascending: false }).limit(50)) as Array<{ id: string; action: string; note: string; target: string | null; created_at: string }>;
  },
};

/* ───────── showcase ───────── */
export interface ShowcaseEntry {
  user_id: string;
  display_name: string;
  username?: string | null;
  title?: string;
  layout: HouseLayout;
  score: number;
  reactions: number;
  my_reaction?: string | null;
  is_friend?: boolean;
  updated_at: string;
  avatar: unknown;
}
export const showcase = {
  async publish(layout: HouseLayout, title: string) {
    const { client } = sb();
    check(await client.rpc('publish_house_share', { p_layout: layout, p_title: title.slice(0, 60) }));
  },
  async unpublish() {
    const { client, me } = sb();
    check(await client.from('public_house_shares').delete().eq('user_id', me));
  },
  async list(sort: 'biggest' | 'favorites' | 'newest', offset = 0, friendsOnly = false): Promise<ShowcaseEntry[]> {
    const { client } = sb();
    return check(await client.rpc('list_showcase', { p_sort: sort, p_offset: offset, p_friends: friendsOnly })) as ShowcaseEntry[];
  },
  async ranking(): Promise<Array<{ user_id: string; display_name: string; points: number; avatar: unknown }>> {
    const { client } = sb();
    return check(await client.rpc('weekly_balanced_ranking')) as Array<{ user_id: string; display_name: string; points: number; avatar: unknown }>;
  },
};
