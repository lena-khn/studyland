/**
 * Who has Plus right now (read-only mirror of the server), plus the one
 * contextual paywall the app can show at a time.
 *
 * Paywall etiquette, enforced here so every screen gets it for free:
 * - It opens only when someone *chooses* a Plus thing (never on a timer or on load).
 * - It never opens while a focus session is running; the choice is remembered quietly instead.
 * - Children never see it. Teens see it as a preview with a note to ask a grown-up.
 */
import { create } from 'zustand';
import { billing, type BillingSnapshot } from '@/services/billing';
import { FREE_ENTITLEMENTS, PURCHASE_RULES, canUse, type PlusKind } from '@/game/plans';
import { useTimer } from '@/stores/timer';
import { useGame } from '@/stores/game';

export interface PaywallContext {
  kind: PlusKind | 'general';
  id?: string;
  /** what the person picked, in their words ("Velvet Channel Sofa") */
  title?: string;
  /** a live preview of the chosen thing */
  preview?: React.ReactNode;
}

type Ent = BillingSnapshot['entitlements'];

interface PlusState {
  ent: Ent;
  loaded: boolean;
  paywall: PaywallContext | null;
  /** set when a choice was made during focus; shown as a quiet dot, never a popup */
  deferred: PaywallContext | null;
  refresh: () => Promise<void>;
  open: (ctx?: PaywallContext) => void;
  close: () => void;
}

export const usePlus = create<PlusState>()((set) => ({
  ent: { ...FREE_ENTITLEMENTS, canCheckout: false, ageGroup: null, livemode: false },
  loaded: false,
  paywall: null,
  deferred: null,
  refresh: async () => {
    const ent = await billing.entitlements();
    set({ ent, loaded: true });
  },
  open: (ctx = { kind: 'general' }) => {
    const age = useGame.getState().profile.ageGroup;
    if (age === 'child') return;
    const t = useTimer.getState().active;
    const focusing = !!t && t.running && t.mode !== 'short' && t.mode !== 'long';
    if (focusing) return set({ deferred: ctx });
    set({ paywall: ctx, deferred: null });
  },
  close: () => set({ paywall: null }),
}));

/** Does the current user have Plus? */
export const useHasPlus = () => usePlus((s) => s.ent.plus);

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
