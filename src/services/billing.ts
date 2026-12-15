/**
 * StudyLand Plus on the client. Reads entitlements and billing history from the
 * server and asks the billing Edge Functions to start or change a subscription
 * (Paddle Billing).
 *
 * Nothing here can grant Plus: `my_entitlements()` is computed by the database
 * from subscriptions that only the verified webhook or a server-side re-read
 * from Paddle writes. Guests and offline users are always on Free (they can
 * still preview everything).
 */
import { supabase } from './supabase';
import { openCheckout, paddleConfigured, previewPrices, type CheckoutOutcome, type LocalPrice } from './paddle';
import { useAuth } from '@/stores/auth';
import { FREE_ENTITLEMENTS, PLANS, type BillingInterval, type Entitlements, type PlanDef, type PlanId, type SubStatus, type TrialBlock } from '@/game/plans';

const active = () => (supabase && useAuth.getState().user ? supabase : null);

export interface BillingInvoice {
  id: string;
  amount_cents: number;
  tax_cents: number | null;
  refunded_cents: number;
  currency: string;
  status: string;
  period_start: string | null;
  period_end: string | null;
  invoice_number: string | null;
  created_at: string;
}

export interface BillingAdjustment {
  id: string;
  transaction_id: string;
  action: string;
  type: string | null;
  status: string;
  amount_cents: number;
  currency: string;
  created_at: string;
}

export type ClientEntitlements = Entitlements & { canCheckout: boolean; ageGroup: string | null; livemode: boolean; nextBilledAt: number | null; scheduledChange: { action: string; effective_at: string } | null };

export interface BillingSnapshot {
  entitlements: ClientEntitlements;
  subscription: {
    plan_id: PlanId;
    status: string;
    billing_interval: BillingInterval | null;
    current_period_start: string | null;
    current_period_end: string | null;
    scheduled_change: { action: string; effective_at: string } | null;
    next_billed_at: string | null;
    paused_at: string | null;
    canceled_at: string | null;
    revoked_at: string | null;
    revoke_reason: string | null;
    /** the price this member agreed to (kept when the plan's price changes) */
    agreed_amount?: number | null;
    agreed_currency?: string | null;
    earlier_price?: boolean;
  } | null;
  invoices: BillingInvoice[];
  adjustments: BillingAdjustment[];
  hasCustomer: boolean;
}

type RawEnt = {
  plus: boolean;
  paid?: boolean;
  trial?: { days: number; ends_at: string | null; blocked: TrialBlock | null };
  plan: PlanId;
  status: SubStatus;
  interval?: BillingInterval | null;
  period_end: string | null;
  next_billed_at?: string | null;
  cancel_at_period_end: boolean;
  scheduled_change?: { action: string; effective_at: string } | null;
  grace_until?: string | null;
  lapsed: boolean;
  can_checkout?: boolean;
  age_group?: string | null;
  livemode?: boolean;
};

export const GUEST_ENTITLEMENTS: ClientEntitlements = { ...FREE_ENTITLEMENTS, canCheckout: false, ageGroup: null, livemode: false, nextBilledAt: null, scheduledChange: null };

const ms = (s: string | null | undefined) => (s ? Date.parse(s) : null);

function readEnt(e: RawEnt | null | undefined): ClientEntitlements {
  if (!e) return GUEST_ENTITLEMENTS;
  return {
    plus: !!e.plus,
    // a server from before migration 0028 has no trials: Plus there always means paid
    paid: e.paid ?? !!e.plus,
    trial: e.trial ? { days: e.trial.days, endsAt: ms(e.trial.ends_at), blocked: e.trial.blocked } : undefined,
    plan: e.plan ?? 'free',
    status: e.status ?? 'none',
    interval: e.interval ?? null,
    periodEnd: ms(e.period_end),
    nextBilledAt: ms(e.next_billed_at),
    cancelAtPeriodEnd: !!e.cancel_at_period_end,
    scheduledChange: e.scheduled_change ?? null,
    graceUntil: ms(e.grace_until),
    lapsed: !!e.lapsed,
    source: 'server',
    canCheckout: !!e.can_checkout,
    ageGroup: e.age_group ?? null,
    livemode: !!e.livemode,
  };
}

export class BillingUnavailable extends Error {}

async function call<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const sb = active();
  if (!sb) throw new BillingUnavailable('Sign in to manage StudyLand Plus.');
  const { data, error } = await sb.functions.invoke(fn, { body });
  if (error) {
    // Edge function errors carry a friendly message in the JSON body
    let msg = 'Something went wrong. You have not been charged.';
    try {
      const ctx = (error as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.message) msg = j.message;
    } catch {
      /* keep default */
    }
    throw new Error(msg);
  }
  return data as T;
}

const httpsOnly = (u: unknown): string | null => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);

/** Server plan rows (prices + Paddle price ids). */
let planCache: Promise<{ plans: Record<PlanId, PlanDef>; priceIds: Partial<Record<PlanId, string>> }> | null = null;
function loadPlans() {
  if (planCache) return planCache;
  planCache = (async () => {
    const sb = supabase;
    if (!sb) return { plans: PLANS, priceIds: {} };
    const { data } = await sb.from('billing_plans').select('id, name, amount_cents, currency, billing_interval, provider_price_id').eq('active', true);
    if (!data?.length) return { plans: PLANS, priceIds: {} };
    const plans = { ...PLANS };
    const priceIds: Partial<Record<PlanId, string>> = {};
    for (const r of data as Array<{ id: PlanId; name: string; amount_cents: number; currency: 'usd'; billing_interval: BillingInterval | null; provider_price_id: string | null }>) {
      if (plans[r.id]) plans[r.id] = { ...plans[r.id], name: r.name, amount: r.amount_cents, currency: r.currency, interval: r.billing_interval };
      if (r.provider_price_id) priceIds[r.id] = r.provider_price_id;
    }
    return { plans, priceIds };
  })().catch(() => {
    planCache = null;
    return { plans: PLANS, priceIds: {} };
  });
  return planCache;
}

export type LocalPrices = Partial<Record<Exclude<PlanId, 'free'>, LocalPrice>>;

export const billing = {
  available: () => !!active(),
  /** Can a checkout be opened from this build at all? */
  checkoutReady: () => paddleConfigured && !!supabase,

  async entitlements(): Promise<ClientEntitlements> {
    const sb = active();
    if (!sb) return GUEST_ENTITLEMENTS;
    const { data, error } = await sb.rpc('my_entitlements');
    if (error) return { ...GUEST_ENTITLEMENTS, source: 'offline' };
    return readEnt(data as RawEnt);
  },

  async snapshot(): Promise<BillingSnapshot | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await sb.rpc('my_billing');
    if (error || !data) return null;
    const d = data as { entitlements: RawEnt; subscription: BillingSnapshot['subscription']; invoices: BillingInvoice[]; adjustments?: BillingAdjustment[]; has_customer: boolean };
    return { entitlements: readEnt(d.entitlements), subscription: d.subscription, invoices: d.invoices ?? [], adjustments: d.adjustments ?? [], hasCustomer: d.has_customer };
  },

  /** Start the card-free Plus week. Resolves with the new entitlements; throws when it can't start. */
  async startTrial(): Promise<ClientEntitlements> {
    const sb = active();
    if (!sb) throw new BillingUnavailable('Sign in first, so your week is saved to your account.');
    const { data, error } = await sb.rpc('start_plus_trial');
    if (error) throw new Error(/study-first/.test(error.message) ? 'Finish one focus session first, then your week can start.' : 'Your free week couldn’t start just now. Nothing was used.');
    return readEnt(data as RawEnt);
  },

  /** Server prices (fall back to the configured USD proposal when offline). */
  async plans(): Promise<Record<PlanId, PlanDef>> {
    return (await loadPlans()).plans;
  },

  /** Paddle's localized prices (currency + tax for this visitor), or {} if unavailable. */
  async localPrices(): Promise<LocalPrices> {
    if (!paddleConfigured) return {};
    const { priceIds } = await loadPlans();
    const ids = (['plus-monthly', 'plus-yearly'] as const).map((p) => priceIds[p]).filter(Boolean) as string[];
    if (!ids.length) return {};
    try {
      const byPrice = await previewPrices(ids);
      const out: LocalPrices = {};
      for (const p of ['plus-monthly', 'plus-yearly'] as const) {
        const id = priceIds[p];
        if (id && byPrice[id]) out[p] = byPrice[id];
      }
      return out;
    } catch {
      return {};
    }
  },

  /**
   * Open Paddle Checkout for a plan. Resolves with what the buyer did. A
   * completed checkout is then confirmed server-side (`confirm`); Plus is
   * never granted from here.
   */
  async checkout(plan: Exclude<PlanId, 'free'>, opts: { onPaymentFailed?: () => void } = {}): Promise<CheckoutOutcome> {
    const r = await call<{ transactionId: string }>('billing-checkout', { plan });
    if (!r?.transactionId || !/^txn_[a-z0-9]+$/i.test(r.transactionId)) throw new Error('Checkout could not be opened.');
    const outcome = await openCheckout(r.transactionId, { onPaymentFailed: opts.onPaymentFailed });
    if (outcome.kind === 'completed') {
      // tells the server "payment step finished" (shows a pending state; grants nothing)
      await active()?.rpc('mark_checkout_paid', { p_transaction: outcome.transactionId });
    }
    return outcome;
  },
  /** Ask the server to verify a finished checkout with Paddle and save the subscription. */
  confirm: (transactionId: string) => call<{ confirmed: boolean; status?: string }>('billing-manage', { action: 'confirm', transactionId }),
  cancel: () => call<{ ok: true }>('billing-manage', { action: 'cancel' }),
  resume: () => call<{ ok: true }>('billing-manage', { action: 'resume' }),
  switchPlan: (plan: Exclude<PlanId, 'free'>) => call<{ ok: true }>('billing-manage', { action: 'switch', plan }),
  restore: () => call<{ restored: number }>('billing-manage', { action: 'restore' }),
  /** Paddle customer portal links (overview, update payment method, cancel). */
  async portal() {
    const r = await call<{ url: string; paymentMethodUrl: string | null; cancelUrl: string | null }>('billing-manage', { action: 'portal' });
    return { url: httpsOnly(r?.url), paymentMethodUrl: httpsOnly(r?.paymentMethodUrl), cancelUrl: httpsOnly(r?.cancelUrl) };
  },
  /** A short-lived PDF link for one of your payments. */
  async invoice(transactionId: string) {
    const r = await call<{ url: string }>('billing-manage', { action: 'invoice', transactionId });
    return httpsOnly(r?.url);
  },
};
