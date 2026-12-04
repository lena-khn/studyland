/**
 * Neighbourhoods of the shared town (see supabase/migrations/0007 + 0008).
 *
 * The community is split into small neighbourhoods of 12 homes. Each signed-in
 * player lives in one; joining prefers a neighbourhood where friends live.
 * Houses are listed only as their owners' privacy settings allow.
 */
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import { CloudError } from './social';
import type { HouseLayout } from '@/engine/types';

export interface Neighbourhood {
  id: string;
  name: string;
  residents: number;
  friends: number;
  featured: number;
  mine: boolean;
}

export interface TownHome {
  slot: number;
  user_id: string | null;
  username: string | null;
  display_name: string | null;
  avatar: unknown;
  companion: unknown;
  layout: HouseLayout | null;
  visible: boolean;
  is_friend: boolean;
  featured: boolean;
  updated_at: string | null;
  land_size: number | null;
  item_count: number | null;
}

function sb() {
  if (!supabase) throw new CloudError('StudyLand Cloud is not configured on this site.');
  if (!useAuth.getState().user) throw new CloudError('Please sign in to visit the shared town.');
  return supabase;
}

function friendly(msg: string) {
  if (/age/i.test(msg)) return 'The shared town is for ages 13 and up. Your own land is always yours to enjoy.';
  if (/full/i.test(msg)) return 'That neighbourhood is full right now.';
  if (/not available/i.test(msg)) return 'That neighbourhood isn’t available.';
  return msg;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const res = await sb().rpc(fn, args);
  if (res.error) throw new CloudError(friendly(res.error.message));
  return res.data as T;
}

export const town = {
  /** Your neighbourhood (joins one on first visit). */
  async join(): Promise<{ instance_id: string; slot: number; name: string }> {
    const rows = await rpc<Array<{ instance_id: string; slot: number; name: string }>>('join_town');
    if (!rows?.[0]) throw new CloudError('Couldn’t find you a neighbourhood. Please try again.');
    return rows[0];
  },
  list: () => rpc<Neighbourhood[]>('list_town_instances'),
  async homes(instanceId: string): Promise<TownHome[]> {
    try {
      return await rpc<TownHome[]>('list_town_homes', { p_instance: instanceId });
    } catch (e) {
      // 0008 not applied yet: fall back to the 0007 listing (no username/property info)
      if (!/list_town_homes|function/i.test((e as Error).message)) throw e;
      const rows = await rpc<Array<Omit<TownHome, 'username' | 'land_size' | 'item_count'>>>('list_town_residents', { p_instance: instanceId });
      return rows.map((r) => ({ ...r, username: null, land_size: null, item_count: r.layout ? (r.layout.objects?.length ?? 0) : null }));
    }
  },
  moveHome: (instanceId: string) => rpc<number>('move_town_home', { p_instance: instanceId }),
  /**
   * Who these presence keys really are (migration 0015). Presence payloads are
   * client-chosen, so only people returned here are shown, with these names.
   */
  people: (ids: string[]) => rpc<TownPerson[]>('town_people', { p_ids: ids.slice(0, 64) }),
};

export interface TownPerson {
  user_id: string;
  username: string | null;
  display_name: string;
  avatar: unknown;
  companion: unknown;
}
