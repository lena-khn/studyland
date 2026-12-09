/**
 * StudyLand's day & night cycle.
 *
 *  - Your own land follows your local clock.
 *  - Shared towns follow one virtual town clock, so everyone in town sees the
 *    same time of day. It's derived from UTC (no server needed): one town day
 *    lasts TOWN_DAY_MS of real time.
 *  - Settings → Appearance can pin any phase instead of "Automatic".
 */
import { useEffect, useState } from 'react';
import { useSettings } from '@/stores/settings';
import type { SkyPhase } from './WorldScene';

export type DayPhase = 'morning' | 'afternoon' | 'sunset' | 'night';
export type EnvMode = 'auto' | DayPhase;
export const DAY_PHASES: Array<{ id: DayPhase; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

/** One town day every two real hours (morning ~30 min, afternoon ~35, sunset ~15, night ~40). */
export const TOWN_DAY_MS = 2 * 60 * 60 * 1000;

export function phaseForHour(h: number): DayPhase {
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'afternoon';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

export function townHour(now = Date.now()) {
  return ((now % TOWN_DAY_MS) / TOWN_DAY_MS) * 24;
}

export const SKY_FOR: Record<DayPhase, SkyPhase> = { morning: 'morning', afternoon: 'day', sunset: 'sunset', night: 'night' };

/**
 * Current phase, honouring the manual setting. The world (Town, My Land, Build, the
 * backdrop behind app pages) runs on the shared 'town' clock so it is one place at one
 * hour; only the Focus room uses 'local' time.
 */
export function useDayPhase(source: 'local' | 'town' = 'local'): DayPhase {
  const mode = useSettings((s) => s.environment ?? 'auto');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (mode !== 'auto') return;
    // town phases change every few minutes; local ones every hour or so
    const t = window.setInterval(() => setNow(Date.now()), source === 'town' ? 20_000 : 60_000);
    return () => window.clearInterval(t);
  }, [mode, source]);
  if (mode !== 'auto') return mode;
  return phaseForHour(source === 'town' ? townHour(now) : new Date(now).getHours());
}

/** True after `ms` without pointer/keyboard activity (used to let characters nod off at night). */
export function useIdle(ms: number) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), ms);
    };
    wake();
    const evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      window.clearTimeout(t);
      evs.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}
