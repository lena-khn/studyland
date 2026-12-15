/**
 * Prices for any screen. `usePlans` is what the database says checkout will sell; `useLocalPrices`
 * is Paddle's quote for this visitor. `quote` combines them, so nothing on screen is worked out twice.
 */
import { useEffect, useState } from 'react';
import { billing, type LocalPrices } from '@/services/billing';
import { PLANS, formatPrice, yearlySavingPct, type PlanDef, type PlanId } from '@/game/plans';

export type Paid = Exclude<PlanId, 'free'>;

let planCache: Record<PlanId, PlanDef> | null = null;
/** The plans as the server sells them. `ready` is false until they're known, so a screen can wait rather than show a price that then changes. */
export function usePlans() {
  const [plans, setPlans] = useState(planCache);
  useEffect(() => {
    if (planCache) return;
    let live = true;
    billing
      .plans()
      .catch(() => PLANS)
      .then((p) => {
        planCache = p;
        if (live) setPlans(p);
      });
    return () => {
      live = false;
    };
  }, []);
  return { plans: plans ?? PLANS, ready: !!plans };
}

/**
 * Prices as Paddle will charge them here (local currency, tax included where it
 * applies), or {} when payments aren't configured on this build.
 */
let localCache: LocalPrices | null = null;
export function useLocalPrices() {
  const [local, setLocal] = useState<LocalPrices>(localCache ?? {});
  useEffect(() => {
    if (localCache) return;
    let live = true;
    billing.localPrices().then((l) => {
      if (Object.keys(l).length) localCache = l;
      if (live) setLocal(l);
    });
    return () => {
      live = false;
    };
  }, []);
  return local;
}

/** One honest line about tax/currency under a price. */
export const taxLine = (local: LocalPrices) =>
  local['plus-monthly'] ? `Prices in ${local['plus-monthly'].currency}, including tax where it applies.` : 'Prices in USD. Your local currency and any tax are shown at checkout.';

export interface Quote {
  /** what is charged, "$29.99" */
  total: string;
  /** per month, "$2.50" (a yearly price spread over twelve months) */
  monthly: string;
  /** whole per cent saved by paying yearly; 0 when it isn't cheaper */
  save: number;
}
export function quote(plan: Paid, plans: Record<PlanId, PlanDef>, local: LocalPrices = {}): Quote {
  const y = local['plus-yearly'];
  const m = local['plus-monthly'];
  const mine = local[plan];
  // minor units differ per currency (yen has none): let Intl say how many decimals this one has
  const money = (minor: number, currency: string) => {
    const f = new Intl.NumberFormat(undefined, { style: 'currency', currency });
    return f.format(minor / 10 ** (f.resolvedOptions().maximumFractionDigits ?? 2));
  };
  const save = y && m ? (m.totalMinor > 0 && y.totalMinor < m.totalMinor * 12 ? Math.round((1 - y.totalMinor / (m.totalMinor * 12)) * 100) : 0) : yearlySavingPct(plans);
  const amount = mine?.totalMinor ?? plans[plan].amount;
  const currency = (mine?.currency ?? plans[plan].currency).toUpperCase();
  return { total: mine?.total ?? formatPrice(plans[plan].amount, plans[plan].currency), monthly: money(plan === 'plus-yearly' ? amount / 12 : amount, currency), save };
}
