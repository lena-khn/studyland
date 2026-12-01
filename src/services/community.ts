/**
 * Messaging, presence, notifications, gifts, clubs, building projects and events.
 * Server functions live in supabase/migrations/0009–0013 and enforce every rule.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { check, sb } from './social';

/* ───────── messages ───────── */
export interface Message {
  id: string;
  conversation_id: string;
  sender: string;
  client_id: string;
  body: string;
  hidden: boolean;
  deleted: boolean;
  created_at: string;
}
export interface ConversationSummary {
  id: string;
  other_id: string;
  other_username: string | null;
  other_name: string;
  other_avatar: unknown;
  last_body: string | null;
  last_at: string;
  last_sender: string | null;
  unread: number;
  can_send: boolean;
  muted: boolean;
}
export const MESSAGE_PAGE = 30;

export const messages = {
  async conversations(): Promise<ConversationSummary[]> {
    const { client } = sb();
    return check(await client.rpc('list_conversations')) as ConversationSummary[];
  },
  async unreadCount(): Promise<number> {
    const { client } = sb();
    return (check(await client.rpc('unread_message_count')) as number) ?? 0;
  },
  async openDirect(userId: string): Promise<string> {
    const { client } = sb();
    return check(await client.rpc('open_direct_conversation', { p_user: userId })) as string;
  },
  /** Newest-first page; pass the oldest loaded message's created_at to go further back. */
  async page(conversationId: string, before?: string | null): Promise<Message[]> {
    const { client } = sb();
    let q = client.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(MESSAGE_PAGE);
    if (before) q = q.lt('created_at', before);
    return check(await q) as Message[];
  },
  /** Messages newer than `after` (used to catch up after a reconnect). */
  async since(conversationId: string, after: string): Promise<Message[]> {
    const { client } = sb();
    return check(await client.from('messages').select('*').eq('conversation_id', conversationId).gt('created_at', after).order('created_at').limit(200)) as Message[];
  },
  async send(conversationId: string, body: string, clientId: string): Promise<Message> {
    const { client } = sb();
    return check(await client.rpc('send_message', { p_conversation: conversationId, p_body: body, p_client_id: clientId })) as Message;
  },
  async remove(messageId: string) {
    const { client } = sb();
    check(await client.rpc('delete_message', { p_message: messageId }));
  },
  async markRead(conversationId: string) {
    const { client } = sb();
    check(await client.rpc('mark_conversation_read', { p_conversation: conversationId }));
  },
  /** Live inserts/updates for one conversation. RLS (and mutes/blocks) decide what arrives. */
  subscribe(conversationId: string, onRow: (m: Message) => void, onStatus?: (s: 'live' | 'lost') => void): () => void {
    if (!supabase) return () => undefined;
    const ch: RealtimeChannel = supabase
      .channel(`msgs:${conversationId}:${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (p) => onRow(p.new as Message))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (p) => onRow(p.new as Message))
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') onStatus?.('live');
        else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') onStatus?.('lost');
      });
    return () => {
      void supabase?.removeChannel(ch);
    };
  },
};

/* ───────── presence (friends-visible online status) ───────── */
export const presence = {
  async heartbeat(status: 'focusing' | 'break' | 'available', place: string | null) {
    const { client } = sb();
    check(await client.rpc('heartbeat', { p_status: status, p_place: place }));
  },
  async offline() {
    const { client } = sb();
    check(await client.rpc('go_offline'));
  },
};

/* ───────── server notifications ───────── */
export interface ServerNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
}
export const notifications = {
  async unread(): Promise<ServerNotification[]> {
    const { client } = sb();
    return check(await client.from('notifications').select('id, type, title, body, link, read, created_at').eq('read', false).order('created_at', { ascending: false }).limit(50)) as ServerNotification[];
  },
  async markRead(ids: string[]) {
    if (!ids.length) return;
    const { client } = sb();
    check(await client.from('notifications').update({ read: true }).in('id', ids));
  },
  subscribe(userId: string, onRow: (n: ServerNotification) => void, onReconnect: () => void): () => void {
    if (!supabase) return () => undefined;
    let first = true;
    const ch = supabase
      .channel(`notes:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => onRow(p.new as ServerNotification))
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          if (!first) onReconnect();
          first = false;
        }
      });
    return () => {
      void supabase?.removeChannel(ch);
    };
  },
};

/* ───────── gifts & wishlists ───────── */
export interface GiftAllowance {
  gifts_left: number;
  points_left: number;
  items_left: number;
  item_value_left: number;
  giftable_balance: number;
  min: number;
  max: number;
  level_ok: boolean;
}
export interface GiftRecord {
  id: string;
  direction: 'sent' | 'received';
  other_id: string;
  other_name: string | null;
  kind: 'points' | 'item';
  points: number;
  item_id: string | null;
  quantity: number;
  note: string;
  created_at: string;
}
export const gifts = {
  async allowance(): Promise<GiftAllowance> {
    const { client } = sb();
    return check(await client.rpc('my_gift_allowance')) as GiftAllowance;
  },
  /** `requestId` must be generated once per gift attempt and reused on retry. */
  async sendPoints(to: string, amount: number, requestId: string, note: string) {
    const { client } = sb();
    return check(await client.rpc('gift_points', { p_to: to, p_amount: amount, p_request: requestId, p_note: note })) as { gift: string; points: number; wallet: { points: number; xp: number }; duplicate?: boolean };
  },
  async sendItem(to: string, itemId: string, qty: number, requestId: string, note: string) {
    const { client } = sb();
    return check(await client.rpc('gift_item', { p_to: to, p_item: itemId, p_qty: qty, p_request: requestId, p_note: note })) as { gift: string; item: string; quantity: number };
  },
  async history(): Promise<GiftRecord[]> {
    const { client } = sb();
    return check(await client.rpc('list_my_gifts')) as GiftRecord[];
  },
  async wishlist(userId: string): Promise<Array<{ item_id: string; name: string; price: number; added_at: string }>> {
    const { client } = sb();
    return check(await client.rpc('get_wishlist', { p_user: userId })) as Array<{ item_id: string; name: string; price: number; added_at: string }>;
  },
  async setWish(itemId: string, on: boolean) {
    const { client } = sb();
    check(await client.rpc('set_wishlist_item', { p_item: itemId, p_on: on }));
  },
};

/* ───────── clubs & projects ───────── */
export type ClubEmblem = 'sprout' | 'book' | 'star' | 'moon' | 'flask' | 'palette' | 'music' | 'globe';
export type ClubColor = 'mint' | 'pink' | 'sky' | 'butter' | 'lav' | 'peach';
export type ProjectKind = 'flower-garden' | 'gazebo' | 'fountain' | 'library-nook' | 'lighthouse';
export interface Club {
  id: string;
  name: string;
  description: string;
  emblem: ClubEmblem;
  color: ClubColor;
  visibility: 'open' | 'invite';
  members: number;
  is_member: boolean;
  my_role: 'owner' | 'officer' | 'member' | null;
  invited: boolean;
  week_minutes: number;
  active_project: string | null;
  project_progress: number | null;
  project_goal: number | null;
  completed_projects: number;
}
export interface ClubMember {
  user_id: string;
  display_name: string;
  username: string | null;
  avatar: unknown;
  companion: unknown;
  role: 'owner' | 'officer' | 'member';
  week_minutes: number | null;
  is_friend: boolean;
}
export interface ClubProject {
  id: string;
  kind: ProjectKind;
  title: string;
  goal: number;
  progress: number;
  completed_at: string | null;
  created_at: string;
  contributors: number;
  my_points: number;
}
export const clubs = {
  async list(search = '', mine = false): Promise<Club[]> {
    const { client } = sb();
    return check(await client.rpc('list_clubs', { p_search: search || null, p_mine: mine })) as Club[];
  },
  async create(c: { name: string; description: string; emblem: ClubEmblem; color: ClubColor; visibility: 'open' | 'invite' }) {
    const { client } = sb();
    return check(await client.rpc('create_club', { p_name: c.name, p_description: c.description, p_emblem: c.emblem, p_color: c.color, p_visibility: c.visibility })) as string;
  },
  async update(id: string, c: { description?: string; emblem?: ClubEmblem; color?: ClubColor; visibility?: 'open' | 'invite' }) {
    const { client } = sb();
    check(await client.rpc('update_club', { p_club: id, p_description: c.description ?? null, p_emblem: c.emblem ?? null, p_color: c.color ?? null, p_visibility: c.visibility ?? null }));
  },
  async join(id: string) {
    const { client } = sb();
    check(await client.rpc('join_club', { p_club: id }));
  },
  async declineInvite(id: string) {
    const { client } = sb();
    check(await client.rpc('decline_club_invite', { p_club: id }));
  },
  async leave(id: string) {
    const { client } = sb();
    check(await client.rpc('leave_club', { p_club: id }));
  },
  async invite(id: string, friendId: string) {
    const { client } = sb();
    check(await client.rpc('invite_to_club', { p_club: id, p_friend: friendId }));
  },
  async manage(id: string, userId: string, action: 'remove' | 'promote' | 'demote') {
    const { client } = sb();
    check(await client.rpc('manage_club_member', { p_club: id, p_user: userId, p_action: action }));
  },
  async roster(id: string): Promise<ClubMember[]> {
    const { client } = sb();
    return check(await client.rpc('club_roster', { p_club: id })) as ClubMember[];
  },
  async openChat(id: string) {
    const { client } = sb();
    return check(await client.rpc('open_club_chat', { p_club: id })) as string;
  },
  async projects(id: string): Promise<ClubProject[]> {
    const { client } = sb();
    return check(await client.rpc('club_projects_list', { p_club: id })) as ClubProject[];
  },
  async startProject(id: string, kind: ProjectKind, title: string) {
    const { client } = sb();
    return check(await client.rpc('start_club_project', { p_club: id, p_kind: kind, p_title: title })) as string;
  },
  async contribute(projectId: string, points: number, requestId: string) {
    const { client } = sb();
    return check(await client.rpc('contribute_to_project', { p_project: projectId, p_points: points, p_request: requestId })) as {
      taken?: number;
      progress?: number;
      goal?: number;
      completed?: boolean;
      duplicate?: boolean;
      wallet: { points: number; xp: number };
    };
  },
  subscribeProjects(clubId: string, onChange: () => void) {
    if (!supabase) return () => undefined;
    const ch = supabase
      .channel(`projects:${clubId}:${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'club_projects', filter: `club_id=eq.${clubId}` }, onChange)
      .subscribe();
    return () => {
      void supabase?.removeChannel(ch);
    };
  },
};

/* ───────── events ───────── */
export type EventKind = 'study-marathon' | 'focus-sprint' | 'reading-hour' | 'garden-festival';
export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  kind: EventKind;
  club_id: string | null;
  club_name: string | null;
  starts_at: string;
  ends_at: string;
  goal_minutes: number;
  participants: number;
  joined: boolean;
  minutes: number;
  my_minutes: number;
  live: boolean;
  can_manage: boolean;
}
export const events = {
  async list(clubId?: string | null): Promise<CommunityEvent[]> {
    const { client } = sb();
    return check(await client.rpc('list_events', { p_club: clubId ?? null })) as CommunityEvent[];
  },
  async create(e: { title: string; description: string; kind: EventKind; starts: Date; ends: Date; goal: number; clubId: string | null }) {
    const { client } = sb();
    return check(
      await client.rpc('create_event', {
        p_title: e.title,
        p_description: e.description,
        p_kind: e.kind,
        p_starts: e.starts.toISOString(),
        p_ends: e.ends.toISOString(),
        p_goal: e.goal,
        p_club: e.clubId,
      }),
    ) as string;
  },
  async join(id: string, join: boolean) {
    const { client } = sb();
    check(await client.rpc('join_event', { p_event: id, p_join: join }));
  },
  async cancel(id: string) {
    const { client } = sb();
    check(await client.rpc('cancel_event', { p_event: id }));
  },
};
