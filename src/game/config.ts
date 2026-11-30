/**
 * Economy configuration. Mirrored in supabase/migrations/0003_functions.sql
 * (`economy_config` table) — server values win for signed-in users.
 */
export const ECONOMY = {
  starterPoints: 60, // welcome gift so the tutorial can place a first few tiles
  focus: {
    fullMinutes: 20, // sessions >= this earn the full reward
    fullPoints: 25,
    shortMinutes: 10, // sessions >= this earn the short reward
    shortPoints: 10,
    xpPerMinute: 1,
    xpCapMinutes: 60, // no extra XP beyond an hour — long sessions aren't "better"
    xpBonus: 5,
  },
  task: { points: 5, xp: 3 },
  breakTaken: { points: 2, xp: 1 },
  dailyGoal: { points: 15, xp: 10 },
  weeklyBalance: { points: 50, xp: 30, daysRequired: 4 },
  together: { points: 10, xp: 5 },
  dailyCaps: {
    focus: 200, // ~8 full sessions
    task: 50,
    break: 10,
  },
} as const;

/** XP needed to reach level n (n >= 1): gentle quadratic curve. */
export function xpForLevel(n: number) {
  return 50 * (n - 1) * n;
}
export function levelFromXp(xp: number) {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  return n;
}
export function levelProgress(xp: number) {
  const lvl = levelFromXp(xp);
  const cur = xpForLevel(lvl);
  const next = xpForLevel(lvl + 1);
  return { level: lvl, into: xp - cur, needed: next - cur, pct: (xp - cur) / (next - cur) };
}

/**
 * Land expansion (configurable). Mirrored by `land_block_price()` and the tier
 * table in supabase/migrations/0005_land_expansion.sql — keep in sync.
 * Land is bought in 2×2-tile blocks; the starter plot is 6×6 (9 blocks).
 */
export const LAND = {
  starterSize: 6,
  starterBlocks: 9,
  /** Blocks may sit at most this far from the origin (in blocks) in any direction. */
  worldLimitBlocks: 20,
  /** Price of the n-th purchased block: base + (n − from) × step within each band. */
  priceBands: [
    { from: 0, until: 8, base: 50, step: 6 }, // first block 50, early blocks 50–92
    { from: 8, until: 40, base: 100, step: 3 }, // medium 100–193
    { from: 40, until: Infinity, base: 200, step: 2 }, // advanced 200+
  ],
  maxBlockPrice: 300,
  /** Milestone bundles of at least this many blocks get a small discount. */
  bundleMin: 4,
  bundleDiscountPct: 10,
  /** Milestones: the max bounding size (tiles) of a plot unlocks with level. */
  tiers: [
    { id: 'starter', name: 'Starter Plot', span: 6, level: 1 },
    { id: 'small', name: 'Small Property', span: 8, level: 2 },
    { id: 'cozy', name: 'Cozy Estate', span: 10, level: 4 },
    { id: 'garden', name: 'Garden Estate', span: 14, level: 7 },
    { id: 'dream', name: 'Dream Property', span: 18, level: 10 },
    { id: 'large', name: 'Large Estate', span: 24, level: 14 },
  ],
} as const;
