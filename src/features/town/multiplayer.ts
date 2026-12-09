import { coatById } from '@/features/plus/coats';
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
import { town, type TownPerson } from '@/services/town';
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
  pet: { kind: CompanionKind; accessory: string; name: string; coat?: string } | null;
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

/** watching: neighbourhood full, looking around without appearing · denied: the server wouldn't let me appear */
export type LiveState = 'off' | 'connecting' | 'live' | 'reconnecting' | 'watching' | 'denied' | 'error';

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
  const coat = str(p.coat, 20);
  // only known coat ids travel (cosmetic; unknown values are dropped)
  return { kind: p.kind as CompanionKind, accessory: str(p.accessory, 20) || 'none', name: str(p.name, 20), ...(coat && coatById(coat) ? { coat } : {}) };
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
  /** true only once the server accepted my presence */
  const [appearing, setAppearing] = useState(false);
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
  /** consecutive failed connections (survives the channel being rebuilt, so back-off grows) */
  const retries = useRef(0);
  const lastSend = useRef({ move: 0, emote: 0, track: 0 });
  const pendingTrack = useRef(0);
  /** presence keys the server confirmed (migration 0015), with their real profile */
  const verified = useRef(new Map<string, TownPerson>());
  /** keys the server did not confirm, and when we last asked */
  const rejected = useRef(new Map<string, number>());
  const myId = me?.id ?? null;

  const pushEmote = useCallback((id: string, emote: Emote) => {
    const ev = { id, emote, at: performance.now() };
    setEmotes((list) => [...list.filter((e) => ev.at - e.at < 3000 && e.id !== id), ev]);
    window.setTimeout(() => setEmotes((list) => list.filter((e) => e !== ev)), 3000);
  }, []);

  useEffect(() => {
    if (!supabase || !instanceId || !myId) {
      setState('off');
      setAppearing(false);
      return;
    }
    const client = supabase;
    setState(attempt ? 'reconnecting' : 'connecting');
    setAppearing(false);
    const channel = client.channel(`town:${instanceId}`, { config: { private: true, presence: { key: myId }, broadcast: { self: false } } });
    ch.current = channel;
    tracked.current = false;
    let closedByUs = false;
    let subscribed = false;
    let tracking = false;
    let deniedHere = false;
    let retryScheduled = false;
    let synced = false;
    let verifyTimer = 0;
    const asking = new Set<string>();

    /** A sender counts only if they're present right now and the server vouched for them. */
    const trusted = (id: string) => !!id && id !== myId && !blockedRef.current.has(id) && !!channel.presenceState()[id] && verified.current.has(id);

    const verify = (ids: string[]) => {
      ids.forEach((id) => asking.add(id));
      window.clearTimeout(verifyTimer);
      verifyTimer = window.setTimeout(() => {
        const batch = [...asking].slice(0, 64);
        if (!batch.length || closedByUs) return;
        town
          .people(batch)
          .then((rows) => {
            const ok = new Set(rows.map((r) => r.user_id));
            rows.forEach((r) => verified.current.set(r.user_id, r));
            batch.filter((id) => !ok.has(id)).forEach((id) => rejected.current.set(id, Date.now()));
          })
          // fail closed: unconfirmed people stay hidden (e.g. migration 0015 not applied yet)
          .catch(() => batch.forEach((id) => rejected.current.set(id, Date.now())))
          .finally(() => {
            batch.forEach((id) => asking.delete(id));
            if (!closedByUs) sync();
          });
      }, 250);
    };

    /** Appear only after presence has synced, so the cap sees everyone already here. */
    const maybeTrack = async (others: number) => {
      if (!share || !meRef.current || tracking || deniedHere || !subscribed || tracked.current) return;
      if (others >= MAX_PLAYERS) {
        setState('watching');
        return;
      }
      tracking = true;
      const res = await channel.track(snapshotPayload(meRef.current)).catch(() => 'error' as const);
      tracking = false;
      if (closedByUs) return;
      if (res === 'ok') {
        tracked.current = true;
        setAppearing(true);
        setState('live');
      } else {
        // RLS (migration 0013) refuses people whose saved visibility isn't "everyone"
        deniedHere = true;
        setState('denied');
      }
    };

    const sync = () => {
      synced = true;
      const st = channel.presenceState<Record<string, unknown>>();
      const next: Record<string, PlayerSnapshot> = {};
      const unknown: string[] = [];
      const now = Date.now();
      for (const [key, metas] of Object.entries(st)) {
        if (key === myId || blockedRef.current.has(key)) continue;
        const snap = cleanSnapshot(metas[metas.length - 1]);
        if (!snap || snap.id !== key) continue;
        const person = verified.current.get(key);
        if (!person) {
          const r = rejected.current.get(key);
          if (!asking.has(key) && (!r || now - r > 60_000)) unknown.push(key);
          continue;
        }
        // identity always comes from the server, never from the payload
        const pet = cleanPet(person.companion);
        next[key] = {
          ...snap,
          name: str(person.display_name, 30) || 'Neighbour',
          username: person.username ? str(person.username, 20) : null,
          avatar: cleanAvatar(person.avatar),
          pet: pet ? { ...pet, name: str((person.companion as { name?: unknown } | null)?.name, 20) } : null,
        };
      }
      if (unknown.length) verify(unknown);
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
      // the cap counts everyone present (confirmed or not); re-checked on every sync so a freed spot lets me in
      if (!tracked.current) void maybeTrack(Object.keys(st).filter((k) => k !== myId).length);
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
        if (!trusted(id)) return;
        const path = cleanPath(payload?.path);
        if (!path) return;
        motions.current.set(id, { path, t0: performance.now(), then: oneOf(['stand', 'sit', 'study', 'wave'] as const, payload?.then, 'stand') });
      })
      .on('broadcast', { event: 'emote' }, ({ payload }) => {
        const id = str(payload?.id, 64);
        if (!trusted(id)) return;
        if (!EMOTES.includes(payload?.emote)) return;
        pushEmote(id, payload.emote);
      })
      .on('broadcast', { event: 'house' }, ({ payload }) => {
        const id = str(payload?.id, 64);
        if (trusted(id)) houseCb.current?.(id);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          retries.current = 0;
          subscribed = true;
          // looking around works now; whether I also appear is decided once presence has synced
          setState('live');
          if (synced) sync();
        } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') && !closedByUs && !retryScheduled) {
          retryScheduled = true;
          setState('reconnecting');
          setAppearing(false);
          retries.current += 1;
          // back off gently (3 s, 6 s, 12 s, 24 s, then 30 s) and rebuild the channel
          window.setTimeout(() => setAttempt((a) => a + 1), Math.min(30_000, 1500 * 2 ** Math.min(retries.current, 4)));
        }
      });

    return () => {
      closedByUs = true;
      window.clearTimeout(verifyTimer);
      window.clearTimeout(pendingTrack.current);
      tracked.current = false;
      ch.current = null;
      void channel.untrack().catch(() => undefined);
      void client.removeChannel(channel);
      motions.current.clear();
      setPlayers({});
    };
  }, [instanceId, myId, share, attempt, pushEmote]);

  /** Re-publish my snapshot (e.g. after arriving somewhere or changing status). Throttled, trailing, one pending update. */
  const updateMe = useCallback((_snap: PlayerSnapshot) => {
    const c = ch.current;
    if (!c || !tracked.current) return;
    const wait = Math.max(0, 800 - (Date.now() - lastSend.current.track));
    window.clearTimeout(pendingTrack.current);
    pendingTrack.current = window.setTimeout(() => {
      if (!meRef.current || !tracked.current || ch.current !== c) return;
      lastSend.current.track = Date.now();
      void c.track(snapshotPayload(meRef.current));
    }, wait);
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

  return { players, state, appearing, motions, emotes, updateMe, sendMove, sendEmote, sendHouseUpdated, pushEmote };
}

function snapshotPayload(s: PlayerSnapshot) {
  return { ...s, x: round(s.x), y: round(s.y), v: 1 };
}
