/**
 * Free uses and limits, as the database counts them (supabase/migrations/0026_feature_access.sql).
 * The app never decides that a use is allowed: it asks `feature_begin` and does what it's told.
 */
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import type { FeatureId, FeatureUsage } from '@/game/access';
import type { HouseLayout } from '@/engine/types';

const active = () => (supabase && useAuth.getState().user ? supabase : null);

export type AccessMap = Partial<Record<FeatureId, FeatureUsage>>;
type Raw = { plus: boolean; features: Record<string, { limit: number | null; used: number; keys: Record<string, number> | null; refs: Record<string, string> | null; resets_at: string | null }> };

function read(d: unknown): AccessMap {
  const out: Record<string, FeatureUsage> = {};
  for (const [id, f] of Object.entries((d as Raw | null)?.features ?? {}))
    out[id] = { limit: f.limit, used: Number(f.used), keys: f.keys ?? undefined, refs: f.refs ? Object.fromEntries(Object.entries(f.refs).map(([k, v]) => [k, Date.parse(v)])) : undefined, resetsAt: f.resets_at ? Date.parse(f.resets_at) : null };
  return out as AccessMap;
}

/** "limit reached: custom-weather" → "custom-weather" */
export const limitReached = (msg: string | undefined | null): FeatureId | null => (/limit reached: ([a-z-]+)/.exec(msg ?? '')?.[1] as FeatureId) ?? null;

export type BeginResult = { ok: true; access: AccessMap } | { ok: false; why: 'limit' | 'account' | 'offline' };

export interface HouseDesign {
  id: string;
  name: string;
  layout: HouseLayout;
  created_at: string;
}

export const accessApi = {
  async mine(): Promise<AccessMap | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await sb.rpc('my_feature_access');
    return error ? null : read(data);
  },
  async begin(feature: FeatureId, ref: string, key?: string): Promise<BeginResult> {
    const sb = active();
    if (!sb) return { ok: false, why: 'account' };
    const { data, error } = await sb.rpc('feature_begin', { p_feature: feature, p_ref: ref, p_key: key ?? null });
    if (error) return { ok: false, why: limitReached(error.message) ? 'limit' : 'offline' };
    return { ok: true, access: read(data) };
  },
  /** `gaveUp`: it failed or was stopped early; the database decides whether the use is given back. */
  async end(feature: FeatureId, ref: string, gaveUp: boolean): Promise<AccessMap | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await sb.rpc('feature_end', { p_feature: feature, p_ref: ref, p_gave_up: gaveUp });
    return error ? null : read(data);
  },

  async designs(): Promise<HouseDesign[]> {
    const sb = active();
    if (!sb) return [];
    const { data, error } = await sb.from('house_designs').select('id, name, layout, created_at').order('created_at', { ascending: false });
    if (error) throw new Error('Your designs couldn’t be loaded. Try again in a moment.');
    return (data ?? []) as HouseDesign[];
  },
  async saveDesign(name: string, layout: HouseLayout): Promise<{ ok: true } | { ok: false; limit: boolean }> {
    const sb = active();
    if (!sb) return { ok: false, limit: false };
    const { error } = await sb.rpc('save_house_design', { p_name: name, p_layout: layout });
    return error ? { ok: false, limit: !!limitReached(error.message) } : { ok: true };
  },
  async deleteDesign(id: string) {
    await active()?.rpc('delete_house_design', { p_design: id });
  },
};
