/**
 * Small pure helpers shared by the community UI. They mirror server rules so the UI can
 * explain things early; the server (supabase/migrations) is always the one that decides.
 */
import type { GiftAllowance } from '@/services/community';

/* ───────── synced room timer (mirrors public.room_phase) ───────── */
export interface SessionTiming {
  started_at: string;
  duration_min: number;
  focus_min: number | null;
  break_min: number;
  cycles: number;
  ended_at?: string | null;
  /** set while the host has the timer paused */
  paused_at?: string | null;
  /** seconds spent paused before the current pause */
  paused_sec?: number;
}
export interface PhaseInfo {
  phase: 'focus' | 'break' | 'done';
  /** ms left in the current phase */
  phaseLeftMs: number;
  /** ms left in the whole session */
  totalLeftMs: number;
  /** 1-based cycle number */
  cycle: number;
  cycles: number;
  /** 0..1 progress through the current phase */
  progress: number;
  /** the host paused the shared timer; the phase is frozen */
  paused: boolean;
}

export function roomPhase(s: SessionTiming, nowMs: number): PhaseInfo {
  const start = new Date(s.started_at).getTime();
  const focus = (s.focus_min ?? s.duration_min) * 60_000;
  const brk = s.break_min * 60_000;
  const total = s.duration_min * 60_000;
  const ended = s.ended_at ? new Date(s.ended_at).getTime() : Infinity;
  const pausedAt = s.paused_at ? new Date(s.paused_at).getTime() : null;
  const paused = pausedAt !== null && nowMs >= pausedAt;
  // paused time never counts: the clock stops at paused_at, earlier pauses are subtracted
  const el = Math.min(nowMs, pausedAt ?? nowMs) - start - (s.paused_sec ?? 0) * 1000;
  const done: PhaseInfo = { phase: 'done', phaseLeftMs: 0, totalLeftMs: 0, cycle: s.cycles, cycles: s.cycles, progress: 1, paused: false };
  if (nowMs >= ended || el < 0 || el >= total) return el < 0 ? { ...done, phase: 'done', cycle: 1, progress: 0, totalLeftMs: total } : done;
  const cyc = focus + brk;
  const cycleIdx = Math.floor(el / cyc);
  const pos = el - cycleIdx * cyc;
  const inFocus = pos < focus;
  const phaseLen = inFocus ? focus : brk;
  const phaseLeft = inFocus ? focus - pos : cyc - pos;
  return {
    phase: inFocus ? 'focus' : 'break',
    phaseLeftMs: Math.min(phaseLeft, total - el),
    totalLeftMs: total - el,
    cycle: Math.min(cycleIdx + 1, s.cycles),
    cycles: s.cycles,
    progress: phaseLen ? 1 - phaseLeft / phaseLen : 1,
    paused,
  };
}

/**
 * The phase as a room shows it. Same as roomPhase, except a session that seems to start in the
 * future is clock skew (this device runs behind the server, or the offset hasn't arrived yet),
 * so it reads as just started instead of finished. Finishing early would end the session on
 * this device: zero minutes, "available" status and the end-of-session summary.
 */
export function livePhase(s: SessionTiming, serverNowMs: number): PhaseInfo {
  return roomPhase(s, Math.max(serverNowMs, new Date(s.started_at).getTime()));
}

/** Total session length the server will store for these settings. */
export const sessionMinutes = (focus: number, brk: number, cycles: number) => cycles * focus + (cycles - 1) * brk;

/* ───────── gifts ───────── */
export function giftAmountIssue(amount: number, a: GiftAllowance | null): string | null {
  if (!a) return null;
  if (!a.level_ok) return 'Reach level 2 to send gifts.';
  if (!Number.isInteger(amount) || amount < a.min || amount > a.max) return `Gifts are between ${a.min} and ${a.max} points.`;
  if (a.gifts_left <= 0) return 'That’s all the point gifts for today.';
  if (amount > a.points_left) return `You can send ${a.points_left} more points today.`;
  if (amount > a.giftable_balance) return 'Only points you earned yourself can be gifted.';
  return null;
}

/** A fresh idempotency key for one gift/contribution attempt (reuse it when retrying). */
export function requestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${h()}${h()}-${h()}-4${h().slice(1)}-${((Math.random() * 4) | 8).toString(16)}${h().slice(1)}-${h()}${h()}${h()}`;
}

/* ───────── messages ───────── */
/** Merge incoming rows into a newest-last list without duplicates (by id, then client_id). */
export function mergeMessages<T extends { id: string; client_id: string; created_at: string }>(list: T[], incoming: T[]): T[] {
  const byId = new Map<string, T>();
  for (const m of list) byId.set(m.id, m);
  for (const m of incoming) {
    // replace an optimistic copy (temporary id) once the server row arrives
    for (const [k, v] of byId) if (v.client_id === m.client_id && k !== m.id && k.startsWith('tmp:')) byId.delete(k);
    byId.set(m.id, m);
  }
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/* ───────── building projects ───────── */
/** Build stage 0–4 for the project illustration. */
export function projectStage(progress: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (goal <= 0) return 0;
  const f = progress / goal;
  if (f >= 1) return 4;
  if (f >= 0.66) return 3;
  if (f >= 0.33) return 2;
  if (f > 0) return 1;
  return 0;
}
