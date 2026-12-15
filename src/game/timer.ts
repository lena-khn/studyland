/** Timestamp-based timer math (pure). Accurate even when the tab is throttled. */
export type TimerMode = 'focus' | 'short' | 'long' | 'stopwatch' | 'custom';

export interface ActiveTimer {
  id: string;
  mode: TimerMode;
  targetMs: number | null; // null = stopwatch
  startedAt: number; // epoch ms of the most recent (re)start
  elapsedBefore: number; // ms accumulated before the latest start
  running: boolean;
  label: string;
  subjectId: string | null;
  taskId: string | null;
  location: string;
  createdAt: number;
  /** the Plus focus activity this session was started with on a free try (it plays to the end, whatever happens) */
  activity?: string;
}

export const isBreak = (m: TimerMode) => m === 'short' || m === 'long';

export function elapsed(t: ActiveTimer, now = Date.now()) {
  return t.elapsedBefore + (t.running ? Math.max(0, now - t.startedAt) : 0);
}
export function remaining(t: ActiveTimer, now = Date.now()) {
  return t.targetMs === null ? null : Math.max(0, t.targetMs - elapsed(t, now));
}
export function isDone(t: ActiveTimer, now = Date.now()) {
  return t.targetMs !== null && elapsed(t, now) >= t.targetMs;
}
export function pause(t: ActiveTimer, now = Date.now()): ActiveTimer {
  if (!t.running) return t;
  return { ...t, running: false, elapsedBefore: elapsed(t, now) };
}
export function resume(t: ActiveTimer, now = Date.now()): ActiveTimer {
  if (t.running) return t;
  return { ...t, running: true, startedAt: now };
}
/** The moment the countdown actually reached zero (for accurate history after sleeping tabs). */
export function finishedAt(t: ActiveTimer) {
  if (t.targetMs === null || !t.running) return Date.now();
  return t.startedAt + (t.targetMs - t.elapsedBefore);
}
