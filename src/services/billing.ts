/**
 * StudyLand Plus on the client. Reads entitlements and billing history from the
 * server and asks the billing Edge Functions to start or change a subscription.
 *
 * Nothing here can grant Plus: `my_entitlements()` is computed by the database
 * from subscriptions that only the verified payment webhook writes. Guests and
 * offline users are always on Free (they can still preview everything).
 */
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import { FREE_ENTITLEMENTS, PLANS, type Entitlements, type PlanDef, type PlanId, type SubStatus } from '@/game/plans';

const active = () => (supabase && useAuth.getState().user ? supabase : null);

export interface BillingInvoice {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  period_start: string | null;
  period_end: string | null;
  hosted_url: string | null;
  pdf_url: string | null;
  created_at: string;
}

export interface BillingSnapshot {
  entitlements: Entitlements & { canCheckout: boolean; ageGroup: string | null; livemode: boolean };
  subscription: { plan_id: PlanId; status: SubStatus; current_period_start: string | null; current_period_end: string | null; cancel_at_period_end: boolean; canceled_at: string | null } | null;
  invoices: BillingInvoice[];
  hasCustomer: boolean;
}

type RawEnt = { plus: boolean; plan: PlanId; status: SubStatus; period_end: string | null; cancel_at_period_end: boolean; lapsed: boolean; can_checkout?: boolean; age_group?: string | null; livemode?: boolean };

function readEnt(e: RawEnt | null | undefined): BillingSnapshot['entitlements'] {
  if (!e) return { ...FREE_ENTITLEMENTS, canCheckout: false, ageGroup: null, livemode: false };
  return {
    plus: !!e.plus,
    plan: e.plan ?? 'free',
    status: e.status ?? 'none',
    periodEnd: e.period_end ? Date.parse(e.period_end) : null,
    cancelAtPeriodEnd: !!e.cancel_at_period_end,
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

export const billing = {
  available: () => !!active(),

  async entitlements(): Promise<BillingSnapshot['entitlements']> {
    const sb = active();
    if (!sb) return { ...FREE_ENTITLEMENTS, canCheckout: false, ageGroup: null, livemode: false };
    const { data, error } = await sb.rpc('my_entitlements');
    if (error) return { ...FREE_ENTITLEMENTS, source: 'offline', canCheckout: false, ageGroup: null, livemode: false };
    return readEnt(data as RawEnt);
  },

  async snapshot(): Promise<BillingSnapshot | null> {
    const sb = active();
    if (!sb) return null;
    const { data, error } = await sb.rpc('my_billing');
    if (error || !data) return null;
    const d = data as { entitlements: RawEnt; subscription: BillingSnapshot['subscription']; invoices: BillingInvoice[]; has_customer: boolean };
    return { entitlements: readEnt(d.entitlements), subscription: d.subscription, invoices: d.invoices ?? [], hasCustomer: d.has_customer };
  },

  /** Server prices (fall back to the local proposal when offline). */
  async plans(): Promise<Record<PlanId, PlanDef>> {
    const sb = supabase;
    if (!sb) return PLANS;
    const { data } = await sb.from('billing_plans').select('id, name, amount_cents, currency, billing_interval, provider_price_id').eq('active', true);
    if (!data?.length) return PLANS;
    const out = { ...PLANS };
    for (const r of data as Array<{ id: PlanId; name: string; amount_cents: number; currency: 'usd'; billing_interval: 'month' | 'year' | null }>) {
      if (out[r.id]) out[r.id] = { ...out[r.id], name: r.name, amount: r.amount_cents, currency: r.currency, interval: r.billing_interval };
    }
    return out;
  },

  /** Opens the provider's hosted checkout. Plus is granted later, by the webhook. */
  async checkout(plan: Exclude<PlanId, 'free'>) {
    const r = await call<{ url: string }>('billing-checkout', { plan });
    if (!r?.url || !/^https:\/\//.test(r.url)) throw new Error('Checkout could not be opened.');
    window.location.assign(r.url);
  },
  cancel: () => call<{ ok: true }>('billing-manage', { action: 'cancel' }),
  resume: () => call<{ ok: true }>('billing-manage', { action: 'resume' }),
  switchPlan: (plan: Exclude<PlanId, 'free'>) => call<{ ok: true }>('billing-manage', { action: 'switch', plan }),
  restore: () => call<{ restored: number }>('billing-manage', { action: 'restore' }),
  async portal() {
    const r = await call<{ url: string }>('billing-manage', { action: 'portal' });
    if (r?.url && /^https:\/\//.test(r.url)) window.location.assign(r.url);
  },
};
