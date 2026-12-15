/** Shared homes (migration 0029). The database decides everything; this only asks and translates. */
import { CloudError, friendly, sb } from './social';
import type { SharedItem } from '@/game/sharedHome';

export interface HomeMember {
  id: string;
  name: string;
  avatar: unknown;
  companion: unknown;
  slot: number;
  /** minutes studied since moving in, and this week */
  total: number;
  week: number;
}
export interface HomeLogEntry {
  who: string | null;
  action: 'opened' | 'joined' | 'left' | 'removed' | 'placed' | 'moved' | 'took' | 'goal' | 'owner' | 'renamed';
  detail: string | null;
  at: string;
}
export interface SharedHome {
  id: string;
  name: string;
  owner: string;
  goal_min: number;
  can_invite: boolean;
  members: HomeMember[];
  invited: Array<{ id: string; name: string }>;
  items: SharedItem[];
  log: HomeLogEntry[];
}
export interface MyHomes {
  homes: Array<{ id: string; name: string; mine: boolean; members: number }>;
  invites: Array<{ id: string; name: string; from: string }>;
}

const MESSAGES: Array<[RegExp, string]> = [
  [/spot taken/, 'Something is already there. Maybe a friend was quicker.'],
  [/not your room/, 'That bedroom belongs to someone else. The living room and garden are everyone’s.'],
  [/not your item/, 'Only the person who bought this can take it away.'],
  [/indoors only/, 'That piece belongs indoors.'],
  [/outdoors only/, 'That piece belongs in the garden.'],
  [/does not fit/, 'It doesn’t fit there.'],
  [/insufficient points/, 'You don’t have enough Study Points for that yet.'],
  [/level requirement/, 'That piece opens with more hours studied.'],
  [/friends only/, 'You can invite people from your friends list.'],
  [/no invitation/, 'That invitation isn’t open any more.'],
];

/** "plus required" is kept as its own error, so the screen can show what Plus adds instead of a message. */
export class NeedsPlus extends CloudError {}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { client } = sb();
  const { data, error } = await client.rpc(fn, args);
  if (error) {
    if (/plus required/.test(error.message)) throw new NeedsPlus('This is part of StudyLand Plus.');
    throw new CloudError(MESSAGES.find(([re]) => re.test(error.message))?.[1] ?? friendly(error.message));
  }
  return data as T;
}

export const sharedHomes = {
  mine: () => rpc<MyHomes>('my_shared_homes'),
  get: (id: string) => rpc<SharedHome>('shared_home_state', { p_home: id }),
  open: (name: string) => rpc<string>('create_shared_home', { p_name: name }),
  invite: (id: string, user: string) => rpc<void>('invite_to_shared_home', { p_home: id, p_user: user }),
  respond: (id: string, accept: boolean) => rpc<void>('respond_shared_home', { p_home: id, p_accept: accept }),
  leave: (id: string) => rpc<void>('leave_shared_home', { p_home: id }),
  remove: (id: string, user: string) => rpc<void>('remove_from_shared_home', { p_home: id, p_user: user }),
  update: (id: string, p: { name?: string; goal?: number }) => rpc<void>('update_shared_home', { p_home: id, p_name: p.name ?? null, p_goal: p.goal ?? null }),
  place: (id: string, i: Omit<SharedItem, 'by'>) => rpc<void>('place_shared_item', { p_home: id, p_id: i.id, p_item: i.item, p_x: i.x, p_y: i.y, p_rot: i.rot, p_color: i.color }),
  move: (i: Pick<SharedItem, 'id' | 'x' | 'y' | 'rot'>) => rpc<void>('move_shared_item', { p_item: i.id, p_x: i.x, p_y: i.y, p_rot: i.rot }),
  take: (itemId: string) => rpc<void>('take_shared_item', { p_item: itemId }),
};
