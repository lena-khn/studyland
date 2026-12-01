/**
 * Live neighbourhood: who's walking around town right now.
 *
 * Transport: one private Supabase Realtime channel per neighbourhood
 * (`town:<instance id>`, authorised by RLS in migration 0007).
 *  - Presence holds each visible player's profile snapshot and resting spot.
 *    Only people who turned on "Show online status" ever call track(); everyone
 *    else can look around without appearing.
 *  - Broadcast carries short-lived events: a walk path (sent once per click,
 *    animated locally by every client), emotes, and "my house changed" pings.
 * Nothing here is written to the database.
 *
 * Every incoming payload is validated and clamped: other clients are untrusted.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import { ACCESSORIES, COMPANIONS, DEFAULT_AVATAR, EXPRESSIONS, HAIR_COLORS, HAIR_STYLES, OUTFITS, OUTFIT_COLORS, SKIN_TONES, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { TOWN_D, TOWN_W } from '@/game/town';
import type { Pt } from './pathing';

/** Max people shown walking in one neighbourhood (others can still look around). */
export const MAX_PLAYERS = 24;
/** Walking speed in tiles per second. */
export const WALK_SPEED = 2.3;

export const EMOTES = ['wave', 'heart', 'sparkle', 'laugh', 'cheer', 'sleepy', 'book', 'coffee'] as const;
export type Emote = (typeof EMOTES)[number];

export type PlayerStatus = 'exploring' | 'focusing' | 'break' | 'resting';
export type PlayerAction = 'stand' | 'sit' | 'study' | 'wave';

export interface PlayerSnapshot {
  id: string;
  name: string;
  username: string | null;
  avatar: AvatarConfig;
  pet: { kind: CompanionKind; accessory: string; name: string } | null;
  status: PlayerStatus;
  x: number;
  y: number;
  action: PlayerAction;
  /** plot slot of their home in this neighbourhood, if any */
  slot: number | null;
}

export interface Motion {
  path: Pt[];
  /** local performance.now() when the walk started */
  t0: number;
  /** what to do on arrival */
  then: PlayerAction;
}

export interface EmoteEvent {
  id: string;
  emote: Emote;
  at: number;
}

export type LiveState = 'off' | 'connecting' | 'live' | 'reconnecting' | 'watching' | 'error';

/* ───────── validation ───────── */
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const oneOf = <T>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const num = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

export function cleanAvatar(v: unknown): AvatarConfig {
  const a = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    skin: oneOf(SKIN_TONES, a.skin, DEFAULT_AVATAR.skin),
    hair: oneOf(HAIR_STYLES, a.hair, DEFAULT_AVATAR.hair),
    hairColor: oneOf(HAIR_COLORS, a.hairColor, DEFAULT_AVATAR.hairColor),
    outfit: oneOf(OUTFITS, a.outfit, DEFAULT_AVATAR.outfit),
    outfitColor: oneOf(OUTFIT_COLORS, a.outfitColor, DEFAULT_AVATAR.outfitColor),
    accessory: oneOf(ACCESSORIES, a.accessory, DEFAULT_AVATAR.accessory),
    expression: oneOf(EXPRESSIONS, a.expression, DEFAULT_AVATAR.expression),
  };
}

const PET_KINDS = COMPANIONS.map((c) => c.kind);
export function cleanPet(v: unknown): PlayerSnapshot['pet'] {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  if (!PET_KINDS.includes(p.kind as CompanionKind)) return null;
  return { kind: p.kind as CompanionKind, accessory: str(p.accessory, 20) || 'none', name: str(p.name, 20) };
}

export function cleanSnapshot(v: unknown): PlayerSnapshot | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  const id = str(p.id, 64);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return {
    id,
    name: str(p.name, 30) || 'Neighbour',
    username: str(p.username, 20) || null,
    avatar: cleanAvatar(p.avatar),
    pet: cleanPet(p.pet),
    status: oneOf(['exploring', 'focusing', 'break', 'resting'] as const, p.status, 'exploring'),
    x: num(p.x, 0, TOWN_W, TOWN_W / 2),
    y: num(p.y, 0, TOWN_D, TOWN_D / 2),
    action: oneOf(['stand', 'sit', 'study', 'wave'] as const, p.action, 'stand'),
    slot: typeof p.slot === 'number' && p.slot >= 1 && p.slot <= 12 ? Math.round(p.slot) : null,
  };
}

export function cleanPath(v: unknown): Pt[] | null {
  if (!Array.isArray(v) || v.length < 2 || v.length > 64) return null;
  const out: Pt[] = [];
  for (const p of v) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [x, y] = p;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    out.push([Math.min(TOWN_W, Math.max(0, x)), Math.min(TOWN_D, Math.max(0, y))]);
  }
  return out;
}

const round = (n: number) => Math.round(n * 100) / 100;

/* ───────── hook ───────── */
interface Options {
  instanceId: string | null;
  me: PlayerSnapshot | null;
  /** Appear to others (the "Show online status" privacy setting). */
  share: boolean;
  blocked: Set<string>;
  onHouseUpdated?: (userId: string) => void;
}

export function useTownLive({ instanceId, me, share, blocked, onHouseUpdated }: Options) {
  const [players, setPlayers] = useState<Record<string, PlayerSnapshot & { leaving?: boolean }>>({});
  const [state, setState] = useState<LiveState>('off');
  const [emotes, setEmotes] = useState<EmoteEvent[]>([]);
  const motions = useRef(new Map<string, Motion>());
  const ch = useRef<RealtimeChannel | null>(null);
  const tracked = useRef(false);
  const meRef = useRef(me);
  meRef.current = me;
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;
  const houseCb = useRef(onHouseUpdated);
  houseCb.current = onHouseUpdated;
  const [attempt, setAttempt] = useState(0);
  const lastSend = useRef({ move: 0, emote: 0, track: 0 });
  const myId = me?.id ?? null;

  const pushEmote = useCallback((id: string, emote: Emote) => {
    const ev = { id, emote, at: performance.now() };
    setEmotes((list) => [...list.filter((e) => ev.at - e.at < 3000 && e.id !== id), ev]);
    window.setTimeout(() => setEmotes((list) => list.filter((e) => e !== ev)), 3000);
  }, []);

  useEffect(() => {
    if (!supabase || !instanceId || !myId) {
      setState('off');
      return;
    }
    const client = supabase;
    setState(attempt ? 'reconnecting' : 'connecting');
    const channel = client.channel(`town:${instanceId}`, { config: { private: true, presence: { key: myId }, broadcast: { self: false } } });
    ch.current = channel;
    tracked.current = false;
    let retry = 0;
    let closedByUs = false;

    const sync = () => {
      const st = channel.presenceState<Record<string, unknown>>();
      const next: Record<string, PlayerSnapshot> = {};
      for (const [key, metas] of Object.entries(st)) {
        if (key === myId || blockedRef.current.has(key)) continue;
        const snap = cleanSnapshot(metas[metas.length - 1]);
        if (snap && snap.id === key) next[key] = snap;
      }
      setPlayers((prev) => {
        const out: Record<string, PlayerSnapshot & { leaving?: boolean }> = {};
        for (const [k, v] of Object.entries(next)) out[k] = v;
        // fade out people who left instead of popping them away
        for (const [k, v] of Object.entries(prev)) if (!next[k] && !v.leaving) out[k] = { ...v, leaving: true };
        return out;
      });
      for (const k of Object.keys(next)) {
        const m = motions.current.get(k);
        // a fresh snapshot after arrival replaces the finished walk
        if (m && performance.now() - m.t0 > 60_000) motions.current.delete(k);
      }
      const others = Object.keys(next).length;
      if (share && !tracked.current && others >= MAX_PLAYERS) setState('watching');
    };

    channel
      .on('presence', { event: 'sync' }, sync)
      .on('presence', { event: 'leave' }, ({ key }) => {
        window.setTimeout(() => {
          setPlayers((prev) => {
            if (!prev[key]?.leaving) return prev;
            const { [key]: _gone, ...rest } = prev;
            return rest;
          });
          motions.current.delete(key);
        }, 700);
      })
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        const id = str(payload?.id, 64);
        if (!id || id === myId || blockedRef.current.has(id) || !channel.presenceState()[id]) return;
        const path = cleanPath(payload?.path);
        if (!path) return;
        motions.current.set(id, { path, t0: performance.now(), then: oneOf(['stand', 'sit', 'study', 'wave'] as const, payload?.then, 'stand') });
      })
      .on('broadcast', { event: 'emote' }, ({ payload }) => {
        const id = str(payload?.id, 64);
        if (!id || id === myId || blockedRef.current.has(id) || !channel.presenceState()[id]) return;
        if (!EMOTES.includes(payload?.emote)) return;
        pushEmote(id, payload.emote);
      })
      .on('broadcast', { event: 'house' }, ({ payload }) => {
        const id = str(payload?.id, 64);
        if (id && id !== myId && !blockedRef.current.has(id)) houseCb.current?.(id);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          retry = 0;
          setState('live');
          // respect the capacity: only appear if there's room
          const others = Object.keys(channel.presenceState()).filter((k) => k !== myId).length;
          if (share && meRef.current && others < MAX_PLAYERS) {
            await channel.track(snapshotPayload(meRef.current));
            tracked.current = true;
          } else if (share) setState('watching');
        } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') && !closedByUs) {
          setState('reconnecting');
          retry++;
          // back off gently and rebuild the channel
          window.setTimeout(() => setAttempt((a) => a + 1), Math.min(30_000, 1500 * 2 ** Math.min(retry, 4)));
        }
      });

    return () => {
      closedByUs = true;
      tracked.current = false;
      ch.current = null;
      void channel.untrack().catch(() => undefined);
      void client.removeChannel(channel);
      motions.current.clear();
      setPlayers({});
    };
  }, [instanceId, myId, share, attempt, pushEmote]);

  /** Re-publish my snapshot (e.g. after arriving somewhere or changing status). Throttled. */
  const updateMe = useCallback((snap: PlayerSnapshot) => {
    const c = ch.current;
    if (!c || !tracked.current) return;
    const now = Date.now();
    if (now - lastSend.current.track < 800) {
      window.setTimeout(() => meRef.current && tracked.current && void c.track(snapshotPayload(meRef.current)), 900);
      return;
    }
    lastSend.current.track = now;
    void c.track(snapshotPayload(snap));
  }, []);

  const sendMove = useCallback(
    (path: Pt[], then: PlayerAction) => {
      const c = ch.current;
      if (!c || !tracked.current || !myId) return;
      const now = Date.now();
      if (now - lastSend.current.move < 250) return; // at most 4 per second
      lastSend.current.move = now;
      void c.send({ type: 'broadcast', event: 'move', payload: { id: myId, path: path.slice(0, 64).map(([x, y]) => [round(x), round(y)]), then } });
    },
    [myId],
  );

  const sendEmote = useCallback(
    (emote: Emote) => {
      if (!myId) return;
      const now = Date.now();
      if (now - lastSend.current.emote < 900) return;
      lastSend.current.emote = now;
      pushEmote(myId, emote);
      if (ch.current && tracked.current) void ch.current.send({ type: 'broadcast', event: 'emote', payload: { id: myId, emote } });
    },
    [myId, pushEmote],
  );

  const sendHouseUpdated = useCallback(() => {
    if (ch.current && tracked.current && myId) void ch.current.send({ type: 'broadcast', event: 'house', payload: { id: myId } });
  }, [myId]);

  return { players, state, motions, emotes, updateMe, sendMove, sendEmote, sendHouseUpdated, pushEmote };
}

function snapshotPayload(s: PlayerSnapshot) {
  return { ...s, x: round(s.x), y: round(s.y), v: 1 };
}
