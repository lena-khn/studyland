/**
 * Economy configuration. Mirrored in supabase/migrations/0003_functions.sql
 * (`economy_config` table) — server values win for signed-in users.
 */
export const ECONOMY = {
  starterPoints: 60, // welcome gift so the tutorial can place a first few tiles
  focus: {
    fullMinutes: 20, // sessions >= this earn the full reward
    fullPoints: 25, // at least this; then one point per minute…
    maxPoints: 50, // …up to this, so a 50-minute session earns 50 and marathons earn nothing extra
    shortMinutes: 10, // sessions >= this earn the short reward, and count as study time
    shortPoints: 10,
  },
  task: { points: 5 },
  breakTaken: { points: 2 },
  dailyGoal: { points: 15 },
  weeklyBalance: { points: 50, daysRequired: 4 },
  together: { points: 10 },
  dailyCaps: {
    focus: 200, // ~8 full sessions
    task: 50,
    break: 10,
  },
} as const;

/* ───────────── unlocks by hours studied (replaced XP and levels, Dec 2026) ───────────── */

/**
 * New pieces and bigger plots open as your total study time grows. Only focus
 * sessions that count (10+ minutes, see `isCountedSession`) add to it; tasks,
 * breaks, goals and achievements give Study Points but never time.
 *
 * Catalog `requires.level` and `LAND.tiers[].level` name an *unlock step*; this
 * table says how many hours each step needs. Mirrored by `unlock_hours()` in
 * supabase/migrations/0025_hours_unlocks.sql (the server keeps the minutes in
 * `coin_wallets.xp`).
 */
const STEP_HOURS = [0, 0, 2, 5, 10, 15, 20, 30, 40, 50, 60] as const; // index = step
export function unlockHours(step: number): number {
  if (step <= 1) return 0;
  if (step < STEP_HOURS.length) return STEP_HOURS[step];
  return 60 + 15 * (step - 10);
}
/** The highest unlock step reached with this many counted study minutes. */
export function stepFromMinutes(minutes: number): number {
  let n = 1;
  while (n < 100 && unlockHours(n + 1) * 60 <= minutes) n++;
  return n;
}
/** Hours studied, and how far along the way to the next unlock step. */
export function studyProgress(minutes: number) {
  const step = stepFromMinutes(minutes);
  const from = unlockHours(step) * 60;
  const to = unlockHours(step + 1) * 60;
  return { step, hours: minutes / 60, nextHours: to / 60, pct: (minutes - from) / Math.max(1, to - from) };
}
/** "2 h 30 min", "45 min", "12 h" */
export function formatStudyTime(minutes: number) {
  const m = Math.max(0, Math.floor(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r && h < 10 ? `${h} h ${r} min` : `${h} h`;
}
/** "Unlocks at 5 h studied" */
export const unlockLabel = (step: number) => `Unlocks at ${unlockHours(step)} h studied`;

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
  /** Milestones: the max bounding size (tiles) of a plot grows with hours studied (`level` = unlock step). */
  tiers: [
    { id: 'starter', name: 'Starter Plot', span: 6, level: 1 },
    { id: 'small', name: 'Small Property', span: 8, level: 2 },
    { id: 'cozy', name: 'Cozy Estate', span: 10, level: 4 },
    { id: 'garden', name: 'Garden Estate', span: 14, level: 7 },
    { id: 'dream', name: 'Dream Property', span: 18, level: 10 },
    { id: 'large', name: 'Large Estate', span: 24, level: 14 },
  ],
} as const;
