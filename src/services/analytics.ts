/**
 * Product analytics, kept small: a name from the list below and, sometimes, which feature it was about.
 * Nothing is sent unless this build has it on (VITE_ANALYTICS=1), the database has it on, the person
 * hasn't switched it off in Settings, and their browser doesn't ask not to be tracked.
 * Under-13s are never recorded (checked here and by the database).
 */
import { supabase } from './supabase';

export const EVENTS = [
  'landing-viewed', 'demo-finished', 'signup-started', 'signup-finished', 'onboarding-finished', 'session-started', 'session-finished',
  'first-reward', 'first-decoration', 'companion-chosen', 'friend-invited', 'room-finished', 'preview-started', 'preview-finished',
  'upgrade-opened', 'upgrade-dismissed', 'pricing-viewed', 'checkout-started', 'trial-started', 'app-opened',
] as const;
export type AppEvent = (typeof EVENTS)[number];

export const analyticsBuilt = import.meta.env.VITE_ANALYTICS === '1';
const OFF_KEY = 'sl-analytics-off';
const ONCE_KEY = 'sl-analytics-once';

export const analyticsOff = () => {
  try {
    return localStorage.getItem(OFF_KEY) === '1';
  } catch {
    return true;
  }
};
export const setAnalyticsOff = (off: boolean) => {
  try {
    if (off) localStorage.setItem(OFF_KEY, '1');
    else localStorage.removeItem(OFF_KEY);
  } catch {
    /* private mode: nothing is sent anyway */
  }
};

/** Set by the app once the age group is known. */
let child = false;
export const setAnalyticsChild = (v: boolean) => void (child = v);

const asksNotTo = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
};

// lives as long as the tab: enough to see whether one visit went from the landing page to sign-up
const visit = Math.random().toString(36).slice(2, 14);

export function track(name: AppEvent, about: { feature?: string; screen?: string } = {}) {
  if (!analyticsBuilt || !supabase || child || typeof window === 'undefined' || asksNotTo() || analyticsOff()) return;
  // fire and forget: analytics must never slow down or break anything
  void Promise.resolve(supabase.rpc('track_event', { p_name: name, p_visit: visit, p_feature: about.feature ?? null, p_screen: about.screen ?? null })).catch(() => undefined);
}

/** For firsts ("first decoration"): sent once per browser. */
export function trackOnce(name: AppEvent, about?: { feature?: string; screen?: string }) {
  if (!analyticsBuilt) return;
  try {
    const seen = new Set((localStorage.getItem(ONCE_KEY) ?? '').split(','));
    if (seen.has(name)) return;
    seen.add(name);
    localStorage.setItem(ONCE_KEY, [...seen].filter(Boolean).join(','));
  } catch {
    return;
  }
  track(name, about);
}
