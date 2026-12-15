/**
 * The feature registry: who can do what, and how often. The one place limits live on the client.
 *
 * Every feature is in exactly one of five tiers:
 *   unlimited   free for everyone, no limit
 *   limited     free with a cap that doesn't run out (rooms, land) or that refills (weekly hosting)
 *   trial-once  one free use (per season, for seasons), then Plus
 *   trial-three three free uses, then Plus
 *   plus        Plus only; previewing is always allowed
 *
 * Mirrored by `feature_limits` (supabase/migrations/0026_feature_access.sql), and the **database wins**:
 * `my_feature_access()` returns the limits it enforces and the app shows those. Change a number with
 *   update feature_limits set free_limit = 5 where feature_id = 'custom-weather';
 * and change the default here too, so signed-out visitors and the pricing page agree (a test compares them).
 *
 * `planned` features are ideas with no implementation. They are never shown, sold or counted.
 */

export type AccessTier = 'unlimited' | 'limited' | 'trial-once' | 'trial-three' | 'plus';
/** How a limit is counted. `total`: what you have now. `lifetime`: uses, ever. `week`: uses since Monday (UTC). */
export type LimitPeriod = 'total' | 'lifetime' | 'week';

export interface FeatureRule {
  id: string;
  name: string;
  tier: AccessTier;
  /** null = no limit */
  free: number | null;
  plus: number | null;
  period?: LimitPeriod;
  /** the limit applies to each key separately (each season has its own try) */
  perKey?: boolean;
  /** a use stopped within this many minutes doesn't count */
  graceMin?: number;
  /** who records a use: the app asks first (`begin`), or the database does it as part of the action */
  counted?: 'begin' | 'server';
  /** where the limit holds. `server`: the database refuses. `app`: drawn and stored on this device only, so the app does. */
  enforced: 'server' | 'app' | 'none';
  /** "3 free sessions": what one use is called */
  unit?: string;
  planned?: boolean;
}

const free = (id: string, name: string): FeatureRule => ({ id, name, tier: 'unlimited', free: null, plus: null, enforced: 'none' });
const plusOnly = (id: string, name: string, enforced: 'server' | 'app'): FeatureRule => ({ id, name, tier: 'plus', free: 0, plus: null, enforced });
const planned = (id: string, name: string): FeatureRule => ({ id, name, tier: 'plus', free: 0, plus: 0, enforced: 'none', planned: true });

const RULES = [
  // 1 · unlimited free
  free('focus-timer', 'Focus timer'),
  free('planner', 'Planner & tasks'),
  free('join-rooms', 'Joining study rooms'),
  free('friends', 'Friends & messaging'),
  free('community', 'Community'),
  free('progress-totals', 'Progress totals & data export'),
  free('safety', 'Privacy, reporting & blocking'),
  free('accessibility', 'Accessibility'),
  free('account', 'Account management'),

  // 2 · limited free
  { id: 'host-sessions', name: 'Hosted study sessions', tier: 'limited', free: 3, plus: null, period: 'week', graceMin: 5, counted: 'server', enforced: 'server', unit: 'session' },
  { id: 'house-rooms', name: 'Rooms in your house', tier: 'limited', free: 3, plus: null, period: 'total', enforced: 'server', unit: 'room' },
  { id: 'land-blocks', name: 'Extra land', tier: 'limited', free: 3, plus: null, period: 'total', enforced: 'server', unit: 'patch' },
  { id: 'design-presets', name: 'Saved house designs', tier: 'limited', free: 1, plus: 20, period: 'total', enforced: 'server', unit: 'design' },
  { id: 'companions', name: 'Companions', tier: 'limited', free: 1, plus: null, period: 'total', enforced: 'server', unit: 'companion' },
  { id: 'active-companions', name: 'Companions on your land at once', tier: 'limited', free: 1, plus: 3, period: 'total', enforced: 'server', unit: 'companion' },
  { id: 'shared-homes', name: 'Opening a shared home', tier: 'limited', free: 0, plus: 1, period: 'total', enforced: 'server', unit: 'home' },
  { id: 'timer-presets', name: 'Saved timers', tier: 'limited', free: 2, plus: null, period: 'total', enforced: 'app', unit: 'timer' },
  { id: 'exam-countdowns', name: 'Exam countdowns', tier: 'limited', free: 1, plus: null, period: 'total', enforced: 'app', unit: 'exam' },
  { id: 'progress-history', name: 'Progress charts', tier: 'limited', free: 7, plus: null, period: 'total', enforced: 'app', unit: 'day' },
  { id: 'ambient-sounds', name: 'Ambient sounds', tier: 'limited', free: 3, plus: null, period: 'total', enforced: 'app', unit: 'sound' },

  // 3 · one free use
  { id: 'focus-report', name: 'Focus report', tier: 'trial-once', free: 1, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'report' },
  { id: 'seasons', name: 'Seasons on your land', tier: 'trial-once', free: 1, plus: null, period: 'lifetime', perKey: true, counted: 'begin', enforced: 'app', unit: 'visit' },
  { id: 'study-clubs', name: 'Study club clubhouse', tier: 'trial-once', free: 1, plus: 3, period: 'lifetime', counted: 'server', enforced: 'server', unit: 'clubhouse' },

  // 4 · three free uses
  { id: 'focus-activities', name: 'Plus focus activities', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', graceMin: 5, counted: 'begin', enforced: 'app', unit: 'session' },
  { id: 'study-places', name: 'Plus study places', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', graceMin: 5, counted: 'server', enforced: 'server', unit: 'session' },
  { id: 'companion-outings', name: 'Companion outings', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'outing' },
  { id: 'exterior-previews', name: 'Plus exteriors on your house', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'preview' },
  { id: 'custom-weather', name: 'Skies over your land', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'sky' },
  { id: 'build-tools', name: 'Restyle & duplicate tools', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'use' },
  { id: 'revision-planner', name: 'Revision planner', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'plan' },
  { id: 'sound-mixes', name: 'Your own sound mixes', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'mix' },
  { id: 'house-styles', name: 'House styles on your land', tier: 'trial-three', free: 3, plus: null, period: 'lifetime', counted: 'begin', enforced: 'app', unit: 'preview' },

  // 5 · Plus only
  plusOnly('collections', 'Furniture, garden & exterior collections', 'server'),
  plusOnly('storeys', 'Second and third storeys', 'server'),
  plusOnly('wardrobe', 'Full avatar wardrobe', 'server'),
  plusOnly('coats', 'Companion coats', 'server'),
  plusOnly('large-rooms', 'Study rooms for up to 12', 'server'),

  // not built: never shown or sold
  planned('properties', 'More than one property'),
  planned('vacation-worlds', 'Vacation worlds'),
] as const satisfies readonly FeatureRule[];

export type FeatureId = (typeof RULES)[number]['id'];
export const ACCESS: readonly FeatureRule[] = RULES;
const BY_ID = new Map<string, FeatureRule>(ACCESS.map((r) => [r.id, r]));
export const rule = (id: FeatureId): FeatureRule => BY_ID.get(id)!;

export const freeLimit = (id: FeatureId) => rule(id).free ?? Infinity;
export const plusLimit = (id: FeatureId) => rule(id).plus ?? Infinity;
const PLURAL: Record<string, string> = { sky: 'skies', patch: 'patches', mix: 'mixes' };
const units = (n: number, unit: string) => (n === 1 ? unit : PLURAL[unit] ?? `${unit}s`);
/** "3 free tries", for the comparison table */
export const tries = (id: FeatureId, word = 'try') => `${freeLimit(id)} free ${freeLimit(id) === 1 ? word : word === 'try' ? 'tries' : `${word}s`}`;

/* ───────────────────────── what's left ───────────────────────── */

/** One feature as the database reports it. */
export interface FeatureUsage {
  /** null = unlimited for this account */
  limit: number | null;
  used: number;
  /** uses per key, for `perKey` features */
  keys?: Record<string, number>;
  /** uses that stay open (previewed pieces, the report), with when they were opened */
  refs?: Record<string, number>;
  /** when a weekly allowance refills (ms) */
  resetsAt?: number | null;
}

export interface Allowance {
  unlimited: boolean;
  limit: number;
  used: number;
  left: number;
  resetsAt: number | null;
}

export function allowance(id: FeatureId, usage: FeatureUsage | undefined, plus: boolean, key?: string): Allowance {
  const r = rule(id);
  const limit = usage ? usage.limit : plus ? r.plus : r.free;
  if (limit === null) return { unlimited: true, limit: Infinity, used: usage?.used ?? 0, left: Infinity, resetsAt: null };
  const used = r.perKey ? (key ? usage?.keys?.[key] ?? 0 : 0) : usage?.used ?? 0;
  return { unlimited: false, limit, used, left: Math.max(0, limit - used), resetsAt: usage?.resetsAt ?? null };
}

/** The line shown before someone starts: "3 free sessions available", "2 of 3 left this week", "Trial completed". */
export function allowanceLabel(id: FeatureId, a: Allowance): string {
  if (a.unlimited) return '';
  const r = rule(id);
  const unit = r.unit ?? 'use';
  if (r.period === 'total') return a.left > 0 ? `${a.used} of ${a.limit} used` : `${a.limit} of ${a.limit} used`;
  if (r.period === 'week') return a.left > 0 ? `${a.left} of ${a.limit} left this week` : 'None left this week';
  if (a.left === 0) return 'Trial completed';
  if (a.left === 1) return `1 free ${unit} ${a.limit === 1 ? 'available' : 'remaining'}`;
  return a.used === 0 ? `${a.limit} free ${units(a.limit, unit)} available` : `${a.left} of ${a.limit} trials remaining`;
}

/* ───────────────────────── rooms in a house ───────────────────────── */
export const roomLimitReason = () => `Free homes have up to ${freeLimit('house-rooms')} rooms.`;
export const landLimitReason = () => `Free lots can grow by ${freeLimit('land-blocks')} patches.`;
