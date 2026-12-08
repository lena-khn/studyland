/**
 * One path for every timer / room moment:
 *   claim the event's key (one tab, once) → card → sound → browser notification.
 *
 * Copy follows the voice guide: short, kind, no guilt, at most one "!".
 */
import { useSettings, inQuietHours } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { sceneActivity } from '@/features/focus/scene/activities';
import { CUE_BUS, sfx, type Cue } from '@/lib/sfx';
import { mixer } from '@/lib/audio';
import type { Mood } from '@/assets/characters';
import { claimer, createGate, DEFAULT_TTL } from './dedupe';
import { useNotify, type Note, type NoteAction } from './store';
import type { RoomEvent, TimerEvent } from './transitions';

export type FxCategory = 'timer' | 'room' | 'invite' | 'reward';

export interface FxSpec {
  key: string;
  category: FxCategory;
  title: string;
  body?: string;
  cue: Cue | null;
  /** show the card but don't make a sound */
  silent?: boolean;
  tone: Note['tone'];
  icon: Note['icon'];
  mood: Mood;
  motion?: Note['motion'];
  group?: string;
  ttl?: number;
  sticky?: boolean;
  actions?: NoteAction[];
  /** raise an OS notification when the tab is in the background (default: yes) */
  push?: boolean;
  /** claim lifetime: how long the same key stays "already fired" */
  claimTtl?: number;
}

const gate = createGate();
let lastCompletion = 0;

/** Volume for a cue after settings (0 = don't play). */
export function cueVolume(cue: Cue): number {
  const { fx } = useSettings.getState();
  if (fx.muteAll) return 0;
  if (CUE_BUS[cue] === 'timer') return fx.timerSounds ? fx.timerVolume : 0;
  return fx.notifVolume;
}

export function playCue(cue: Cue, melodyOverride?: Parameters<typeof sfx.play>[1]['melody']) {
  const { fx, muteAmbientOnAlerts } = useSettings.getState();
  const volume = cueVolume(cue);
  const melody = melodyOverride ?? (cue === 'focusEnd' ? fx.focusDoneSound : cue === 'breakEnd' ? fx.breakDoneSound : undefined);
  const ok = sfx.play(cue, { theme: fx.theme, volume, melody });
  if (ok && muteAmbientOnAlerts && (cue === 'focusEnd' || cue === 'breakEnd')) {
    mixer.duck(true);
    window.setTimeout(() => mixer.duck(false), 2600);
  }
  return ok;
}

function browserPush(spec: FxSpec) {
  const s = useSettings.getState();
  if (spec.push === false || !s.browserNotifs || !s.notifEnabled || inQuietHours(s)) return;
  if (typeof document === 'undefined' || document.visibilityState === 'visible') return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    // silent: the tab plays its own (gentler) sound; the tag stops the OS stacking repeats
    const n = new Notification(spec.title, { body: spec.body, icon: '/icon.svg', tag: spec.key, silent: true });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* some platforms only allow notifications from a service worker */
  }
}

/** Fire one moment. Resolves true if this tab was the one that showed it. */
export async function fire(spec: FxSpec): Promise<boolean> {
  const s = useSettings.getState();
  if (spec.category === 'invite' && !s.fx.inviteNotifs) return false;
  if (!(await claimer.claim(spec.key, spec.claimTtl ?? DEFAULT_TTL))) return false;

  const cards = s.notifEnabled && (spec.category !== 'timer' || s.fx.inAppCards);
  if (cards) {
    useNotify.getState().push({
      key: spec.key,
      group: spec.group,
      title: spec.title,
      body: spec.body,
      tone: spec.tone,
      icon: spec.icon,
      mood: spec.mood,
      motion: spec.motion,
      actions: spec.actions,
      sticky: spec.sticky,
      ttl: spec.ttl ?? 5200,
    });
  }
  if (spec.cue && !spec.silent && gate(`cue:${spec.cue}`, 350)) {
    if (spec.cue === 'focusEnd' || spec.cue === 'breakEnd') lastCompletion = Date.now();
    playCue(spec.cue);
  }
  browserPush(spec);
  return true;
}

/* ───────────────────────── timer copy ───────────────────────── */

const ACT_MOOD: Record<string, Mood> = { studying: 'focus', reading: 'read', gardening: 'garden', cooking: 'cook', baking: 'cook', painting: 'paint', building: 'build', knitting: 'focus', fishing: 'idle' };

/** A completion and an auto-started next phase within this window read as one moment. */
const CHAIN_MS = 4000;

export function describeTimer(e: TimerEvent): FxSpec | null {
  const s = useSettings.getState();
  const act = sceneActivity(s.focusActivity);
  const name = useGame.getState().companion.name || 'Your companion';
  const brk = e.mode === 'short' || e.mode === 'long';
  switch (e.type) {
    case 'start': {
      // an automatic start right after a completion: fold it into the completion card
      if (Date.now() - lastCompletion < CHAIN_MS) {
        const doneKey = useNotify.getState().notes.find((n) => n.key.startsWith('done:'))?.key;
        if (doneKey) useNotify.getState().patch(doneKey, { body: brk ? (e.mode === 'long' ? 'Your long break starts now. Rest well.' : 'Your short break starts now. Stretch a little.') : 'The next focus is underway.' });
        return { key: e.key, category: 'timer', title: '', cue: null, tone: 'quiet', icon: 'play', mood: 'idle', push: false, ...CHAINED };
      }
      if (e.mode === 'short')
        return { key: e.key, category: 'timer', group: 'timer-state', title: 'Short break', body: 'Stretch, sip some water, look out a window.', cue: 'breakStart', tone: 'break', icon: 'coffee', mood: 'break', motion: 'stretch' };
      if (e.mode === 'long')
        return { key: e.key, category: 'timer', group: 'timer-state', title: 'Long break', body: 'You’ve earned a proper rest. See you in a bit.', cue: 'breakStart', tone: 'break', icon: 'moon', mood: 'sleep', motion: 'breathe' };
      return { key: e.key, category: 'timer', group: 'timer-state', title: 'Time to focus!', body: 'Your little world is growing.', cue: 'start', tone: 'focus', icon: 'play', mood: ACT_MOOD[act.id] ?? 'focus', motion: 'hop' };
    }
    case 'pause':
      return { key: e.key, category: 'timer', group: 'timer-state', title: 'Taking a moment?', body: 'Resume whenever you’re ready.', cue: 'pause', tone: 'quiet', icon: 'pause', mood: 'idle', motion: 'breathe', ttl: 4200, push: false };
    case 'resume':
      return { key: e.key, category: 'timer', group: 'timer-state', title: 'Welcome back', body: brk ? 'Back to your break.' : `${name} picked up right where you left off.`, cue: 'resume', tone: brk ? 'break' : 'focus', icon: 'play', mood: brk ? 'break' : (ACT_MOOD[act.id] ?? 'focus'), motion: 'hop', ttl: 3800, push: false };
    case 'complete':
      if (e.kind === 'focus')
        return { key: e.key, category: 'timer', group: 'timer-done', title: 'Focus complete', body: `${act.done}. Lovely work.`, cue: 'focusEnd', tone: 'focus', icon: 'sparkle', mood: 'cheer', motion: 'bloom', ttl: 7000 };
      return { key: e.key, category: 'timer', group: 'timer-done', title: 'Break’s over', body: 'Ready when you are. No rush.', cue: 'breakEnd', tone: 'break', icon: 'bell', mood: 'wake', motion: 'stretch', ttl: 6500 };
    case 'reset':
      return null;
  }
}

/** Fake spec for a chained start: claimed (so other tabs stay quiet) but nothing shown. */
const CHAINED: Partial<FxSpec> = { silent: true };

export function pointsSpec(key: string, points: number): FxSpec {
  return { key, category: 'reward', group: 'reward', title: `You’ve earned +${points} Study Points!`, body: 'They’re waiting in your wallet.', cue: 'points', tone: 'reward', icon: 'coin', mood: 'happy', motion: 'hop', ttl: 5200, push: false };
}

/** Timer events → fired moments (with the points card a beat after a completion). */
export function fireTimer(e: TimerEvent) {
  const spec = describeTimer(e);
  if (!spec) return;
  if (!spec.title) {
    // chained auto-start: claim only
    void claimer.claim(spec.key);
    return;
  }
  void fire(spec).then((mine) => {
    if (mine && e.type === 'complete' && e.points > 0) {
      // after the completion phrase has had its moment, so the two never overlap
      window.setTimeout(() => void fire(pointsSpec(`points:${e.id}`, e.points)), 1700);
    }
  });
}

/* ───────────────────────── room copy ───────────────────────── */

export function describeRoom(e: RoomEvent, nameOf: (id: string | null) => string): FxSpec {
  switch (e.type) {
    case 'room-start':
      return e.mine
        ? { key: e.key, category: 'room', group: 'room-state', title: 'Group focus started', body: `${e.focusMin} minutes together. Everyone’s in.`, cue: 'start', tone: 'focus', icon: 'users', mood: 'focus', motion: 'hop' }
        : { key: e.key, category: 'room', group: 'room-state', title: `${nameOf(e.by)} started a group focus`, body: `${e.focusMin} minutes together. You’ve got this.`, cue: 'start', tone: 'focus', icon: 'users', mood: 'focus', motion: 'hop' };
    case 'room-pause':
      return { key: e.key, category: 'room', group: 'room-state', title: 'Paused for everyone', body: 'Take a breath. The room will wait.', cue: 'pause', tone: 'quiet', icon: 'pause', mood: 'idle', motion: 'breathe', ttl: 4200, push: false };
    case 'room-resume':
      return { key: e.key, category: 'room', group: 'room-state', title: 'Back to it, together', body: 'The room is focusing again.', cue: 'resume', tone: 'focus', icon: 'play', mood: 'focus', motion: 'hop', ttl: 3800, push: false };
    case 'room-break':
      return { key: e.key, category: 'room', group: 'room-state', title: 'Group break', body: `Everyone’s resting for ${e.breakMin} minutes.`, cue: 'focusEnd', tone: 'break', icon: 'coffee', mood: 'break', motion: 'stretch', ttl: 6000 };
    case 'room-break-end':
      return { key: e.key, category: 'room', group: 'room-state', title: 'Break’s over', body: `Round ${e.cycle} of ${e.cycles}. Back to the books.`, cue: 'breakEnd', tone: 'focus', icon: 'bell', mood: 'wake', motion: 'hop', ttl: 6000 };
    case 'room-end':
      return { key: e.key, category: 'room', group: 'room-state', title: 'Session complete', body: 'You studied together. That counts.', cue: 'focusEnd', tone: 'focus', icon: 'flag', mood: 'cheer', motion: 'bloom', ttl: 7000 };
    case 'room-join':
      // during a running focus block: the card shows, the room stays quiet
      return { key: e.key, category: 'room', group: 'room-join', title: `${nameOf(e.userId)} pulled up a chair`, body: e.quiet ? 'Say hi on the next break.' : 'Say hi when you’re ready.', cue: 'join', silent: e.quiet, tone: 'social', icon: 'users', mood: 'wave', motion: 'wave', ttl: 4200, push: false, claimTtl: 3 * 60_000 };
    case 'room-points':
      return pointsSpec(e.key, e.points);
  }
}
