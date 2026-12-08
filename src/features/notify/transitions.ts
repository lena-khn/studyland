/**
 * Pure state → event derivation for the timer and for study rooms.
 *
 * Events are only ever derived from *recorded* state changes, never from a
 * clock reading on its own: a focus session "completes" only when its record
 * lands in history, a room "pauses" only when the server's session row says so.
 * That's what keeps false completions, replays after a reload and double
 * rewards out. Every event carries a stable key for the cross-tab claim.
 */
import type { ActiveTimer, TimerMode } from '@/game/timer';
import { elapsed, isBreak, remaining } from '@/game/timer';
import type { SessionRecord } from '@/stores/timer';

/* ───────────────────────── personal timer ───────────────────────── */

export interface TimerSnap {
  active: ActiveTimer | null;
  /** newest history record (history[0]) */
  last: SessionRecord | null;
}

export type TimerEvent =
  | { type: 'start'; key: string; id: string; mode: TimerMode }
  | { type: 'pause'; key: string; id: string; mode: TimerMode }
  | { type: 'resume'; key: string; id: string; mode: TimerMode }
  | { type: 'complete'; key: string; id: string; mode: TimerMode; kind: 'focus' | 'break'; points: number; minutes: number }
  | { type: 'reset'; key: string; id: string; mode: TimerMode };

/** A session that "starts" this long after it was created is a restore, not a start. */
export const FRESH_START_MS = 15_000;

export function timerTransitions(prev: TimerSnap, next: TimerSnap, now = Date.now()): TimerEvent[] {
  const out: TimerEvent[] = [];
  const a = prev.active;
  const b = next.active;

  // completion: the record of the session that *was* running just landed in history
  const rec = next.last;
  const completed = !!rec && rec.id !== prev.last?.id && !!a && a.id === rec.id && rec.durationMs > 0;
  if (completed) {
    out.push({ type: 'complete', key: `done:${rec.id}`, id: rec.id, mode: rec.mode, kind: rec.kind, points: Math.max(0, rec.points | 0), minutes: rec.durationMs / 60000 });
  } else if (a && (!b || b.id !== a.id)) {
    out.push({ type: 'reset', key: `reset:${a.id}`, id: a.id, mode: a.mode });
  }

  if (b && b.id !== a?.id) {
    if (b.running && now - b.createdAt < FRESH_START_MS) out.push({ type: 'start', key: `start:${b.id}`, id: b.id, mode: b.mode });
  } else if (a && b && a.id === b.id && a.running !== b.running) {
    // pause/resume keys are unique per toggle: elapsed-at-pause and the resume stamp
    if (!b.running) out.push({ type: 'pause', key: `pause:${b.id}:${b.elapsedBefore}`, id: b.id, mode: b.mode });
    else out.push({ type: 'resume', key: `resume:${b.id}:${b.startedAt}`, id: b.id, mode: b.mode });
  }
  return out;
}

/** "12:34 · Focus — StudyLand"; paused sessions get a pause mark. */
export function timerTitle(t: ActiveTimer, now = Date.now()): string {
  const ms = t.mode === 'stopwatch' ? elapsed(t, now) : (remaining(t, now) ?? 0);
  const label = !t.running ? 'Paused' : isBreak(t.mode) ? (t.mode === 'long' ? 'Long break' : 'Break') : t.mode === 'stopwatch' ? 'Stopwatch' : 'Focus';
  return `${t.running ? '' : '❚❚ '}${clock(ms)} · ${label} — StudyLand`;
}

/** mm:ss, or h:mm:ss past an hour. Rounds up so 0:00 only shows at the very end. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

/** When the timeout for "this session reaches zero" should fire, in ms from now (null: no target / paused). */
export function msUntilDone(t: ActiveTimer | null, now = Date.now()): number | null {
  if (!t || !t.running || t.targetMs === null) return null;
  return Math.max(0, t.targetMs - elapsed(t, now));
}

/* ───────────────────────── study rooms ───────────────────────── */

export interface RoomSnap {
  roomId: string;
  sessionId: string | null;
  startedAt: number | null;
  startedBy: string | null;
  phase: 'focus' | 'break' | 'done' | null;
  paused: boolean;
  pausedAt: string | null;
  pausedSec: number;
  cycle: number;
  cycles: number;
  focusMin: number;
  breakMin: number;
  /** user ids present right now (including me) */
  present: string[];
  /** my verified reward once the session is claimed */
  summaryPoints: number | null;
  summaryMinutes: number;
}

export type RoomEvent =
  | { type: 'room-start'; key: string; by: string | null; mine: boolean; focusMin: number }
  | { type: 'room-pause'; key: string }
  | { type: 'room-resume'; key: string }
  | { type: 'room-break'; key: string; breakMin: number; cycle: number; cycles: number }
  | { type: 'room-break-end'; key: string; cycle: number; cycles: number }
  | { type: 'room-end'; key: string }
  | { type: 'room-join'; key: string; userId: string; quiet: boolean }
  | { type: 'room-points'; key: string; points: number; minutes: number };

/** Ignore joins this soon after arriving: that's presence filling in, not people arriving. */
export const ROOM_SETTLE_MS = 6000;
/** A session row older than this when first seen is history, not a start. */
export const ROOM_FRESH_MS = 60_000;

export function roomTransitions(prev: RoomSnap | null, next: RoomSnap, me: string, opts: { now: number; enteredAt: number }): RoomEvent[] {
  if (!prev || prev.roomId !== next.roomId) return [];
  const out: RoomEvent[] = [];
  const sid = next.sessionId;
  const live = (p: RoomSnap['phase']) => p === 'focus' || p === 'break';

  if (sid && sid !== prev.sessionId) {
    // a brand-new shared session
    if (live(next.phase) && next.startedAt !== null && opts.now - next.startedAt < ROOM_FRESH_MS) out.push({ type: 'room-start', key: `room:${sid}:start`, by: next.startedBy, mine: next.startedBy === me, focusMin: next.focusMin });
  } else if (sid && sid === prev.sessionId) {
    if (live(next.phase) && prev.paused !== next.paused) {
      out.push(next.paused ? { type: 'room-pause', key: `room:${sid}:pause:${next.pausedAt}` } : { type: 'room-resume', key: `room:${sid}:resume:${next.pausedSec}` });
    }
    if (prev.phase !== next.phase) {
      if (prev.phase === 'focus' && next.phase === 'break') out.push({ type: 'room-break', key: `room:${sid}:break:${next.cycle}`, breakMin: next.breakMin, cycle: next.cycle, cycles: next.cycles });
      else if (prev.phase === 'break' && next.phase === 'focus') out.push({ type: 'room-break-end', key: `room:${sid}:break-end:${next.cycle}`, cycle: next.cycle, cycles: next.cycles });
      else if (live(prev.phase) && next.phase === 'done') out.push({ type: 'room-end', key: `room:${sid}:end` });
    }
  }

  if (opts.now - opts.enteredAt > ROOM_SETTLE_MS) {
    const before = new Set(prev.present);
    const focusing = next.phase === 'focus' && !next.paused;
    for (const u of next.present) {
      if (u === me || before.has(u)) continue;
      out.push({ type: 'room-join', key: `room:${next.roomId}:join:${u}`, userId: u, quiet: focusing });
    }
  }

  if (next.summaryPoints !== null && next.summaryPoints > 0 && prev.summaryPoints === null) {
    out.push({ type: 'room-points', key: `room:${sid ?? next.roomId}:points`, points: next.summaryPoints, minutes: next.summaryMinutes });
  }
  return out;
}
