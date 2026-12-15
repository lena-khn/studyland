/**
 * Expandable land. Land is owned in 2×2-tile *blocks* keyed "bx,by". A plot
 * can grow in any direction (negative block coords are fine) as long as every
 * new block touches an owned block along an edge. Milestone tiers cap the
 * bounding size of the plot so it grows with the player's level.
 *
 * Pure functions only — mirrored server-side by `purchase_land_blocks` in
 * supabase/migrations/0005_land_expansion.sql (keep prices & rules in sync).
 */
import { LAND } from '@/game/config';
import { stepFromMinutes, unlockHours } from '@/game/config';
import type { HouseLayout } from './types';

export const BLOCK = 2; // tiles per block side
export type BlockKey = string; // "bx,by"

export const blockKey = (bx: number, by: number): BlockKey => `${bx},${by}`;
export const parseBlockKey = (k: BlockKey) => {
  const [bx, by] = k.split(',').map(Number);
  return { bx, by };
};
export const blockOfTile = (x: number, y: number) => ({ bx: Math.floor(x / BLOCK), by: Math.floor(y / BLOCK) });

/** Square plot of `size` tiles starting at the origin, as block keys. */
export function squareBlocks(size: number): BlockKey[] {
  const n = Math.ceil(size / BLOCK);
  const out: BlockKey[] = [];
  for (let bx = 0; bx < n; bx++) for (let by = 0; by < n; by++) out.push(blockKey(bx, by));
  return out;
}

/** Owned blocks of a layout. Older saves without `plots` own their legacy square. */
export function ownedBlocks(h: Pick<HouseLayout, 'land' | 'plots'>): BlockKey[] {
  return h.plots && h.plots.length ? h.plots : squareBlocks(h.land);
}

const setCache = new WeakMap<object, Set<string>>();
function ownedSet(h: Pick<HouseLayout, 'land' | 'plots'>): Set<string> {
  const key = (h.plots ?? h) as object;
  let s = setCache.get(key);
  if (!s) {
    s = new Set(ownedBlocks(h));
    setCache.set(key, s);
  }
  return s;
}

export function ownsBlock(h: Pick<HouseLayout, 'land' | 'plots'>, bx: number, by: number) {
  return ownedSet(h).has(blockKey(bx, by));
}
/** Is tile (x,y) on owned land? */
export function ownsTile(h: Pick<HouseLayout, 'land' | 'plots'>, x: number, y: number) {
  if (!h.plots || !h.plots.length) return x >= 0 && y >= 0 && x < h.land && y < h.land;
  const { bx, by } = blockOfTile(x, y);
  return ownsBlock(h, bx, by);
}

export interface Bounds {
  x0: number; // tiles, inclusive
  y0: number;
  x1: number; // tiles, exclusive
  y1: number;
}
export function landBounds(h: Pick<HouseLayout, 'land' | 'plots'>): Bounds {
  let bx0 = Infinity,
    by0 = Infinity,
    bx1 = -Infinity,
    by1 = -Infinity;
  for (const k of ownedBlocks(h)) {
    const { bx, by } = parseBlockKey(k);
    bx0 = Math.min(bx0, bx);
    by0 = Math.min(by0, by);
    bx1 = Math.max(bx1, bx + 1);
    by1 = Math.max(by1, by + 1);
  }
  if (!Number.isFinite(bx0)) return { x0: 0, y0: 0, x1: h.land, y1: h.land };
  return { x0: bx0 * BLOCK, y0: by0 * BLOCK, x1: bx1 * BLOCK, y1: by1 * BLOCK };
}

/** Owned area in tiles. */
export const landArea = (h: Pick<HouseLayout, 'land' | 'plots'>) => (h.plots && h.plots.length ? h.plots.length * BLOCK * BLOCK : h.land * h.land);

/* ───────── milestones (Method B) ───────── */

export interface LandTier {
  id: string;
  name: string;
  span: number; // max bounding width/height in tiles
  level: number; // player level that unlocks it
}
export const LAND_TIERS: readonly LandTier[] = LAND.tiers;

/** Largest tier the player has unlocked. Legacy plots are always honoured. */
export function currentTier(studyMin: number): LandTier {
  const lvl = stepFromMinutes(studyMin);
  return [...LAND_TIERS].reverse().find((t) => lvl >= t.level) ?? LAND_TIERS[0];
}
export function nextTier(studyMin: number): LandTier | undefined {
  const lvl = stepFromMinutes(studyMin);
  return LAND_TIERS.find((t) => t.level > lvl);
}
/** Max bounding span (tiles) allowed for this player. */
export function maxSpan(h: Pick<HouseLayout, 'land' | 'plots'>, studyMin: number) {
  const b = landBounds(h);
  return Math.max(currentTier(studyMin).span, b.x1 - b.x0, b.y1 - b.y0);
}

/* ───────── pricing ───────── */

/** Price of the n-th purchased block (0-based, counting only blocks beyond the starter plot). */
export function blockPrice(n: number): number {
  for (const band of LAND.priceBands) if (n < band.until) return Math.min(LAND.maxBlockPrice, band.base + (n - band.from) * band.step);
  const last = LAND.priceBands[LAND.priceBands.length - 1];
  return Math.min(LAND.maxBlockPrice, last.base + (n - last.from) * last.step);
}
/** Blocks bought so far (owned minus the free starter blocks). */
export const purchasedCount = (h: Pick<HouseLayout, 'land' | 'plots'>) => Math.max(0, ownedBlocks(h).length - LAND.starterBlocks);

/** Total price for buying `count` more blocks now; bundles of ≥ LAND.bundleMin get the bundle discount. */
export function quote(h: Pick<HouseLayout, 'land' | 'plots'>, count: number) {
  const start = purchasedCount(h);
  let total = 0;
  for (let i = 0; i < count; i++) total += blockPrice(start + i);
  const discount = count >= LAND.bundleMin ? Math.floor((total * LAND.bundleDiscountPct) / 100) : 0;
  return { total: total - discount, before: total, discount };
}

/* ───────── rules (Method A) ───────── */

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export interface LandCheck {
  ok: boolean;
  reason?: string;
}

function spanAfter(h: Pick<HouseLayout, 'land' | 'plots'>, add: BlockKey[]) {
  const all = [...ownedBlocks(h), ...add].map(parseBlockKey);
  const xs = all.map((b) => b.bx);
  const ys = all.map((b) => b.by);
  return { w: (Math.max(...xs) - Math.min(...xs) + 1) * BLOCK, h: (Math.max(...ys) - Math.min(...ys) + 1) * BLOCK };
}

/**
 * Validates a purchase of one or more blocks: within the world limits, not
 * already owned, no duplicates, every block connected to owned land (directly
 * or through other blocks in the same purchase), and within the tier span.
 */
export function canBuyBlocks(h: Pick<HouseLayout, 'land' | 'plots'>, blocks: BlockKey[], studyMin: number): LandCheck {
  if (!blocks.length) return { ok: false, reason: 'Pick some land first.' };
  if (new Set(blocks).size !== blocks.length) return { ok: false, reason: 'That block is listed twice.' };
  for (const k of blocks) {
    if (!/^-?\d{1,2},-?\d{1,2}$/.test(k)) return { ok: false, reason: 'Unknown land block.' };
    const { bx, by } = parseBlockKey(k);
    if (Math.abs(bx) > LAND.worldLimitBlocks || Math.abs(by) > LAND.worldLimitBlocks) return { ok: false, reason: 'That’s past the edge of the map.' };
    if (ownsBlock(h, bx, by)) return { ok: false, reason: 'You already own this land.' };
  }
  // connectivity: grow from owned land
  const owned = new Set(ownedBlocks(h));
  let left = [...blocks];
  let progressed = true;
  while (left.length && progressed) {
    progressed = false;
    left = left.filter((k) => {
      const { bx, by } = parseBlockKey(k);
      if (N4.some(([dx, dy]) => owned.has(blockKey(bx + dx, by + dy)))) {
        owned.add(k);
        progressed = true;
        return false;
      }
      return true;
    });
  }
  if (left.length) return { ok: false, reason: 'New land has to connect to your plot.' };
  const sp = spanAfter(h, blocks);
  const limit = maxSpan(h, studyMin);
  if (sp.w > limit || sp.h > limit) {
    const nt = nextTier(studyMin);
    return { ok: false, reason: nt ? `Study ${unlockHours(nt.level)} h in total to grow past ${limit}×${limit} (${nt.name}).` : `Your plot can be at most ${limit}×${limit}.` };
  }
  return { ok: true };
}

/** Neighbouring blocks that can be bought right now (shown with dashed outlines). */
export function expansionCandidates(h: Pick<HouseLayout, 'land' | 'plots'>, studyMin: number): BlockKey[] {
  const owned = ownedBlocks(h);
  const set = new Set(owned);
  const out = new Set<BlockKey>();
  for (const k of owned) {
    const { bx, by } = parseBlockKey(k);
    for (const [dx, dy] of N4) {
      const nk = blockKey(bx + dx, by + dy);
      if (!set.has(nk) && !out.has(nk) && canBuyBlocks(h, [nk], studyMin).ok) out.add(nk);
    }
  }
  return [...out];
}

/** Neighbouring blocks blocked only by the tier span (shown as "unlocks at level N"). */
export function lockedCandidates(h: Pick<HouseLayout, 'land' | 'plots'>, studyMin: number): BlockKey[] {
  const owned = ownedBlocks(h);
  const set = new Set(owned);
  const ok = new Set(expansionCandidates(h, studyMin));
  const out = new Set<BlockKey>();
  for (const k of owned) {
    const { bx, by } = parseBlockKey(k);
    for (const [dx, dy] of N4) {
      const nk = blockKey(bx + dx, by + dy);
      if (!set.has(nk) && !ok.has(nk) && Math.abs(bx + dx) <= LAND.worldLimitBlocks && Math.abs(by + dy) <= LAND.worldLimitBlocks) out.add(nk);
    }
  }
  return [...out];
}

/**
 * Milestone bundle: fill a `span`×`span` square that contains the current
 * plot (anchored at its top-left). Returns the blocks still missing, or null
 * if the plot doesn't fit inside such a square.
 */
export function tierBundle(h: Pick<HouseLayout, 'land' | 'plots'>, span: number): BlockKey[] | null {
  const b = landBounds(h);
  if (b.x1 - b.x0 > span || b.y1 - b.y0 > span) return null;
  const n = Math.ceil(span / BLOCK);
  const bx0 = b.x0 / BLOCK;
  const by0 = b.y0 / BLOCK;
  const out: BlockKey[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!ownsBlock(h, bx0 + i, by0 + j)) out.push(blockKey(bx0 + i, by0 + j));
  return out;
}

/** Adds blocks to a layout (after validation/payment). */
export function withBlocks<T extends Pick<HouseLayout, 'land' | 'plots'>>(h: T, blocks: BlockKey[]): T {
  const plots = Array.from(new Set([...ownedBlocks(h), ...blocks])).sort();
  const b = landBounds({ land: h.land, plots });
  return { ...h, plots, land: Math.max(h.land, b.x1 - Math.min(0, b.x0), b.y1 - Math.min(0, b.y0)) };
}
