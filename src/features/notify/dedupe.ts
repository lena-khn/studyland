/**
 * "Fire once" bookkeeping for timer and room events.
 *
 * Every open tab runs the same engines, so the same moment (a session ending,
 * a room pausing) is seen by each of them. Before an event may make a sound,
 * show a card or raise a browser notification, its tab must *claim* the
 * event's key:
 *
 *  1. the same tab never fires a key twice (in-memory set),
 *  2. across tabs, a shared record in localStorage says who fired it, and the
 *     check-and-mark runs inside a Web Lock so two tabs can't both win the
 *     race (where Web Locks are missing it falls back to a plain check),
 *  3. a hidden tab waits a beat before claiming, so a tab you're looking at
 *     gets first say.
 *
 * Keys expire after a TTL, so the record never grows without bound.
 */

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export const SEEN_KEY = 'sl-fx-seen';
export const DEFAULT_TTL = 10 * 60_000;
const MAX_KEYS = 200;

type Seen = Record<string, number>; // key → expiry (epoch ms)

function read(store: KV): Seen {
  try {
    const v = JSON.parse(store.getItem(SEEN_KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Seen) : {};
  } catch {
    return {};
  }
}

/**
 * Pure check-and-mark: true when `key` hasn't fired (or its record expired),
 * and records it as fired until `now + ttl`. Expired entries are pruned.
 */
export function checkAndMark(store: KV, key: string, now: number, ttl = DEFAULT_TTL): boolean {
  const seen = read(store);
  for (const k of Object.keys(seen)) if (!(seen[k] > now)) delete seen[k];
  if (seen[key] && seen[key] > now) {
    write(store, seen);
    return false;
  }
  seen[key] = now + ttl;
  // keep the newest few hundred if something goes wild
  const keys = Object.keys(seen);
  if (keys.length > MAX_KEYS) keys.sort((a, b) => seen[a] - seen[b]).slice(0, keys.length - MAX_KEYS).forEach((k) => delete seen[k]);
  write(store, seen);
  return true;
}

function write(store: KV, seen: Seen) {
  try {
    store.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* storage full or blocked: the in-memory set still dedupes this tab */
  }
}

/** A per-tab "once" filter plus the shared claim. */
export function createClaimer(opts: {
  store: () => KV | null;
  now?: () => number;
  locks?: () => { request: (name: string, cb: () => unknown) => Promise<unknown> } | null;
  hidden?: () => boolean;
  hiddenDelayMs?: number;
}) {
  const mine = new Map<string, number>();
  const now = opts.now ?? (() => Date.now());
  const hiddenDelay = opts.hiddenDelayMs ?? 220;

  const local = (key: string, ttl: number) => {
    const t = now();
    for (const [k, exp] of mine) if (exp <= t) mine.delete(k);
    if (mine.has(key)) return false;
    mine.set(key, t + ttl);
    return true;
  };

  return {
    /** Same-tab only: used for things that must never repeat here (e.g. a timeout firing twice). */
    once: local,
    /** Resolves true in exactly one tab for each key (within its TTL). */
    async claim(key: string, ttl = DEFAULT_TTL): Promise<boolean> {
      if (!local(key, ttl)) return false;
      if (opts.hidden?.()) await new Promise((r) => setTimeout(r, hiddenDelay));
      const store = opts.store();
      if (!store) return true;
      const locks = opts.locks?.();
      if (locks) {
        let won = false;
        try {
          await locks.request('sl-fx-claim', () => {
            won = checkAndMark(store, key, now(), ttl);
          });
          return won;
        } catch {
          /* fall through to the plain check */
        }
      }
      return checkAndMark(store, key, now(), ttl);
    },
    /** For tests. */
    _reset: () => mine.clear(),
  };
}

/** Minimum gap between two firings in the same lane (spam guard for rapid toggling). */
export function createGate(now: () => number = () => Date.now()) {
  const last = new Map<string, number>();
  return (lane: string, gapMs: number) => {
    const t = now();
    const prev = last.get(lane);
    if (prev !== undefined && t - prev < gapMs) return false;
    last.set(lane, t);
    return true;
  };
}

const safeStore = (): KV | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const claimer = createClaimer({
  store: safeStore,
  locks: () => (typeof navigator !== 'undefined' && 'locks' in navigator ? (navigator.locks as unknown as { request: (n: string, cb: () => unknown) => Promise<unknown> }) : null),
  hidden: () => typeof document !== 'undefined' && document.visibilityState !== 'visible',
});
