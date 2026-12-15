import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// the stores save to the browser; a small stand-in is enough here
const disk = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
const shown: Array<{ title: string; body?: string; data: { link: string } }> = [];
const page = { visibilityState: 'visible' };
vi.stubGlobal('document', page);
vi.stubGlobal('Notification', { permission: 'granted' });
vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ active: true, showNotification: async (title: string, o: { body?: string; data: { link: string } }) => void shown.push({ title, ...o }) }) } });

let engine: typeof import('./engine');
let game: typeof import('@/stores/game').useGame;
let settings: typeof import('@/stores/settings').useSettings;
let plan: typeof import('@/stores/plan').usePlan;
let live: typeof import('./community/CommunityLive');
beforeAll(async () => {
  engine = await import('./engine');
  game = (await import('@/stores/game')).useGame;
  settings = (await import('@/stores/settings')).useSettings;
  plan = (await import('@/stores/plan')).usePlan;
  live = await import('./community/CommunityLive');
}, 60_000);

const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const exam = (n: number, extra = {}) => ({ id: 'ev-1', title: 'Biology', type: 'exam' as const, date: day(n), start: null, end: null, subjectId: null, recurrence: 'none' as const, doneDates: [] as string[], notes: '', ...extra });
const titles = () => game.getState().notifications.map((n) => n.title);

beforeEach(() => {
  game.setState({ notifications: [], reminded: [] });
  const s = settings.getState();
  settings.setState({ notifEnabled: true, browserNotifs: false, quietHours: { ...s.quietHours, enabled: false }, notifCategories: { session: true, break: true, deadline: true, exam: true, achievement: true, friend: true, unlock: true, weekly: true } });
  plan.setState({ events: [] });
  page.visibilityState = 'visible';
  shown.length = 0;
});

describe('reminders', () => {
  it('come once, with clean text, and stay gone after you delete them', () => {
    plan.setState({ events: [exam(1)] });
    engine.checkDeadlines();
    expect(titles()).toEqual(['Exam tomorrow: Biology']);
    expect(game.getState().notifications[0].body).not.toContain('remind');
    game.getState().clearNotification(game.getState().notifications[0].id);
    engine.checkDeadlines();
    expect(titles()).toEqual([]);
  });

  it('replace the earlier reminder for the same exam, follow a moved date, and skip finished work', () => {
    plan.setState({ events: [exam(2)] });
    engine.checkDeadlines();
    plan.setState({ events: [exam(0)] });
    engine.checkDeadlines();
    expect(titles()).toEqual(['Exam today: Biology']);
    plan.setState({ events: [exam(1, { id: 'ev-2', doneDates: [day(1)] }), exam(5, { id: 'ev-3' })] });
    engine.checkDeadlines();
    expect(titles()).toHaveLength(1);
  });

  it('still arrive today if reminders were off and you switch them back on', () => {
    const on = settings.getState().notifCategories;
    settings.setState({ notifCategories: { ...on, exam: false } });
    plan.setState({ events: [exam(1)] });
    engine.checkDeadlines();
    expect(titles()).toEqual([]);
    settings.setState({ notifCategories: on });
    engine.checkDeadlines();
    expect(titles()).toHaveLength(1);
  });
});

describe('your choices', () => {
  it('are respected by every kind, while StudyLand’s own notes still arrive', () => {
    const s = settings.getState();
    settings.setState({ notifCategories: { ...s.notifCategories, achievement: false, unlock: false } });
    const { notify } = game.getState();
    expect(notify({ type: 'achievement', title: 'Badge' })).toBe(false);
    expect(notify({ type: 'unlock', title: 'Pieces' })).toBe(false);
    settings.setState({ notifEnabled: false });
    expect(notify({ type: 'friend', title: 'Hello' })).toBe(false);
    expect(notify({ type: 'system', title: 'A note from the moderators' })).toBe(true);
  });

  it('pop up only in the background, outside quiet hours, with the page to open', async () => {
    settings.setState({ browserNotifs: true });
    engine.alertUser('break', 'Break finished', 'Ready?', { link: '/app/focus' });
    await new Promise((r) => setTimeout(r));
    expect(shown).toHaveLength(0);
    page.visibilityState = 'hidden';
    engine.alertUser('break', 'Break finished', 'Ready?', { link: '/app/focus' });
    await vi.waitFor(() => expect(shown).toHaveLength(1));
    expect(shown[0].data.link).toBe('/app/focus');
    settings.setState({ quietHours: { enabled: true, start: '00:00', end: '23:59' } });
    engine.alertUser('break', 'Break finished');
    await new Promise((r) => setTimeout(r));
    expect(shown.length).toBeLessThanOrEqual(1);
  });
});

describe('notices from friends', () => {
  it('are never shown twice, and reading or deleting one is reported to the server', () => {
    const send = () => engine.alertUser('friend', 'Ana sent you a friend request', undefined, { sid: 's1' });
    expect(send()).toBe(true);
    expect(send()).toBe(false);
    const before = game.getState().notifications;
    expect(live.justRead(before, before)).toEqual([]);
    game.getState().markRead([before[0].id]);
    expect(live.justRead(game.getState().notifications, before)).toEqual(['s1']);
    expect(live.justRead([], before)).toEqual(['s1']);
  });

  it('read on another device are read here too, but a brand-new one is left alone', () => {
    const now = Date.now();
    const n = (sid: string, at: number) => ({ id: `n-${sid}`, type: 'friend' as const, title: sid, at, read: false, sid });
    expect(live.readElsewhere([n('old', now - 60_000), n('waiting', now - 60_000), n('new', now)], ['waiting'], now)).toEqual(['n-old']);
  });
});
