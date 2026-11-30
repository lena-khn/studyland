/**
 * Social features (friends, study rooms, community, showcase). All of these
 * require StudyLand Cloud (Supabase) and a signed-in account. Row-level
 * security and SECURITY DEFINER functions in supabase/migrations enforce
 * privacy, blocking, age rules, rate limits and moderation on the server.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import type { HouseLayout } from '@/engine/types';

export class CloudError extends Error {}

function sb() {
  if (!supabase) throw new CloudError('StudyLand Cloud is not configured on this site.');
  const user = useAuth.getState().user;
  if (!user) throw new CloudError('Please sign in to use this feature.');
  return { client: supabase, me: user.id };
}
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new CloudError(friendly(res.error.message));
  return res.data;
}
function friendly(msg: string) {
  if (/rate/i.test(msg)) return 'Slow down a little — please wait a moment before trying again.';
  if (/blocked/i.test(msg)) return 'This action isn’t available.';
  if (/expired/i.test(msg)) return 'This invitation has expired.';
  if (/revoked|invalid/i.test(msg)) return 'This invitation is no longer valid.';
  if (/age|minor/i.test(msg)) return 'This area isn’t available for your account’s age group.';
  if (/content/i.test(msg)) return 'Your message couldn’t be posted. Please remove contact details, links or unkind words.';
  if (/JWT|auth/i.test(msg)) return 'Your session expired. Please sign in again.';
  return msg;
}

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string;
  avatar: unknown;
  companion: unknown;
}

/* ───────── friends ───────── */
export const friends = {
  async search(q: string): Promise<PublicProfile[]> {
    const { client } = sb();
    const term = q.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (term.length < 3) return [];
    return check(await client.rpc('search_users', { p_query: term })) as PublicProfile[];
  },
  async request(userId: string) {
    const { client } = sb();
    check(await client.rpc('send_friend_request', { p_to: userId }));
  },
  async requests() {
    const { client, me } = sb();
    const data = check(await client.from('friend_requests').select('id, from_user, to_user, status, created_at, from:profiles!friend_requests_from_user_fkey(id,username,display_name,avatar), to:profiles!friend_requests_to_user_fkey(id,username,display_name,avatar)').eq('status', 'pending').or(`from_user.eq.${me},to_user.eq.${me}`));
    return (data ?? []) as unknown as Array<{ id: string; from_user: string; to_user: string; created_at: string; from: PublicProfile; to: PublicProfile }>;
  },
  async respond(requestId: string, accept: boolean) {
    const { client } = sb();
    check(await client.rpc('respond_friend_request', { p_request: requestId, p_accept: accept }));
  },
  async cancel(requestId: string) {
    const { client } = sb();
    check(await client.from('friend_requests').delete().eq('id', requestId));
  },
  async list(): Promise<PublicProfile[]> {
    const { client } = sb();
    return check(await client.rpc('list_friends')) as PublicProfile[];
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
    const { client, me } = sb();
    check(await client.from('blocked_users').delete().eq('blocker', me).eq('blocked', userId));
  },
  async blocked() {
    const { client, me } = sb();
    return check(await client.from('blocked_users').select('blocked, created_at, profile:profiles!blocked_users_blocked_fkey(id,username,display_name)').eq('blocker', me)) as unknown as Array<{ blocked: string; profile: PublicProfile }>;
  },
  async visitHouse(userId: string): Promise<{ layout: HouseLayout; display_name: string } | null> {
    const { client } = sb();
    const data = check(await client.rpc('get_visitable_house', { p_user: userId }));
    return (data as { layout: HouseLayout; display_name: string } | null) ?? null;
  },
  async reactHouse(userId: string, reaction: string) {
    const { client } = sb();
    check(await client.rpc('react_to_house', { p_owner: userId, p_reaction: reaction }));
  },
};

export async function report(target: { type: 'user' | 'post' | 'house' | 'room'; id: string; userId?: string }, reason: string, details: string) {
  const { client } = sb();
  check(await client.rpc('submit_report', { p_target_type: target.type, p_target_id: target.id, p_target_user: target.userId ?? null, p_reason: reason, p_details: details.slice(0, 1000) }));
}

/* ───────── study rooms ───────── */
export interface StudyRoom {
  id: string;
  name: string;
  environment: string;
  owner: string;
  is_public: boolean;
  created_at: string;
}
export interface RoomSession {
  id: string;
  room_id: string;
  started_at: string;
  duration_min: number;
  started_by: string;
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
  async get(id: string) {
    const { client } = sb();
    const room = check(await client.from('study_rooms').select('*').eq('id', id).maybeSingle()) as StudyRoom | null;
    const members = check(await client.from('study_room_members').select('user_id, role, profile:profiles(id,username,display_name,avatar)').eq('room_id', id)) as unknown as Array<{ user_id: string; role: string; profile: PublicProfile }>;
    const session = check(await client.from('study_room_sessions').select('*').eq('room_id', id).order('started_at', { ascending: false }).limit(1).maybeSingle()) as RoomSession | null;
    return { room, members, session };
  },
  async create(name: string, environment: string) {
    const { client } = sb();
    return check(await client.rpc('create_study_room', { p_name: name.slice(0, 40), p_environment: environment })) as string;
  },
  async invite(roomId: string, hours: number, maxUses: number) {
    const { client } = sb();
    return check(await client.rpc('create_room_invite', { p_room: roomId, p_hours: hours, p_max_uses: maxUses })) as string;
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
  async leave(roomId: string) {
    const { client, me } = sb();
    check(await client.from('study_room_members').delete().eq('room_id', roomId).eq('user_id', me));
  },
  async removeMember(roomId: string, userId: string) {
    const { client } = sb();
    check(await client.rpc('remove_room_member', { p_room: roomId, p_user: userId }));
  },
  async startSynced(roomId: string, minutes: number) {
    const { client } = sb();
    return check(await client.rpc('start_room_session', { p_room: roomId, p_minutes: minutes })) as RoomSession;
  },
  async serverNow(): Promise<number> {
    const { client } = sb();
    const t0 = Date.now();
    const data = check(await client.rpc('server_now')) as string;
    const t1 = Date.now();
    return new Date(data).getTime() + (t1 - t0) / 2 - t1; // clock offset (server - local)
  },
  channel(roomId: string): RealtimeChannel {
    const { client, me } = sb();
    return client.channel(`room:${roomId}`, { config: { private: true, presence: { key: me }, broadcast: { self: true } } });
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
}
export interface Post {
  id: string;
  channel_id: string;
  author: string;
  body: string;
  kind: 'post' | 'showcase' | 'achievement';
  parent_id: string | null;
  pinned: boolean;
  hidden: boolean;
  created_at: string;
  attachment: { house?: HouseLayout; achievement?: string } | null;
  profile?: { username: string; display_name: string; avatar: unknown };
  reactions?: Array<{ reaction: string; user_id: string }>;
  reply_count?: number;
}

export const community = {
  async channels(): Promise<Channel[]> {
    const { client } = sb();
    return check(await client.from('community_channels').select('*').order('sort')) as Channel[];
  },
  async posts(channelId: string, search?: string, parentId?: string | null): Promise<Post[]> {
    const { client } = sb();
    let q = client
      .from('community_posts')
      .select('*, profile:profiles(username,display_name,avatar), reactions:post_reactions(reaction,user_id)')
      .eq('channel_id', channelId)
      .eq('hidden', false)
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: parentId ? true : false })
      .limit(50);
    q = parentId ? q.eq('parent_id', parentId) : q.is('parent_id', null);
    if (search?.trim()) q = q.ilike('body', `%${search.trim().replace(/[%_]/g, '')}%`);
    return check(await q) as Post[];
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
  subscribe(channelId: string, onChange: () => void) {
    if (!supabase) return () => undefined;
    const ch = supabase
      .channel(`posts:${channelId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_posts', filter: `channel_id=eq.${channelId}` }, onChange)
      .subscribe();
    return () => {
      supabase?.removeChannel(ch);
    };
  },
};

/* ───────── moderation ───────── */
export const moderation = {
  async queue() {
    const { client } = sb();
    return check(await client.from('reports').select('*').eq('status', 'open').order('created_at')) as Array<{
      id: string;
      target_type: string;
      target_id: string;
      target_user: string | null;
      reason: string;
      details: string;
      created_at: string;
    }>;
  },
  async act(reportId: string | null, action: 'hide_post' | 'restore_post' | 'pin_post' | 'unpin_post' | 'warn_user' | 'suspend_user' | 'dismiss', targetId: string | null, note: string) {
    const { client } = sb();
    check(await client.rpc('moderate', { p_report: reportId, p_action: action, p_target: targetId, p_note: note.slice(0, 500) }));
  },
  async log() {
    const { client } = sb();
    return check(await client.from('moderation_actions').select('*').order('created_at', { ascending: false }).limit(50)) as Array<{ id: string; action: string; note: string; created_at: string }>;
  },
};

/* ───────── showcase ───────── */
export interface ShowcaseEntry {
  user_id: string;
  display_name: string;
  layout: HouseLayout;
  score: number;
  reactions: number;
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
  async list(sort: 'biggest' | 'favorites' | 'newest'): Promise<ShowcaseEntry[]> {
    const { client } = sb();
    return check(await client.rpc('list_showcase', { p_sort: sort })) as ShowcaseEntry[];
  },
  async ranking(): Promise<Array<{ user_id: string; display_name: string; points: number; avatar: unknown }>> {
    const { client } = sb();
    return check(await client.rpc('weekly_balanced_ranking')) as Array<{ user_id: string; display_name: string; points: number; avatar: unknown }>;
  },
};
