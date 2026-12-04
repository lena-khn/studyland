/**
 * Community-wide online presence (opt-in).
 *
 * One shared private channel per age group (`community:teen` / `community:adult`,
 * authorised by RLS in migration 0008), so teens and adults never see each other
 * here and under-13s never join. Only people who turned on "Show online status"
 * call track(); everyone else just listens. Every hook instance on the page
 * shares a single channel (ref-counted).
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import { friends } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { useGame } from '@/stores/game';
import { isBreak } from '@/game/timer';
import { cleanAvatar } from '@/features/town/multiplayer';
import type { AvatarConfig } from '@/assets/characters';

export type Status = 'focusing' | 'break' | 'available';
export interface PresenceInfo {
  user_id: string;
  status: Status;
  name: string;
  avatar: AvatarConfig;
  /** community channel slug they're reading, if any */
  where: string | null;
}

type Peers = Record<string, PresenceInfo>;

let shared: { topic: string; ch: RealtimeChannel; refs: number; peers: Peers; listeners: Set<(p: Peers) => void>; blocked: Set<string> } | null = null;

function clean(v: unknown, key: string): PresenceInfo | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  if (p.user_id !== key) return null;
  return {
    user_id: key,
    status: p.status === 'focusing' || p.status === 'break' ? p.status : 'available',
    name: typeof p.name === 'string' ? p.name.slice(0, 30) : '',
    avatar: cleanAvatar(p.avatar),
    where: typeof p.where === 'string' ? p.where.slice(0, 40) : null,
  };
}

function acquire(topic: string, me: string) {
  if (shared && shared.topic !== topic) {
    void supabase?.removeChannel(shared.ch);
    shared = null;
  }
  if (!shared) {
    const ch = supabase!.channel(topic, { config: { private: true, presence: { key: me } } });
    const s = { topic, ch, refs: 0, peers: {} as Peers, listeners: new Set<(p: Peers) => void>(), blocked: new Set<string>() };
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState<Record<string, unknown>>();
      const next: Peers = {};
      for (const [k, metas] of Object.entries(st)) {
        if (k === me || s.blocked.has(k)) continue;
        const info = clean(metas[metas.length - 1], k);
        if (info) next[k] = info;
      }
      s.peers = next;
      s.listeners.forEach((l) => l(next));
    }).subscribe();
    friends
      .blocked()
      .then((b) => b.forEach((x) => s.blocked.add(x.blocked)))
      .catch(() => undefined);
    shared = s;
  }
  shared.refs++;
  return shared;
}

function release(s: NonNullable<typeof shared>) {
  s.refs--;
  if (s.refs <= 0 && shared === s) {
    void s.ch.untrack().catch(() => undefined);
    void supabase?.removeChannel(s.ch);
    shared = null;
  }
}

/** Who's online in the community right now (people who opted in). Listen-only. */
export function useCommunityPresence() {
  const user = useAuth((s) => s.user);
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const [peers, setPeers] = useState<Peers>({});
  const group = groupFor(ageGroup);

  useEffect(() => {
    if (!supabase || !user || !group) return;
    const s = acquire(`community:${group}`, user.id);
    setPeers(s.peers);
    s.listeners.add(setPeers);
    return () => {
      s.listeners.delete(setPeers);
      release(s);
    };
  }, [user, group]);

  return peers;
}

/** @deprecated kept for older imports — same as useCommunityPresence. */
export const useTownPresence = useCommunityPresence;

const groupFor = (ageGroup: string | null | undefined) => (ageGroup === 'adult' ? 'adult' : ageGroup === 'child' ? null : 'teen');

/**
 * Mounted once in the app layout: publishes my presence (only when "Show online
 * status" is on), including which community corner I'm reading.
 */
export function CommunityPresenceBeacon() {
  const user = useAuth((s) => s.user);
  // only public-presence players may track here (RLS in migration 0013)
  const share = useSettings((s) => s.privacy.onlineVisibility === 'everyone');
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const name = useGame((s) => s.profile.displayName);
  const avatar = useGame((s) => s.avatar);
  const active = useTimer((s) => s.active);
  const loc = useLocation();
  const status: Status = active?.running ? (isBreak(active.mode) ? 'break' : 'focusing') : 'available';
  const group = groupFor(ageGroup);
  const where = loc.pathname.startsWith('/app/community') ? (loc.pathname.split('/')[3] ?? 'general') : null;

  useEffect(() => {
    if (!supabase || !user || !group || !share) return;
    const s = acquire(`community:${group}`, user.id);
    return () => {
      void s.ch.untrack().catch(() => undefined);
      release(s);
    };
  }, [user, group, share]);

  useEffect(() => {
    if (!supabase || !user || !group || !share || !shared) return;
    const ch = shared.ch;
    const t = window.setTimeout(() => void ch.track({ user_id: user.id, status, name: name.slice(0, 30), avatar, where }).catch(() => undefined), 400);
    return () => window.clearTimeout(t);
  }, [user, group, share, status, name, avatar, where]);

  return null;
}
