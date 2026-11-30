/**
 * Pure reward/purchase rules used by guest mode. Signed-in users go through the
 * equivalent SECURITY DEFINER functions in PostgreSQL; the browser is never
 * trusted with a balance.
 */
import { ECONOMY, levelFromXp } from './config';
import { dayKey } from '@/lib/utils';

export type RewardKind = 'focus' | 'task' | 'break' | 'daily-goal' | 'weekly' | 'achievement' | 'together' | 'starter' | 'purchase' | 'refund';

export interface Txn {
  id: string;
  key: string; // idempotency key
  kind: RewardKind;
  points: number; // + earned / − spent
  xp: number;
  label: string;
  at: number;
}

export interface Wallet {
  points: number;
  xp: number;
  txns: Txn[];
  keys: Record<string, true>;
}

export const emptyWallet = (): Wallet => ({ points: 0, xp: 0, txns: [], keys: {} });

export function focusReward(minutes: number): { points: number; xp: number } {
  const f = ECONOMY.focus;
  if (minutes < f.shortMinutes) return { points: 0, xp: Math.floor(Math.max(0, minutes) * f.xpPerMinute) };
  const points = minutes >= f.fullMinutes ? f.fullPoints : f.shortPoints;
  const xp = Math.floor(Math.min(minutes, f.xpCapMinutes) * f.xpPerMinute) + f.xpBonus;
  return { points, xp };
}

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
  xp: number;
  capped: boolean;
  duplicate: boolean;
  levelUp: number | null;
}

/** Grants a reward exactly once per key, applying the daily cap for its kind. */
export function grant(w: Wallet, req: { key: string; kind: RewardKind; points: number; xp: number; label: string; id: string; at?: number }): RewardResult {
  if (w.keys[req.key]) return { wallet: w, granted: false, points: 0, xp: 0, capped: false, duplicate: true, levelUp: null };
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
  const xp = Math.max(0, Math.floor(req.xp));
  const before = levelFromXp(w.xp);
  const txn: Txn = { id: req.id, key: req.key, kind: req.kind, points, xp, label: req.label, at };
  const wallet: Wallet = {
    points: w.points + points,
    xp: w.xp + xp,
    txns: [txn, ...w.txns].slice(0, 2000),
    keys: { ...w.keys, [req.key]: true },
  };
  const after = levelFromXp(wallet.xp);
  return { wallet, granted: true, points, xp, capped, duplicate: false, levelUp: after > before ? after : null };
}

/** Atomic purchase: fails without side-effects when the balance is too low. */
export function spend(w: Wallet, amount: number, label: string, id: string, key: string): { ok: true; wallet: Wallet } | { ok: false; reason: string } {
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, reason: 'Invalid price.' };
  if (w.keys[key]) return { ok: false, reason: 'This purchase was already processed.' };
  if (w.points < amount) return { ok: false, reason: `You need ${amount - w.points} more Study Points.` };
  const txn: Txn = { id, key, kind: 'purchase', points: -amount, xp: 0, label, at: Date.now() };
  return { ok: true, wallet: { ...w, points: w.points - amount, txns: [txn, ...w.txns].slice(0, 2000), keys: { ...w.keys, [key]: true } } };
}
