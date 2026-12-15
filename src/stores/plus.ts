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
import { PURCHASE_RULES, canUse, keepIfOffline, type PlanId, type PlusKind } from '@/game/plans';
import { useTimer } from '@/stores/timer';
import { useGame } from '@/stores/game';
import { useAuth } from '@/stores/auth';
import { cloud } from '@/services/cloud';
import { accessApi, type AccessMap } from '@/services/access';
import { allowance, rule, type Allowance, type FeatureId } from '@/game/access';
import { uid } from '@/lib/utils';
import { track } from '@/services/analytics';

export interface PaywallContext {
  kind: PlusKind | 'general' | 'limit';
  id?: string;
  /** the limit or trial this is about (kind 'limit') */
  feature?: FeatureId;
  /** 'account': trials are saved to an account, so a signed-out visitor needs a (free) one first */
  need?: 'plus' | 'account';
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
  /** limits and free uses, as the database counts them (empty when signed out) */
  access: AccessMap;
  refreshAccess: () => Promise<void>;
  paywall: PaywallContext | null;
  /** set when a choice was made during focus; shown as a quiet dot, never a popup */
  deferred: PaywallContext | null;
  flow: CheckoutFlow;
  refresh: () => Promise<ClientEntitlements>;
  open: (ctx?: PaywallContext) => void;
  close: () => void;
  startCheckout: (plan: Exclude<PlanId, 'free'>) => Promise<void>;
  /** the card-free week; resolves false (with a toast) when it couldn't start */
  startTrial: () => Promise<boolean>;
  endFlow: () => void;
}

const here = () => (typeof window === 'undefined' ? '/app' : window.location.pathname + window.location.search);
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/** whose entitlements `ent` holds (so they are never carried over to another account) */
let entOwner: string | null = null;

export const usePlus = create<PlusState>()((set, get) => ({
  ent: GUEST_ENTITLEMENTS,
  loaded: false,
  access: {},
  paywall: null,
  deferred: null,
  flow: { phase: 'idle' },
  refresh: async () => {
    const uid = useAuth.getState().user?.id ?? null;
    const fresh = await billing.entitlements();
    // the account changed while we asked: that answer is about someone else
    if ((useAuth.getState().user?.id ?? null) !== uid) return get().ent;
    const ent = uid && uid === entOwner ? keepIfOffline(get().ent, fresh) : fresh;
    if (ent === fresh) entOwner = fresh.source === 'server' ? uid : null;
    set({ ent, loaded: true, ...(uid ? {} : { access: {} }) });
    if (uid) await get().refreshAccess();
    return ent;
  },
  refreshAccess: async () => {
    const uid = useAuth.getState().user?.id ?? null;
    const access = await accessApi.mine();
    // offline: keep what we knew; another account: not ours to show
    if (access && (useAuth.getState().user?.id ?? null) === uid) set({ access });
  },
  open: (ctx = { kind: 'general' }) => {
    const age = useGame.getState().profile.ageGroup;
    if (age === 'child') {
      useGame.getState().toast(ctx.kind === 'limit' ? 'That’s all for this one. There’s plenty more to do on your land.' : 'That one isn’t part of your StudyLand. Try one without a star.');
      return;
    }
    const withReturn = { ...ctx, returnTo: ctx.returnTo ?? here() };
    const t = useTimer.getState().active;
    const focusing = !!t && t.running && t.mode !== 'short' && t.mode !== 'long';
    if (focusing) return set({ deferred: withReturn });
    track('upgrade-opened', { feature: ctx.feature ?? ctx.kind });
    set({ paywall: withReturn, deferred: null });
  },
  close: () => set({ paywall: null }),
  endFlow: () => set({ flow: { phase: 'idle' } }),
  startTrial: async () => {
    const u = useAuth.getState().user?.id ?? null;
    try {
      const ent = await billing.startTrial();
      if ((useAuth.getState().user?.id ?? null) !== u) return false;
      entOwner = u;
      set({ ent, loaded: true, paywall: null });
      track('trial-started');
      await get().refreshAccess();
      return true;
    } catch (e) {
      useGame.getState().toast((e as Error).message);
      return false;
    }
  },

  startCheckout: async (plan) => {
    const cur = get().flow.phase;
    if (cur === 'opening' || cur === 'paying' || cur === 'verifying') return;
    const ctx = get().paywall;
    const returnTo = ctx?.returnTo ?? here();
    track('checkout-started', { feature: plan });
    set({ paywall: null, flow: { phase: 'opening', plan, ctx, returnTo } });
    // accounts created before onboarding synced its answers have no age group on the server yet,
    // and the server only opens checkout for adults: send what onboarding recorded, then re-check
    if (!get().ent.ageGroup) {
      const age = useGame.getState().profile.ageGroup;
      if (age) await cloud.saveProfile({ age_group: age });
      await get().refresh();
    }
    if (!get().ent.canCheckout) {
      const age = get().ent.ageGroup ?? useGame.getState().profile.ageGroup;
      set((s) => ({ flow: { ...s.flow, phase: 'failed', message: age === 'adult' ? 'We couldn’t confirm your account details. Sign out and in again, then try once more.' : 'StudyLand Plus is bought by an adult account holder. A parent or guardian can subscribe from their own account.' } }));
      return;
    }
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
      // paid, not just plus: someone on the card-free week already has Plus
      if (ent.paid) return set((s) => ({ flow: { ...s.flow, phase: 'success' } }));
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

/* ───────────────────────── limits and free uses ───────────────────────── */

const signedIn = () => !!useAuth.getState().user;

/** What's left of a feature for the current account (display only; the database decides). */
export function allowanceOf(id: FeatureId, key?: string): Allowance {
  const s = usePlus.getState();
  return allowance(id, s.access[id], s.ent.plus, key);
}
export function useAllowance(id: FeatureId, key?: string): Allowance {
  const usage = usePlus((s) => s.access[id]);
  const plus = usePlus((s) => s.ent.plus);
  return allowance(id, usage, plus, key);
}

type UseCtx = Omit<PaywallContext, 'kind' | 'feature' | 'need'>;

/** Open the paywall for a limit that has been reached. */
export const openLimit = (feature: FeatureId, ctx?: UseCtx) => usePlus.getState().open({ kind: 'limit', feature, ...ctx });

/**
 * Start one use of a trial feature. Resolves with its ref when it may go ahead (always, with Plus), or
 * null after showing why not: the paywall when the tries are used up, the free-account note when signed
 * out, or a quiet message when StudyLand couldn't be reached (then nothing was used).
 */
export async function startUse(feature: FeatureId, opts: UseCtx & { ref?: string; key?: string } = {}): Promise<string | null> {
  const { ref = uid('use'), key, ...ctx } = opts;
  const s = usePlus.getState();
  if (s.ent.plus) return ref;
  if (!signedIn()) {
    s.open({ kind: 'limit', feature, need: 'account', ...ctx });
    return null;
  }
  const r = await accessApi.begin(feature, ref, key);
  if (r.ok) {
    usePlus.setState({ access: r.access });
    track('preview-started', { feature });
    return ref;
  }
  if (r.why === 'limit') {
    void s.refreshAccess();
    openLimit(feature, ctx);
  } else useGame.getState().toast('We couldn’t reach StudyLand just now. No free try was used.');
  return null;
}

/** Finish a use. `gaveUp` when it failed or was stopped early, so the database can give it back. */
export async function endUse(feature: FeatureId, ref: string, gaveUp = false) {
  if (usePlus.getState().ent.plus || !signedIn()) return;
  if (!gaveUp) track('preview-finished', { feature });
  const access = await accessApi.end(feature, ref, gaveUp);
  if (access) usePlus.setState({ access });
}

/** For "how many you have" limits (rooms, land): may the total go up to `total`? Opens the paywall if not. */
export function withinLimit(feature: FeatureId, total: number, ctx?: UseCtx): boolean {
  const a = allowanceOf(feature);
  if (a.unlimited || total <= a.limit) return true;
  openLimit(feature, ctx);
  return false;
}

/** Has this preview or report already been opened with a free try (so it stays open)? */
export const useOpened = (feature: FeatureId, ref: string): number | null => usePlus((s) => (rule(feature).counted === 'begin' ? s.access[feature]?.refs?.[ref] ?? null : null));

/** Whether this age group may see Plus at all / buy it themselves. */
export const seesPlus = (age: string | null | undefined) => (PURCHASE_RULES.seesPlus as readonly string[]).includes(age ?? 'teen');
