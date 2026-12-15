/**
 * The one place StudyLand's prices are configured for the app.
 *
 * What people see comes from, in order:
 *   1. Paddle's own quote for the visitor (currency, country price and tax): `useLocalPrices`
 *   2. the `billing_plans` table, which checkout uses: `usePlans`
 *   3. LAUNCH below, for builds that can't sell anything yet (no backend, offline)
 * So a screen can never advertise a price that checkout wouldn't charge. To change the price:
 * create the new price in Paddle, run `select billing_set_price(plan, cents, 'pri_…')`, then
 * update LAUNCH to match. Existing subscribers keep the price they agreed to (`billing_prices`).
 */
export const LAUNCH = { currency: 'usd', monthly: 399, yearly: 2999 } as const;

export interface RegionalPrice {
  countries: readonly string[];
  currency: string;
  /** smallest unit of `currency` */
  monthly: number;
  yearly: number;
  /** 'ready': can be entered in Paddle as a country price · 'usd-only': Paddle doesn't list the currency, so it needs a USD amount */
  status: 'ready' | 'usd-only';
}

/**
 * Experiments, not live prices: nothing reads these at runtime. Regional prices are entered as
 * country overrides on the Paddle price, and Paddle then quotes and charges them by itself.
 * Checked Dec 2026 against Paddle's currency list; confirm with GET /currencies before use.
 */
export const REGIONAL: Record<string, RegionalPrice> = {
  UK: { countries: ['GB'], currency: 'gbp', monthly: 349, yearly: 2499, status: 'ready' },
  Europe: { countries: ['DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'IE', 'PT', 'FI', 'GR'], currency: 'eur', monthly: 399, yearly: 2999, status: 'ready' },
  India: { countries: ['IN'], currency: 'inr', monthly: 19900, yearly: 149900, status: 'ready' },
  Pakistan: { countries: ['PK'], currency: 'pkr', monthly: 49900, yearly: 349900, status: 'usd-only' },
  Bangladesh: { countries: ['BD'], currency: 'bdt', monthly: 24900, yearly: 179900, status: 'usd-only' },
};

/** The `unit_price_overrides` body for Paddle's price API, for the countries that are ready. */
export const paddleOverrides = (interval: 'monthly' | 'yearly') =>
  Object.values(REGIONAL)
    .filter((r) => r.status === 'ready')
    .map((r) => ({ country_codes: r.countries, unit_price: { amount: String(r[interval]), currency_code: r.currency.toUpperCase() } }));

/**
 * Permanent cosmetic purchases (they'd stay after a subscription ends). Not approved and not on sale:
 * no checkout exists for them. Kept here so the prices are decided in one place when they are.
 */
export const ONE_TIME_PURCHASES_ENABLED = false;
export const ONE_TIME = {
  companion: 199,
  outfits: 149,
  furniture: 299,
  seasonal: 299,
  architecture: 399,
  'full-collection': 599,
} as const;
