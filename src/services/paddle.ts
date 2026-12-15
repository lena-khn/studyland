/**
 * Paddle.js in the browser: loads Paddle's script on first use, opens the
 * overlay checkout for a server-created transaction, and asks Paddle for
 * localized prices (currency + tax for the visitor's location).
 *
 * Only Paddle's *client-side token* lives here (VITE_PADDLE_CLIENT_TOKEN, it is
 * public by design). API keys and webhook secrets stay in the Edge Functions.
 * A `checkout.completed` event is NOT proof of payment: the app asks the server
 * to verify it and waits for the server's entitlements.
 */

export type PaddleEnv = 'sandbox' | 'production';

const TOKEN = (import.meta.env.VITE_PADDLE_CLIENT_TOKEN as string | undefined)?.trim() || '';
const ENV: PaddleEnv = import.meta.env.VITE_PADDLE_ENV === 'production' ? 'production' : 'sandbox';

/** Is Paddle configured for this build? */
export const paddleConfigured = !!TOKEN;
export const paddleEnv = ENV;

interface PaddleEventData {
  name?: string;
  data?: { transaction_id?: string; status?: string; [k: string]: unknown };
  error?: { detail?: string };
}

interface PriceLine {
  price: { id: string };
  formattedTotals: { subtotal: string; tax: string; total: string };
  totals: { subtotal: string; tax: string; total: string };
}

interface PaddleJs {
  Environment: { set(env: 'sandbox'): void };
  Initialize(opts: { token: string; eventCallback?: (e: PaddleEventData) => void }): void;
  Checkout: { open(opts: Record<string, unknown>): void; close(): void };
  PricePreview(req: { items: Array<{ priceId: string; quantity: number }> }): Promise<{ data: { currencyCode: string; details: { lineItems: PriceLine[] } } }>;
}

declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

type Handler = (e: PaddleEventData) => void;
let handler: Handler | null = null;
let loading: Promise<PaddleJs> | null = null;

function load(): Promise<PaddleJs> {
  if (!paddleConfigured) return Promise.reject(new Error('Payments are not set up on this copy of StudyLand.'));
  if (loading) return loading;
  loading = new Promise<PaddleJs>((resolve, reject) => {
    const ready = () => {
      const P = window.Paddle;
      if (!P) return reject(new Error('Paddle did not load.'));
      if (ENV === 'sandbox') P.Environment.set('sandbox');
      P.Initialize({ token: TOKEN, eventCallback: (e) => handler?.(e) });
      resolve(P);
    };
    if (window.Paddle) return ready();
    const s = document.createElement('script');
    s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    s.async = true;
    s.onload = ready;
    s.onerror = () => {
      loading = null;
      reject(new Error('The secure checkout couldn’t load. Check your connection or ad-blocker and try again.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type CheckoutOutcome = { kind: 'completed'; transactionId: string } | { kind: 'closed' } | { kind: 'failed'; message: string };

/**
 * Open Paddle's overlay for a transaction created by `billing-checkout`.
 * Resolves when the buyer finishes paying, closes the overlay, or it errors.
 * `onPaymentFailed` reports declined cards while the overlay stays open
 * (Paddle lets the buyer try another method).
 */
export async function openCheckout(transactionId: string, opts: { email?: string; onPaymentFailed?: () => void } = {}): Promise<CheckoutOutcome> {
  const P = await load();
  return new Promise<CheckoutOutcome>((resolve) => {
    let done = false;
    const finish = (o: CheckoutOutcome) => {
      if (done) return;
      done = true;
      handler = null;
      resolve(o);
    };
    handler = (e) => {
      switch (e.name) {
        case 'checkout.completed':
          // close our side right away; the overlay shows Paddle's own success briefly
          window.setTimeout(() => P.Checkout.close(), 900);
          finish({ kind: 'completed', transactionId: e.data?.transaction_id ?? transactionId });
          break;
        case 'checkout.payment.failed':
          opts.onPaymentFailed?.();
          break;
        case 'checkout.error':
          finish({ kind: 'failed', message: e.error?.detail ?? 'The checkout ran into a problem. Nothing was charged.' });
          break;
        case 'checkout.closed':
          finish({ kind: 'closed' });
          break;
      }
    };
    P.Checkout.open({
      transactionId,
      settings: {
        displayMode: 'overlay',
        // single page: email (already filled in from the account), card or wallet, pay
        variant: 'one-page',
        theme: 'light',
        locale: navigator.language?.split('-')[0] || 'en',
        allowLogout: false,
        showAddDiscounts: false,
      },
    });
  });
}

export interface LocalPrice {
  currency: string;
  /** what the buyer pays, formatted by Paddle in their currency */
  total: string;
  subtotal: string;
  tax: string;
  /** smallest currency unit, for per-month comparisons */
  totalMinor: number;
}

/** Localized prices for Paddle price ids (tax and currency for the visitor's location). */
export async function previewPrices(priceIds: string[]): Promise<Record<string, LocalPrice>> {
  if (!priceIds.length) return {};
  const P = await load();
  const r = await P.PricePreview({ items: priceIds.map((priceId) => ({ priceId, quantity: 1 })) });
  const out: Record<string, LocalPrice> = {};
  for (const l of r.data.details.lineItems) {
    out[l.price.id] = { currency: r.data.currencyCode, total: l.formattedTotals.total, subtotal: l.formattedTotals.subtotal, tax: l.formattedTotals.tax, totalMinor: Number(l.totals.total) || 0 };
  }
  return out;
}
