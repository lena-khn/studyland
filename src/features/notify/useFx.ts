/**
 * App-wide: turns timer store changes into moments (cards, sounds, browser
 * notifications), keeps the tab title counting down, and makes sure a hidden
 * tab still completes on time. Mounted once next to the other engines, so it
 * keeps working across page navigation.
 */
import { useEffect } from 'react';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { completeActive } from '@/features/engine';
import { sfx } from '@/lib/sfx';
import { fireTimer } from './fx';
import { msUntilDone, timerTitle, timerTransitions, type TimerSnap } from './transitions';

/** Whoever owns the tab title right now ('room' wins while a shared session runs). */
let titleOwner: 'timer' | 'room' | null = null;
let baseTitle = 'StudyLand';
export function claimTitle(owner: 'room', text: string | null) {
  if (text === null) {
    if (titleOwner === owner) {
      titleOwner = null;
      document.title = baseTitle;
    }
    return;
  }
  if (titleOwner === null) baseTitle = document.title;
  titleOwner = owner;
  document.title = text;
}

const snap = (): TimerSnap => {
  const s = useTimer.getState();
  return { active: s.active, last: s.history[0] ?? null };
};

export function useFx() {
  useEffect(() => {
    sfx.arm();

    // start from the hydrated state, so a reload never replays "started"
    let prev = snap();
    const unsub = useTimer.subscribe(() => {
      const next = snap();
      if (next.active === prev.active && next.last === prev.last) return;
      const events = timerTransitions(prev, next);
      prev = next;
      events.forEach(fireTimer);
      schedule();
      title();
    });

    // a single, precise timeout for "this reaches zero" — unlike a chained
    // interval, a fresh timeout isn't held back by background-tab throttling
    let doneTimer: number | undefined;
    const schedule = () => {
      window.clearTimeout(doneTimer);
      const ms = msUntilDone(useTimer.getState().active);
      if (ms !== null) doneTimer = window.setTimeout(() => completeActive(), ms + 40);
    };

    const title = () => {
      if (titleOwner === 'room') return;
      const a = useTimer.getState().active;
      if (a) {
        if (titleOwner === null) baseTitle = document.title;
        titleOwner = 'timer';
        document.title = timerTitle(a);
      } else if (titleOwner === 'timer') {
        titleOwner = null;
        document.title = baseTitle.includes(' · ') ? 'StudyLand' : baseTitle;
      }
    };
    const titleTick = window.setInterval(title, 1000);
    const vis = () => {
      title();
      schedule();
    };
    document.addEventListener('visibilitychange', vis);
    schedule();
    title();

    // Mute all silences whatever is ringing right now, not just what comes next
    let was = useSettings.getState().fx;
    const unsubSettings = useSettings.subscribe((s) => {
      const fx = s.fx;
      if ((fx.muteAll && !was.muteAll) || (!fx.timerSounds && was.timerSounds)) sfx.stopAll();
      was = fx;
    });

    return () => {
      unsub();
      unsubSettings();
      window.clearTimeout(doneTimer);
      window.clearInterval(titleTick);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
}
