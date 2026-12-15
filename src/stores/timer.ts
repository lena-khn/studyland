import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import { uid } from '@/lib/utils';
import { pause, resume, type ActiveTimer, type TimerMode } from '@/game/timer';

export interface SessionRecord {
  id: string;
  mode: TimerMode;
  kind: 'focus' | 'break';
  startedAt: number;
  endedAt: number;
  durationMs: number;
  label: string;
  subjectId: string | null;
  taskId: string | null;
  location: string;
  points: number;
  together?: boolean;
  /** the Plus focus activity this session was started with on a free try */
  activity?: string;
}

interface TimerState {
  active: ActiveTimer | null;
  history: SessionRecord[];
  cycle: number; // completed focus sessions since the last long break
  summary: SessionRecord | null; // shown on the completion screen
  label: string;
  subjectId: string | null;
  taskId: string | null;
  customMin: number;
  location: string;
  start: (mode: TimerMode, targetMin: number | null, opts?: { id?: string; activity?: string }) => ActiveTimer;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  setMeta: (p: Partial<Pick<TimerState, 'label' | 'subjectId' | 'taskId' | 'customMin' | 'location'>>) => void;
  record: (r: SessionRecord, nextCycle: number) => void;
  dismissSummary: () => void;
  clearHistory: () => void;
}

export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      active: null,
      history: [],
      cycle: 0,
      summary: null,
      label: '',
      subjectId: null,
      taskId: null,
      customMin: 45,
      location: 'home',
      start: (mode, targetMin, opts) => {
        const s = get();
        const t: ActiveTimer = {
          id: opts?.id ?? uid('ses'),
          mode,
          targetMs: targetMin === null ? null : Math.round(targetMin * 60_000),
          startedAt: Date.now(),
          elapsedBefore: 0,
          running: true,
          label: s.label,
          subjectId: s.subjectId,
          taskId: s.taskId,
          location: s.location,
          createdAt: Date.now(),
          ...(opts?.activity ? { activity: opts.activity } : {}),
        };
        set({ active: t, summary: null });
        return t;
      },
      pause: () => {
        const a = get().active;
        if (a) set({ active: pause(a) });
      },
      resume: () => {
        const a = get().active;
        if (a) set({ active: resume(a) });
      },
      reset: () => set({ active: null }),
      setMeta: (p) => set(p),
      record: (r, nextCycle) => {
        if (get().history.some((h) => h.id === r.id)) return; // idempotent
        set({ history: [r, ...get().history].slice(0, 5000), active: null, cycle: nextCycle, summary: r });
      },
      dismissSummary: () => set({ summary: null }),
      clearHistory: () => set({ history: [], cycle: 0 }),
    }),
    { name: 'sl-timer', storage: createJSONStorage(() => idbStorage), version: 1 },
  ),
);
