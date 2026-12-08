import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '@/lib/idbStorage';
import type { Melody, SoundTheme } from '@/lib/sfx';

export type Theme = 'light' | 'dark' | 'system';
export type NotifCategory = 'session' | 'break' | 'deadline' | 'exam' | 'achievement' | 'friend' | 'unlock' | 'weekly';

/** Timer sounds and in-app notification preferences. */
export interface FxSettings {
  /** start / pause / resume / completion cues */
  timerSounds: boolean;
  timerVolume: number;
  /** points, invitations, people joining */
  notifVolume: number;
  focusDoneSound: Melody;
  breakDoneSound: Melody;
  theme: SoundTheme;
  /** in-app cards for timer moments */
  inAppCards: boolean;
  inviteNotifs: boolean;
  /** silences every timer cue, notification sound and the ambient mix */
  muteAll: boolean;
}

export const DEFAULT_FX: FxSettings = {
  timerSounds: true,
  timerVolume: 0.7,
  notifVolume: 0.6,
  focusDoneSound: 'bloom',
  breakDoneSound: 'tower',
  theme: 'chimes',
  inAppCards: true,
  inviteNotifs: true,
  muteAll: false,
};

export interface Settings {
  theme: Theme;
  reducedMotion: boolean;
  /** Lightweight worlds: a still, composed landscape (no WebGL animation, particles or parallax). */
  lightScenes: boolean;
  /** World time of day: follow the clock, or pin a phase. */
  environment: 'auto' | 'morning' | 'afternoon' | 'sunset' | 'night';
  /** What your companion busies itself with during focus sessions. */
  focusActivity: string;
  uiScale: number;
  focusMin: number;
  shortMin: number;
  longMin: number;
  longEvery: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  completionSound: boolean;
  dailyGoalMin: number;
  weeklyGoalDays: number;
  notifEnabled: boolean;
  browserNotifs: boolean;
  notifCategories: Record<NotifCategory, boolean>;
  quietHours: { enabled: boolean; start: string; end: string };
  muteAmbientOnAlerts: boolean;
  fx: FxSettings;
  privacy: {
    profileVisibility: 'private' | 'friends';
    houseVisibility: 'private' | 'friends' | 'public';
    showcaseOptIn: boolean;
    rankingOptIn: boolean;
    onlineStatus: boolean;
    activitySharing: boolean;
    discoverable: boolean;
    friendRequests: 'everyone' | 'nobody';
    /** Who sees my online status: everyone in my age group (and I walk around the live town), friends only, or nobody. */
    onlineVisibility: 'everyone' | 'friends' | 'nobody';
    /** Private messages from friends, or nobody. */
    messages: 'friends' | 'nobody';
    /** Gifts from friends, or nobody. */
    gifts: 'friends' | 'nobody';
  };
}

interface S extends Settings {
  set: (p: Partial<Settings>) => void;
  setPrivacy: (p: Partial<Settings['privacy']>) => void;
  setFx: (p: Partial<FxSettings>) => void;
  reset: () => void;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light', // bright & cozy by default; dark is an opt-in preference
  reducedMotion: false,
  lightScenes: false,
  environment: 'auto',
  focusActivity: 'baking',
  uiScale: 1,
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  completionSound: true,
  dailyGoalMin: 60,
  weeklyGoalDays: 4,
  notifEnabled: true,
  browserNotifs: false,
  notifCategories: { session: true, break: true, deadline: true, exam: true, achievement: true, friend: true, unlock: true, weekly: true },
  quietHours: { enabled: false, start: '22:00', end: '07:00' },
  muteAmbientOnAlerts: false,
  fx: DEFAULT_FX,
  privacy: {
    profileVisibility: 'private',
    houseVisibility: 'private',
    showcaseOptIn: false,
    rankingOptIn: false,
    onlineStatus: false,
    activitySharing: false,
    discoverable: false,
    friendRequests: 'everyone',
    onlineVisibility: 'nobody',
    messages: 'friends',
    gifts: 'friends',
  },
};

export const useSettings = create<S>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      set: (p) => set(p),
      // `onlineStatus` (the older on/off switch) and `onlineVisibility` stay in step
      setPrivacy: (p) => {
        const next = { ...get().privacy, ...p };
        if (p.onlineVisibility) next.onlineStatus = p.onlineVisibility !== 'nobody';
        else if (p.onlineStatus === false) next.onlineVisibility = 'nobody';
        else if (p.onlineStatus === true && next.onlineVisibility === 'nobody') next.onlineVisibility = 'friends';
        set({ privacy: next });
      },
      setFx: (p) => set({ fx: { ...get().fx, ...p } }),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'sl-settings',
      storage: createJSONStorage(() => idbStorage),
      version: 4,
      // v2: light mode became the default. 'system' was the old implicit default, so move it to light once.
      // v3: new privacy fields for the community (online visibility, messages, gifts).
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<Settings>;
        if (version < 2 && p.theme === 'system') p.theme = 'light';
        // v4: timer sounds moved into `fx`; the old completion-chime switch carries over
        if (version < 4) p.fx = { ...DEFAULT_FX, timerSounds: p.completionSound ?? true };
        if (version < 3) {
          const old = (p.privacy ?? {}) as Partial<Settings['privacy']>;
          p.privacy = { ...DEFAULT_SETTINGS.privacy, ...old, onlineVisibility: old.onlineStatus ? 'friends' : 'nobody' };
        }
        return p as S;
      },
      // nested objects added in later versions keep their defaults
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<S>;
        return { ...current, ...p, privacy: { ...current.privacy, ...(p.privacy ?? {}) }, fx: { ...current.fx, ...(p.fx ?? {}) } };
      },
    },
  ),
);

export function inQuietHours(s: Settings, d = new Date()) {
  if (!s.quietHours.enabled) return false;
  const m = d.getHours() * 60 + d.getMinutes();
  const p = (t: string) => {
    const [h, mm] = t.split(':').map(Number);
    return h * 60 + mm;
  };
  const a = p(s.quietHours.start);
  const b = p(s.quietHours.end);
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
