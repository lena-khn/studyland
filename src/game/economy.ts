/**
 * Pure reward/purchase rules used by guest mode. Signed-in users go through the
 * equivalent SECURITY DEFINER functions in PostgreSQL; the browser is never
 * trusted with a balance.
 */
import { ECONOMY, stepFromMinutes } from './config';
import { dayKey } from '@/lib/utils';

export type RewardKind = 'focus' | 'task' | 'break' | 'daily-goal' | 'weekly' | 'achievement' | 'together' | 'starter' | 'purchase' | 'refund';

export interface Txn {
  id: string;
  key: string; // idempotency key
  kind: RewardKind;
  points: number; // + earned / − spent
  /** counted study minutes this added (focus sessions only) */
  studyMin?: number;
  label: string;
  at: number;
}

export interface Wallet {
  points: number;
  /** total counted study minutes: what unlocks new pieces and bigger plots (replaced XP) */
  studyMin: number;
  txns: Txn[];
  keys: Record<string, true>;
}

export const emptyWallet = (): Wallet => ({ points: 0, studyMin: 0, txns: [], keys: {} });

/** Study Points for a focus session: one per minute, up to `maxPoints`. Mirrored by focus_points() in migration 0028. */
export function focusReward(minutes: number): { points: number } {
  const f = ECONOMY.focus;
  if (minutes < f.shortMinutes) return { points: 0 };
  const m = Math.floor(minutes);
  return { points: minutes >= f.fullMinutes ? Math.max(f.fullPoints, Math.min(m, f.maxPoints)) : Math.max(f.shortPoints, m) };
}

/**
 * A focus session "counts" (toward session totals, achievements, focus days and
 * rounds) only once it reaches the short-reward length. Shorter ones still add
 * their minutes to stats, but they are never celebrated or counted as a session.
 * Mirrored on the server by migration 0024.
 */
export const isCountedSession = (h: { kind: string; durationMs: number }) => h.kind === 'focus' && h.durationMs >= ECONOMY.focus.shortMinutes * 60_000;

export function earnedToday(w: Wallet, kind: RewardKind, now = Date.now()) {
  const today = dayKey(now);
  return w.txns.filter((t) => t.kind === kind && t.points > 0 && dayKey(t.at) === today).reduce((s, t) => s + t.points, 0);
}

const CAP: Partial<Record<RewardKind, number>> = {
  focus: ECONOMY.dailyCaps.focus,
  task: ECONOMY.dailyCaps.task,
  break: ECONOMY.dailyCaps.break,
};

export interface RewardResult {
  wallet: Wallet;
  granted: boolean;
  points: number;
  studyMin: number;
  capped: boolean;
  duplicate: boolean;
  /** the unlock step just reached, when this reward crossed one */
  unlocked: number | null;
}

/** Grants a reward exactly once per key, applying the daily cap for its kind. */
export function grant(w: Wallet, req: { key: string; kind: RewardKind; points: number; studyMin?: number; label: string; id: string; at?: number }): RewardResult {
  if (w.keys[req.key]) return { wallet: w, granted: false, points: 0, studyMin: 0, capped: false, duplicate: true, unlocked: null };
  const at = req.at ?? Date.now();
  let points = Math.max(0, Math.floor(req.points));
  let capped = false;
  const cap = CAP[req.kind];
  if (cap !== undefined) {
    const room = Math.max(0, cap - earnedToday(w, req.kind, at));
    if (points > room) {
      points = room;
      capped = true;
    }
  }
  // only focus time counts toward unlocks
  const studyMin = req.kind === 'focus' ? Math.max(0, Math.floor(req.studyMin ?? 0)) : 0;
  const before = stepFromMinutes(w.studyMin);
  const txn: Txn = { id: req.id, key: req.key, kind: req.kind, points, studyMin, label: req.label, at };
  const wallet: Wallet = {
    points: w.points + points,
    studyMin: w.studyMin + studyMin,
    txns: [txn, ...w.txns].slice(0, 2000),
    keys: { ...w.keys, [req.key]: true },
  };
  const after = stepFromMinutes(wallet.studyMin);
  return { wallet, granted: true, points, studyMin, capped, duplicate: false, unlocked: after > before ? after : null };
}

/** Atomic purchase: fails without side-effects when the balance is too low. */
export function spend(w: Wallet, amount: number, label: string, id: string, key: string): { ok: true; wallet: Wallet } | { ok: false; reason: string } {
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, reason: 'Invalid price.' };
  if (w.keys[key]) return { ok: false, reason: 'This purchase was already processed.' };
  if (w.points < amount) return { ok: false, reason: `You need ${amount - w.points} more Study Points.` };
  const txn: Txn = { id, key, kind: 'purchase', points: -amount, label, at: Date.now() };
  return { ok: true, wallet: { ...w, points: w.points - amount, txns: [txn, ...w.txns].slice(0, 2000), keys: { ...w.keys, [key]: true } } };
}
