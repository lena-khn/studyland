/**
 * Cloud persistence for signed-in users. Every economy mutation is a call to a
 * SECURITY DEFINER PostgreSQL function that re-validates the request; the
 * client only mirrors the authoritative balance the server returns.
 * All functions are no-ops (returning null) in guest/offline mode.
 */
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import type { HouseLayout } from '@/engine/types';
import type { RewardKind } from '@/game/economy';

const active = () => (supabase && useAuth.getState().user ? supabase : null);

type Balance = { points: number; xp: number };

/**
 * Everything that changes the balance goes one at a time, in the order it happened. Sent all at once,
 * replies can arrive in any order and leave an old balance on screen; and a house saved before its
 * pieces were paid for would be refused, losing the build.
 */
let line: Promise<unknown> = Promise.resolve();
export function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const run = line.then(job, job);
  line = run.catch(() => undefined);
  return run;
}

let houseTimer: number | undefined;
let pendingHouse: HouseLayout | null = null;
let houseRefused: (() => void) | null = null;
/** Called when the server won't store a layout because of a plan limit (a second, older device). */
export const onHouseRefused = (f: () => void) => void (houseRefused = f);

export const cloud = {
  enabled: () => !!active(),

  async startSession(id: string, mode: string, plannedMinutes: number | null, subjectId?: string | null, taskId?: string | null) {
    const sb = active();
    if (!sb) return;
    await sb.rpc('start_focus_session', { p_client_id: id, p_mode: mode, p_planned_minutes: plannedMinutes, p_subject: subjectId ?? null, p_task: taskId ?? null });
  },

  async reward(req: { key: string; kind: RewardKind; meta?: { minutes?: number } }): Promise<Balance | null> {
    const sb = active();
    if (!sb) return null;
    const [, ref] = req.key.split(/:(.+)/);
    return inOrder(async () => {
    let res;
    switch (req.kind) {
      case 'focus':
        res = await sb.rpc('complete_focus_session', { p_client_id: ref, p_minutes: req.meta?.minutes ?? 0 });
        break;
      case 'break':
        res = await sb.rpc('complete_break', { p_client_id: ref });
        break;
      case 'task':
        res = await sb.rpc('reward_task_completion', { p_task_client_id: ref });
        break;
      case 'daily-goal':
        res = await sb.rpc('claim_daily_goal', { p_day: ref });
        break;
      case 'weekly':
        res = await sb.rpc('claim_weekly_balance', { p_week: ref });
        break;
      case 'achievement':
        res = await sb.rpc('claim_achievement', { p_achievement: ref });
        break;
      case 'together':
        res = await sb.rpc('complete_together_session', { p_room_session: ref });
        break;
      default:
        return null; // starter points are granted by the signup trigger
    }
    if (res.error || !res.data) return null;
    const d = res.data as { points: number; xp: number };
    return { points: d.points, xp: d.xp };
    });
  },

  async purchase(itemId: string, qty: number): Promise<Balance | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await inOrder(async () => sb.rpc('purchase_item', { p_item: itemId, p_qty: qty, p_request: crypto.randomUUID() }));
    if (error || !data) return null;
    return data as Balance;
  },

  /** Atomic server-side land purchase: validates connectivity, ownership, tier span and price. */
  async buyLand(blocks: string[]): Promise<{ points: number; plots: string[] } | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await inOrder(async () => sb.rpc('purchase_land_blocks', { p_blocks: blocks, p_request: crypto.randomUUID() }));
    if (error || !data) return null;
    return data as { points: number; plots: string[] };
  },

  saveHouse(h: HouseLayout) {
    if (!active()) return;
    pendingHouse = h;
    window.clearTimeout(houseTimer);
    houseTimer = window.setTimeout(async () => {
      const sb = active();
      if (!sb || !pendingHouse) return;
      const layout = pendingHouse;
      pendingHouse = null;
      // after everything in it has been paid for
      const { error } = await inOrder(async () => sb.rpc('save_house', { p_layout: layout }));
      if (error && /limit reached/.test(error.message)) houseRefused?.();
    }, 1500);
  },

  async unlockAchievement(id: string) {
    const sb = active();
    if (!sb) return;
    await sb.rpc('claim_achievement', { p_achievement: id });
  },

  /** Pulls the authoritative account state. */
  async pull() {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await sb.rpc('get_my_state');
    // no profile: the account is gone (deleted elsewhere) while this browser still holds its sign-in
    if (error || !(data as { profile?: unknown } | null)?.profile) return null;
    return data as {
      points: number;
      xp: number;
      owned: Record<string, number>;
      house: HouseLayout | null;
      achievements: Record<string, string>;
      profile: { display_name: string; username: string; bio: string; avatar: unknown; companion: unknown; role: string; age_group: string | null; guest_imported: boolean; plot_id: number | null };
    };
  },

  async importGuest(payload: unknown) {
    const sb = active();
    if (!sb) return { ok: false, error: 'Not signed in' };
    const { data, error } = await sb.rpc('import_guest_progress', { p_payload: payload });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  /** Returns whether the server accepted the change (callers may ignore it). */
  async saveProfile(p: Record<string, unknown>): Promise<boolean> {
    const sb = active();
    if (!sb) return false;
    // in line too: a companion has to be adopted before it can come out
    const { error } = await inOrder(async () => sb.rpc('update_my_profile', { p_patch: p }));
    return !error;
  },
};
