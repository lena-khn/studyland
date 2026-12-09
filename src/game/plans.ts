/**
 * StudyLand plans: Free and StudyLand Plus.
 *
 * This file is the one place that says what costs money and what each plan
 * includes. Nothing else in the app hardcodes a price, an interval or a
 * "premium" id: screens read PLANS / PLUS_CONTENT through the helpers below.
 *
 * Mirrored on the server by `billing_plans` and `plus_content` in
 * supabase/migrations/0020_subscriptions.sql. **Server values win**: the
 * client only uses this to draw the paywall and the little Plus marks.
 * Entitlements themselves always come from the server (`my_entitlements()`),
 * never from this file, so editing it can't unlock anything.
 *
 * Prices are proposals (Dec 2026) and stay adjustable. Change them here AND in
 * the `billing_plans` seed, then create matching prices at the payment provider.
 */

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
    amount: 499,
    currency: 'usd',
    interval: 'month',
    renewal: 'Renews every month until you cancel. Cancel any time; Plus stays until the end of the month you paid for.',
  },
  'plus-yearly': {
    id: 'plus-yearly',
    name: 'StudyLand Plus · Yearly',
    amount: 3999,
    currency: 'usd',
    interval: 'year',
    renewal: 'Renews every year until you cancel. Cancel any time; Plus stays until the end of the year you paid for.',
  },
};

export const PAID_PLANS: PlanId[] = ['plus-monthly', 'plus-yearly'];

/** "$4.99" */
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

/** Yearly price spread per month, for comparison only ("about $3.33 a month"). */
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
 * Everything that is Plus-only, by kind. Free content is everything else, and
 * nothing that was free before Plus existed appears here (only new content).
 */
export const PLUS_CONTENT: Record<PlusKind, readonly string[]> = {
  /** new catalog items (furniture, architecture, garden) — see engine/catalog "Plus collections" */
  item: [
    'plus-writing-desk', 'plus-velvet-sofa', 'plus-reading-chair', 'plus-arched-bookcase', 'plus-glass-lamp', 'plus-terrarium',
    'plus-tea-cart', 'plus-globe', 'plus-garden-arbor', 'plus-koi-pond', 'plus-topiary', 'plus-garden-lanterns',
    'plus-paint-forest', 'plus-paint-dusk',
    // Exterior Studio
    'plus-roof-kawara', 'plus-roof-victorian', 'plus-facade-shingle', 'plus-roofc-verdigris', 'plus-decor-trim',
  ],
  /** premium study rooms (full café room in a different place and light) */
  environment: ['tokyo-rain', 'botanical', 'midnight-library', 'mountain-cabin', 'sakura-garden', 'bookstore', 'seaside-cafe', 'winter-lodge', 'night-train'],
  /** companion coats: Plus editions of a companion */
  coat: ['coat-midnight', 'coat-snow', 'coat-sakura', 'coat-moss', 'coat-honey', 'coat-dusk'],
  /** ambient sound collections */
  sound: [
    'plus-tokyo-night', 'plus-greenhouse-mist', 'plus-library-hush', 'plus-cabin-snow', 'plus-sea-cafe', 'plus-train-rain',
    // the sounds themselves
    'train', 'chimes', 'stream', 'pages', 'city',
  ],
  /** features, not content */
  feature: ['advanced-stats', 'large-rooms'],
  /** companion species beyond the starters (still adopted with Study Points) */
  companion: ['fox', 'llama', 'capybara', 'cloud'],
  /** animated focus activities: three stay free (studying, reading, baking) */
  activity: ['gardening', 'cooking', 'painting', 'building', 'knitting', 'fishing'],
  /** avatar wardrobe */
  hair: ['braids', 'puffs'],
  outfit: ['cardigan', 'pajamas'],
  hat: ['beret', 'bucket'],
  glasses: ['heart'],
  bag: ['satchel'],
  expression: ['wink', 'shy'],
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
    statsDays: 90,
  },
  plus: {
    roomCapacity: 12,
    statsDays: 365,
  },
} as const;

/* ───────────────────────── entitlements (from the server) ───────────────────────── */

/**
 * What the account's subscription is doing, as the server reports it:
 * none · checkout_pending · trialing · active · scheduled_cancel · past_due ·
 * paused · canceled (ended, kept history) · expired · refunded.
 */
export type SubStatus = 'none' | 'checkout_pending' | 'trialing' | 'active' | 'scheduled_cancel' | 'past_due' | 'paused' | 'canceled' | 'expired' | 'refunded' | 'incomplete';

export interface Entitlements {
  plus: boolean;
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
  'basic-stats',
  'study-rooms',
  'messaging',
  'town',
] as const;

/* ───────────────────────── comparison (paywall + pricing page) ───────────────────────── */

export interface CompareRow {
  label: string;
  free: string | boolean;
  plus: string | boolean;
}

export const COMPARE: CompareRow[] = [
  { label: 'Focus sessions, planner & Study Points', free: 'Unlimited', plus: 'Unlimited' },
  { label: 'Your land, house & Town', free: true, plus: true },
  { label: 'Study rooms you host', free: 'Up to 6 people', plus: 'Up to 12 people' },
  { label: 'Focus activities', free: '3 animated activities', plus: 'All 9 activities' },
  { label: 'Avatar wardrobe', free: 'Essential styles', plus: '+ Plus hair, outfits & accessories' },
  { label: 'Community, messages & achievements', free: true, plus: true },
  { label: 'Furniture, houses & garden', free: 'Essential collection', plus: '+ Plus collections' },
  { label: 'Companions', free: '10 friends to adopt', plus: '+ 4 Plus species & coats' },
  { label: 'Study room places', free: '13 places', plus: '+ 9 Plus places' },
  { label: 'Ambient sounds', free: 'Essential mixes', plus: '+ Plus collections' },
  { label: 'Progress', free: 'Last 90 days', plus: 'A full year + insights' },
];

/** Short lines for the "what you get" list, in the order the paywall shows them. */
export const PLUS_HIGHLIGHTS = [
  { id: 'rooms', title: 'Nine more places to study', body: 'Rainy Tokyo, a midnight library, a winter lodge and more. Friends you invite come in free.' },
  { id: 'home', title: 'Plus collections', body: 'A writing bureau, a velvet sofa, a koi pond, a wisteria arbour and more, bought with Study Points.' },
  { id: 'friends', title: 'More companions, coats & wardrobe', body: 'A fox, llama, capybara and cloud friend, six coats, and new hair, outfits and accessories.' },
  { id: 'insight', title: 'Every focus activity, a year of progress', body: 'All nine animated activities, Plus sounds, your best focus hours and subject trends.' },
] as const;
