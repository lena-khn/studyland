/**
 * Who has Plus right now (read-only mirror of the server), the one contextual
 * paywall the app can show at a time, and the checkout flow.
 *
 * Paywall etiquette, enforced here so every screen gets it for free:
 * - It opens only when someone *chooses* a Plus thing (never on a timer or on load).
 * - It never opens while a focus session is running; the choice is remembered quietly instead.
 * - Children never see it. Teens see it as a preview with a note to ask a grown-up.
 *
 * Checkout flow: paywall → Paddle overlay → the server verifies the payment with
 * Paddle (and the webhook does too) → entitlements refresh → celebration → back
 * to the thing the person picked. Plus is never granted from the browser: the
 * flow only celebrates once `my_entitlements()` says so.
 */
import { create } from 'zustand';
import { billing, GUEST_ENTITLEMENTS, type ClientEntitlements } from '@/services/billing';
import { PURCHASE_RULES, canUse, type PlanId, type PlusKind } from '@/game/plans';
import { useTimer } from '@/stores/timer';
import { useGame } from '@/stores/game';

export interface PaywallContext {
  kind: PlusKind | 'general';
  id?: string;
  /** what the person picked, in their words ("Velvet Channel Sofa") */
  title?: string;
  /** a live preview of the chosen thing */
  preview?: React.ReactNode;
  /** where to bring them back to after upgrading (defaults to the page they were on) */
  returnTo?: string;
}

export type CheckoutPhase = 'idle' | 'opening' | 'paying' | 'verifying' | 'success' | 'pending' | 'failed' | 'closed';

export interface CheckoutFlow {
  phase: CheckoutPhase;
  plan?: Exclude<PlanId, 'free'>;
  /** a card was declined inside the overlay (the buyer can try another one there) */
  declined?: boolean;
  message?: string;
  ctx?: PaywallContext | null;
  returnTo?: string;
}

interface PlusState {
  ent: ClientEntitlements;
  loaded: boolean;
  paywall: PaywallContext | null;
  /** set when a choice was made during focus; shown as a quiet dot, never a popup */
  deferred: PaywallContext | null;
  flow: CheckoutFlow;
  refresh: () => Promise<ClientEntitlements>;
  open: (ctx?: PaywallContext) => void;
  close: () => void;
  startCheckout: (plan: Exclude<PlanId, 'free'>) => Promise<void>;
  endFlow: () => void;
}

const here = () => (typeof window === 'undefined' ? '/app' : window.location.pathname + window.location.search);
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export const usePlus = create<PlusState>()((set, get) => ({
  ent: GUEST_ENTITLEMENTS,
  loaded: false,
  paywall: null,
  deferred: null,
  flow: { phase: 'idle' },
  refresh: async () => {
    const ent = await billing.entitlements();
    set({ ent, loaded: true });
    return ent;
  },
  open: (ctx = { kind: 'general' }) => {
    const age = useGame.getState().profile.ageGroup;
    if (age === 'child') return;
    const withReturn = { ...ctx, returnTo: ctx.returnTo ?? here() };
    const t = useTimer.getState().active;
    const focusing = !!t && t.running && t.mode !== 'short' && t.mode !== 'long';
    if (focusing) return set({ deferred: withReturn });
    set({ paywall: withReturn, deferred: null });
  },
  close: () => set({ paywall: null }),
  endFlow: () => set({ flow: { phase: 'idle' } }),

  startCheckout: async (plan) => {
    const cur = get().flow.phase;
    if (cur === 'opening' || cur === 'paying' || cur === 'verifying') return;
    const ctx = get().paywall;
    const returnTo = ctx?.returnTo ?? here();
    set({ paywall: null, flow: { phase: 'opening', plan, ctx, returnTo } });
    let outcome;
    try {
      const pending = billing.checkout(plan, { onPaymentFailed: () => set((s) => ({ flow: { ...s.flow, declined: true } })) });
      set((s) => ({ flow: { ...s.flow, phase: 'paying' } }));
      outcome = await pending;
    } catch (e) {
      set((s) => ({ flow: { ...s.flow, phase: 'failed', message: (e as Error).message } }));
      return;
    }
    if (outcome.kind === 'closed') return set((s) => ({ flow: { ...s.flow, phase: 'closed' } }));
    if (outcome.kind === 'failed') return set((s) => ({ flow: { ...s.flow, phase: 'failed', message: outcome.message } }));

    // paid at Paddle: now the server has to confirm it before anything unlocks
    set((s) => ({ flow: { ...s.flow, phase: 'verifying' } }));
    billing.confirm(outcome.transactionId).catch(() => undefined);
    const deadline = Date.now() + 45_000;
    for (let n = 1; Date.now() < deadline; n++) {
      const ent = await get().refresh();
      if (ent.plus) return set((s) => ({ flow: { ...s.flow, phase: 'success' } }));
      if (get().flow.phase !== 'verifying') return; // the realtime listener got there first, or it was dismissed
      await wait(1800);
      // ask once more after ~9s, in case the first confirm raced Paddle's own processing
      if (n === 5) billing.confirm(outcome.transactionId).catch(() => undefined);
    }
    set((s) => ({ flow: { ...s.flow, phase: 'pending' } }));
  },
}));

/** Does the current user have Plus? */
export const useHasPlus = () => usePlus((s) => s.ent.plus);

/** Is this piece locked for the current user? (A Plus thing and no Plus.) */
export const useLocked = (kind: PlusKind, id: string | null | undefined) => usePlus((s) => !canUse(s.ent, kind, id));

/**
 * Gate for a Plus choice: returns true when the user may use it now; otherwise
 * opens the contextual paywall (with a preview) and returns false.
 */
export function plusGate(kind: PlusKind, id: string, ctx?: Omit<PaywallContext, 'kind' | 'id'>) {
  const s = usePlus.getState();
  if (canUse(s.ent, kind, id)) return true;
  s.open({ kind, id, ...ctx });
  return false;
}

/** Whether this age group may see Plus at all / buy it themselves. */
export const seesPlus = (age: string | null | undefined) => (PURCHASE_RULES.seesPlus as readonly string[]).includes(age ?? 'teen');
