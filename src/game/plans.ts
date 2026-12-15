/**
 * StudyLand plans: Free and StudyLand Plus.
 *
 * This file is the one place that says what costs money and what each plan
 * includes. Nothing else in the app hardcodes a price, an interval or a
 * "premium" id: screens read PLANS / PLUS_CONTENT through the helpers below.
 *
 * Mirrored on the server by `billing_plans` and `plus_content`
 * (supabase/migrations/0020, 0021, 0023 and 0026_feature_access.sql). **Server values win**: the
 * client only uses this to draw the paywall and the little Plus marks.
 * Entitlements themselves always come from the server (`my_entitlements()`),
 * never from this file, so editing it can't unlock anything.
 *
 * Prices live in game/pricing.ts. Screens show `usePlans()` (the server's plans), never PLANS directly.
 */

import { freeLimit, plusLimit, tries } from './access';
import { LAUNCH } from './pricing';
import { featureOn } from './features';

export type PlanId = 'free' | 'plus-monthly' | 'plus-yearly';
export type BillingInterval = 'month' | 'year';

export interface PlanDef {
  id: PlanId;
  name: string;
  /** price in the smallest currency unit (cents) */
  amount: number;
  currency: 'usd';
  interval: BillingInterval | null;
  /** plain-language renewal line, shown next to the price */
  renewal: string;
}

export const PLANS: Record<PlanId, PlanDef> = {
  free: { id: 'free', name: 'StudyLand', amount: 0, currency: 'usd', interval: null, renewal: 'Free forever. No card needed.' },
  'plus-monthly': {
    id: 'plus-monthly',
    name: 'StudyLand Plus · Monthly',
    amount: LAUNCH.monthly,
    currency: LAUNCH.currency,
    interval: 'month',
    renewal: 'Renews every month until you cancel. Cancel any time; Plus stays until the end of the month you paid for.',
  },
  'plus-yearly': {
    id: 'plus-yearly',
    name: 'StudyLand Plus · Yearly',
    amount: LAUNCH.yearly,
    currency: LAUNCH.currency,
    interval: 'year',
    renewal: 'Renews every year until you cancel. Cancel any time; Plus stays until the end of the year you paid for.',
  },
};

export const PAID_PLANS: PlanId[] = ['plus-monthly', 'plus-yearly'];

/** "$3.99" */
export function formatPrice(amount: number, currency = 'usd') {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: 2 }).format(amount / 100);
}

/**
 * The yearly saving against twelve monthly payments, computed from the real
 * prices (never a made-up "was" price). Returns 0 if yearly isn't cheaper.
 */
export function yearlySavingPct(plans: Record<PlanId, PlanDef> = PLANS) {
  const m = plans['plus-monthly'].amount * 12;
  const y = plans['plus-yearly'].amount;
  return m > 0 && y < m ? Math.round(((m - y) / m) * 100) : 0;
}

/** Yearly price spread per month, for comparison only ("about $2.50 a month"). */
export const perMonth = (p: PlanDef) => (p.interval === 'year' ? Math.round(p.amount / 12) : p.amount);

/* ───────────────────────── who may buy ───────────────────────── */

/**
 * Purchase protections. Under-13s never see a checkout. Teens see the paywall
 * as a preview with a note to ask a parent or guardian, who completes checkout
 * from their own adult account or device. Enforced again by the checkout
 * function on the server.
 */
export const PURCHASE_RULES = {
  /** age groups that may start a checkout themselves */
  canCheckout: ['adult'] as const,
  /** age groups that see the paywall at all (children see nothing premium-related) */
  seesPlus: ['adult', 'teen'] as const,
};

/* ───────────────────────── what Plus includes ───────────────────────── */

export type PlusKind =
  | 'item'
  | 'environment'
  | 'coat'
  | 'sound'
  | 'feature'
  | 'companion'
  | 'activity'
  | 'hair'
  | 'outfit'
  | 'hat'
  | 'glasses'
  | 'bag'
  | 'expression';

/**
 * Everything outside the Free plan, by kind. Free content is everything else. What can be
 * *tried* on Free, and how often, lives in game/access.ts (the feature registry).
 *
 * Since Dec 2026 this includes pieces that used to be free. Anyone who already owns, wears or
 * has placed one keeps it: only buying, choosing or adopting a new one needs Plus.
 */
export const PLUS_CONTENT: Record<PlusKind, readonly string[]> = {
  /**
   * Catalog items outside the free starter collection. The starter collection is everything
   * else: enough to build and furnish a complete home (see plans.test.ts, "starter collection").
   */
  item: [
    // Atelier, Wisteria Garden and the Plus exteriors
    'plus-writing-desk', 'plus-velvet-sofa', 'plus-reading-chair', 'plus-arched-bookcase', 'plus-glass-lamp', 'plus-terrarium',
    'plus-tea-cart', 'plus-globe', 'plus-garden-arbor', 'plus-koi-pond', 'plus-topiary', 'plus-garden-lanterns',
    'plus-paint-forest', 'plus-paint-dusk',
    'plus-roof-kawara', 'plus-roof-victorian', 'plus-facade-shingle', 'plus-roofc-verdigris', 'plus-decor-trim',
    // extra storeys
    'permit-floor-2', 'permit-floor-3',
    // floors, walls, doors & windows
    'floor-walnut', 'floor-pink-tile', 'floor-lav-carpet', 'floor-herringbone', 'path-flowers',
    'wall-pink-dots', 'wall-lav-star', 'wall-brick', 'door-arch', 'window-arch', 'window-round',
    // roofs, colours and outside walls
    'roof-ceramic', 'roof-cream', 'roof-moss', 'roof-pink', 'roof-shake', 'roof-slate',
    'roofc-blue', 'roofc-cedar', 'roofc-charcoal', 'roofc-indigo', 'roofc-moss', 'roofc-pink', 'roofc-plum', 'roofc-red',
    'paint-lav', 'paint-pink', 'paint-sky', 'facade-brick', 'facade-stone', 'facade-timber',
    'decor-shutters', 'decor-ivy', 'decor-weathervane',
    // furniture
    'bathtub', 'bed-canopy', 'bench', 'cat-tree', 'desk-computer', 'desk-laptop', 'display-cabinet', 'easel', 'fireplace', 'loveseat',
    'piano', 'record-player', 'tv-console', 'wardrobe', 'kitchen-shelf', 'mushroom-lamp', 'sconce', 'string-lights',
    'rug-cloud', 'rug-heart', 'mirror', 'painting', 'wall-shelf', 'bunting',
    // plants & garden
    'plant-bonsai', 'plant-ficus', 'plant-hanging', 'plant-lavender', 'plant-palm', 'plant-snake', 'balcony-planter',
    'birdbath', 'camp-tent', 'campfire', 'flower-cart', 'fountain', 'garden-bridge', 'garden-lantern', 'garden-planter', 'log-pile',
    'market-stall', 'mossy-stump', 'patio-set', 'pillar', 'pumpkin-patch', 'street-lamp', 'tree-autumn', 'tree-birch', 'tree-oak',
    'tree-pine', 'tree-sakura',
  ],
  /** premium study rooms (full café room in a different place and light) */
  environment: ['tokyo-rain', 'botanical', 'midnight-library', 'mountain-cabin', 'sakura-garden', 'bookstore', 'seaside-cafe', 'winter-lodge', 'night-train'],
  /** companion coats: Plus editions of a companion */
  coat: ['coat-midnight', 'coat-snow', 'coat-sakura', 'coat-moss', 'coat-honey', 'coat-dusk'],
  /** every ambient sound except the three standard ones (rain, café, brown noise), and the mixer presets */
  sound: [
    'plus-tokyo-night', 'plus-greenhouse-mist', 'plus-library-hush', 'plus-cabin-snow', 'plus-sea-cafe', 'plus-train-rain',
    'train', 'chimes', 'stream', 'pages', 'city',
    'thunder', 'ocean', 'forest', 'birds', 'fireplace', 'wind', 'white', 'keyboard', 'crickets',
  ],
  /** features, not content */
  feature: ['advanced-stats', 'large-rooms'],
  /** every companion except the one you start with; a starter is picked from the species not listed here */
  companion: ['penguin', 'star', 'hamster', 'duckling', 'frog', 'bear', 'llama', 'capybara', 'fox', 'dog', 'cloud'],
  /** animated focus activities: three stay free (studying, reading, baking) */
  activity: ['gardening', 'cooking', 'painting', 'building', 'knitting', 'fishing'],
  /** avatar wardrobe beyond the essentials (textured hairstyles, plain glasses and every colour stay free) */
  hair: ['buns', 'pony'],
  outfit: ['cardigan', 'dress', 'overalls', 'pajamas'],
  hat: ['sunhat', 'beret', 'bucket'],
  glasses: ['heart'],
  bag: ['tote', 'satchel'],
  expression: ['wink', 'joy', 'shy'],
};

/** Avatar fields that are gated, mapped to their registry kind (server trigger mirrors this). */
export const AVATAR_GATES = { hair: 'hair', outfit: 'outfit', hat: 'hat', glasses: 'glasses', bag: 'bag', expression: 'expression' } as const;

/**
 * Fair-downgrade policy for things a member already chose while on Plus:
 * - Persistent things (owned/placed furniture, house paint, a room's place, a
 *   companion's coat or species, avatar pieces) are KEPT exactly as they are.
 *   Changing them away and back needs Plus again.
 * - Per-session choices (focus activity, Plus sounds in the mixer) quietly fall
 *   back to a free choice at the next session.
 */
export const DOWNGRADE_POLICY = {
  keep: ['item', 'environment', 'coat', 'companion', 'hair', 'outfit', 'hat', 'glasses', 'bag', 'expression'] as PlusKind[],
  resetNextSession: ['activity', 'sound'] as PlusKind[],
};

const SETS = Object.fromEntries(Object.entries(PLUS_CONTENT).map(([k, v]) => [k, new Set(v)])) as Record<PlusKind, Set<string>>;

/** Is this piece of content Plus-only? (Says nothing about whether the user has Plus.) */
export const isPlus = (kind: PlusKind, id: string | null | undefined) => !!id && SETS[kind].has(id);

/* ───────────────────────── limits per plan ───────────────────────── */

export const LIMITS = {
  free: {
    /** people in a private study room you host */
    roomCapacity: 6,
    /** charts and history; today, this week, all-time totals and the data export are always complete */
    statsDays: 7,
  },
  plus: {
    roomCapacity: 12,
    statsDays: 365,
  },
} as const;

/* ───────────────────────── entitlements (from the server) ───────────────────────── */

/**
 * What the account's subscription is doing, as the server reports it:
 * none · trial (the card-free Plus week) · checkout_pending · trialing · active · scheduled_cancel · past_due ·
 * paused · canceled (ended, kept history) · expired · refunded.
 */
export type SubStatus = 'none' | 'trial' | 'checkout_pending' | 'trialing' | 'active' | 'scheduled_cancel' | 'past_due' | 'paused' | 'canceled' | 'expired' | 'refunded' | 'incomplete';

export type TrialBlock = 'off' | 'age' | 'used' | 'subscribed' | 'study-first';

export interface Entitlements {
  /** Plus features are open (a subscription or the card-free week) */
  plus: boolean;
  /** a subscription is being paid for; false during the card-free week */
  paid?: boolean;
  /** the card-free week: how long it is, when it ends or ended, and why it can't be started (null = it can) */
  trial?: { days: number; endsAt: number | null; blocked: TrialBlock | null };
  plan: PlanId;
  status: SubStatus;
  /** end of the paid period (ms); Plus ends here if cancelled */
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  /** had Plus before and it ended: show the gentle "expired" state, never delete anything */
  lapsed: boolean;
  /** where the numbers came from */
  source: 'server' | 'guest' | 'offline';
  /** billing interval of the current subscription */
  interval?: BillingInterval | null;
  /** past_due: Plus stays on until this moment (ms) while the card is retried */
  graceUntil?: number | null;
}

export const FREE_ENTITLEMENTS: Entitlements = {
  plus: false,
  plan: 'free',
  status: 'none',
  periodEnd: null,
  cancelAtPeriodEnd: false,
  lapsed: false,
  source: 'guest',
};

/**
 * A failed re-check (no signal, server hiccup) is not news about the subscription: keep what the
 * server last said, but never past the end of the time it said was paid for (or the grace period).
 * Display only; the database still checks every purchase and save itself.
 */
export function keepIfOffline<T extends Entitlements>(prev: T, next: T, now = Date.now()): T {
  if (next.source !== 'offline' || prev.source !== 'server') return next;
  const until = Math.max(prev.periodEnd ?? 0, prev.graceUntil ?? 0);
  return prev.plus && until <= now ? next : prev;
}

/** Can this user *use* (newly select / buy / place) a piece of content? */
export function canUse(e: Pick<Entitlements, 'plus'>, kind: PlusKind, id: string | null | undefined) {
  return !isPlus(kind, id) || e.plus;
}

/**
 * Things that stay free no matter what: listed so nobody gates them by
 * accident. Checked by plans.test.ts against PLUS_CONTENT.feature.
 */
export const ALWAYS_FREE = [
  'focus-timer',
  'privacy-settings',
  'accessibility',
  'report',
  'block',
  'safety',
  'data-export',
  'account-deletion',
  'planner',
  'basic-stats',
  'join-study-rooms',
  'friends',
  'messaging',
  'community',
  'account-management',
] as const;

/* ───────────────────────── comparison (paywall + pricing page) ───────────────────────── */

export interface CompareRow {
  label: string;
  free: string | boolean;
  plus: string | boolean;
  /** 'plus': what only Plus adds (shown first) · 'both': the basics every plan has */
  group: 'plus' | 'both';
}

export const COMPARE: CompareRow[] = [
  { group: 'plus', label: 'Animated focus activities', free: `3 always free, ${tries('focus-activities').replace(' free', '')} of the other 6`, plus: 'All 9, any time' },
  { group: 'plus', label: 'Plus study places', free: `${tries('study-places')}`, plus: 'All 9, any time' },
  { group: 'plus', label: 'Hosting study rooms', free: `${freeLimit('host-sessions')} sessions a week, up to 6 people`, plus: 'Unlimited, up to 12 people' },
  ...(featureOn('sharedHomes') ? [{ group: 'plus', label: 'Shared homes', free: 'Join friends’ homes', plus: 'Open your own' } as const] : []),
  { group: 'plus', label: 'Companions', free: '1 of 3 starters, yours for good', plus: 'All 14, plus 6 coats' },
  { group: 'plus', label: 'Companions on your land at once', free: `${freeLimit('active-companions')}`, plus: `Up to ${plusLimit('active-companions')}` },
  { group: 'plus', label: 'Companion outings', free: `${tries('companion-outings')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Rooms in your house', free: `Up to ${freeLimit('house-rooms')}`, plus: 'No room limit' },
  { group: 'plus', label: 'Storeys', free: '1', plus: 'Up to 3' },
  { group: 'plus', label: 'Extra land', free: `${freeLimit('land-blocks')} patches`, plus: 'Up to a 24×24 estate' },
  { group: 'plus', label: 'Furniture, garden & exteriors', free: 'Starter collection', plus: 'Every collection' },
  { group: 'plus', label: 'House styles', free: `2, and ${tries('house-styles', 'preview')} of the rest`, plus: 'All of them' },
  { group: 'plus', label: 'Plus exteriors on your own house', free: `${tries('exterior-previews', 'preview')}`, plus: 'Yours to keep' },
  { group: 'plus', label: 'Skies over your land', free: `${tries('custom-weather')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Seasons on your land', free: 'Each season once', plus: 'Unlimited' },
  { group: 'plus', label: 'Restyle & duplicate tools', free: `${tries('build-tools', 'use')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Saved house designs', free: `${freeLimit('design-presets')}`, plus: `${plusLimit('design-presets')}` },
  { group: 'plus', label: 'Avatar wardrobe', free: 'Essentials, try on anything', plus: 'Everything' },
  { group: 'plus', label: 'Ambient sounds', free: '3 sounds', plus: 'All 17' },
  { group: 'plus', label: 'Your own sound mixes', free: `${tries('sound-mixes', 'save')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Progress charts', free: 'Last 7 days and all-time totals', plus: 'Full history' },
  { group: 'plus', label: 'Focus report', free: `${freeLimit('focus-report')} report, kept`, plus: 'Always up to date' },
  { group: 'plus', label: 'Saved timers', free: `${freeLimit('timer-presets')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Exam countdowns', free: `${freeLimit('exam-countdowns')}`, plus: 'Unlimited' },
  { group: 'plus', label: 'Revision planner', free: `${tries('revision-planner', 'plan')}`, plus: 'Unlimited' },
  { group: 'both', label: 'Focus timer, planner & tasks', free: 'Unlimited', plus: 'Unlimited' },
  { group: 'both', label: 'Joining friends’ study rooms', free: 'Unlimited', plus: 'Unlimited' },
  { group: 'both', label: 'Friends, privacy & safety tools', free: true, plus: true },
  { group: 'both', label: 'Study Points & hours studied', free: 'Same for everyone', plus: 'Same for everyone' },
];

/** Short lines for the "what you get" list, in the order the paywall shows them. */
export const PLUS_HIGHLIGHTS = [
  { id: 'home', title: 'A bigger, grander home', body: 'Three storeys, as many rooms as you like, a full estate and every furniture collection.' },
  { id: 'world', title: 'Weather and seasons', body: 'Snow on your roof in July, blossom whenever you need it.' },
  { id: 'friends', title: 'All 14 companions and their outings', body: 'Adopt the whole family, dress them in coats and take them out.' },
  { id: 'rooms', title: 'Nine more places to study', body: 'Host as often as you like. Friends you invite never need Plus.' },
] as const;
