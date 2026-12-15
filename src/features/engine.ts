/**
 * App-wide engines mounted once: timer completion (timestamp based, idempotent),
 * reward bookkeeping, achievements, notifications, theme and ambient audio.
 */
import { track } from '@/services/analytics';
import { useEffect } from 'react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useTimer, type SessionRecord } from '@/stores/timer';
import { useGame } from '@/stores/game';
import { useSettings, inQuietHours, type NotifCategory } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { useSound } from '@/stores/sound';
import { elapsed, finishedAt, isBreak, isDone, type TimerMode } from '@/game/timer';
import { focusReward, isCountedSession } from '@/game/economy';
import { ECONOMY } from '@/game/config';
import { ACHIEVEMENTS, type AchContext } from '@/game/achievements';
import { houseStats } from '@/engine/layout';
import { getItem } from '@/engine/catalog';
import { mixer } from '@/lib/audio';
import { dayKey, weekKey } from '@/lib/utils';
import { cloud } from '@/services/cloud';

/* ───────────── notifications ───────────── */
interface AlertOptions {
  link?: string;
  topic?: string;
  sid?: string;
  at?: number;
}

/** Adds a notice to the inbox and, when StudyLand is in the background, shows it as a browser pop-up. */
export function alertUser(cat: NotifCategory | 'system', title: string, body?: string, opts: AlertOptions = {}): boolean {
  if (!useGame.getState().notify({ type: cat, title, body, ...opts })) return false;
  const s = useSettings.getState();
  if (s.notifEnabled && s.browserNotifs && !inQuietHours(s) && document.visibilityState !== 'visible') void popUp(title, body, opts.topic ?? opts.sid ?? cat, opts.link);
  return true;
}

async function popUp(title: string, body: string | undefined, tag: string, link = '/app/notifications') {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  // `renotify`: the same tag replaces the last pop-up, but still makes itself heard
  const options = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag, renotify: true, data: { link } } as NotificationOptions;
  try {
    // phones only allow pop-ups that come from the service worker (a tap is handled in public/sw.js)
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.active) return await reg.showNotification(title, options);
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('sl-open', { detail: link }));
      n.close();
    };
  } catch {
    /* the notice is still in the inbox */
  }
}

/* ───────────── timer actions ───────────── */
export function durationFor(mode: TimerMode): number | null {
  const s = useSettings.getState();
  switch (mode) {
    case 'focus':
      return s.focusMin;
    case 'short':
      return s.shortMin;
    case 'long':
      return s.longMin;
    case 'custom':
      return useTimer.getState().customMin;
    case 'stopwatch':
      return null;
  }
}

export function startTimer(mode: TimerMode, opts?: { id?: string; activity?: string }) {
  const t = useTimer.getState().start(mode, durationFor(mode), opts);
  if (!isBreak(mode)) cloud.startSession(t.id, mode, t.targetMs === null ? null : t.targetMs / 60000, t.subjectId, t.taskId);
  return t;
}

/** Finish the active session now (stopwatch / custom / early finish). */
export function finishNow() {
  completeActive(true);
}

export function skipBreak() {
  const a = useTimer.getState().active;
  if (a && isBreak(a.mode)) {
    useTimer.getState().reset();
    if (useSettings.getState().autoStartFocus) startTimer('focus');
  }
}

let completing = false;
export function completeActive(manual = false) {
  if (completing) return;
  const ts = useTimer.getState();
  const a = ts.active;
  if (!a) return;
  if (!manual && !isDone(a)) return;
  if (ts.history.some((h) => h.id === a.id)) {
    ts.reset();
    return;
  }
  completing = true;
  try {
    const end = manual ? Date.now() : finishedAt(a);
    const ms = Math.min(elapsed(a, end), a.targetMs ?? Number.MAX_SAFE_INTEGER);
    const minutes = ms / 60000;
    const game = useGame.getState();
    const settings = useSettings.getState();
    const brk = isBreak(a.mode);
    let points = 0;
    if (!brk) {
      const r = focusReward(minutes);
      // a counted session always earns points, and its minutes count toward unlocks
      if (r.points > 0) {
        const res = game.reward({ key: `focus:${a.id}`, kind: 'focus', points: r.points, studyMin: Math.floor(minutes), label: 'Focus session complete', meta: { minutes } });
        points = res.points;
        if (res.granted) game.studiedWithCompanions(minutes);
        track('session-finished');
      }
    } else if (minutes >= 3) {
      const res = game.reward({ key: `break:${a.id}`, kind: 'break', points: ECONOMY.breakTaken.points, label: 'Break taken. Well rested.' });
      points = res.points;
    }
    const rec: SessionRecord = {
      id: a.id,
      mode: a.mode,
      kind: brk ? 'break' : 'focus',
      startedAt: a.createdAt,
      endedAt: end,
      durationMs: ms,
      label: a.label,
      subjectId: a.subjectId,
      taskId: a.taskId,
      location: a.location,
      points,
      ...(a.activity ? { activity: a.activity } : {}),
    };
    // a focus session under the short-reward length is kept for stats but doesn't count as a round
    const counted = !brk && isCountedSession(rec);
    const nextCycle = brk ? (a.mode === 'long' ? 0 : ts.cycle) : counted ? ts.cycle + 1 : ts.cycle;
    ts.record(rec, nextCycle);

    if (settings.completionSound) {
      try {
        mixer.chime();
      } catch {
        /* audio blocked */
      }
    }
    if (!brk && !counted) {
      // stopped early: no celebration, no notification, no auto-break
    } else if (!brk) {
      alertUser('session', 'Another session complete.', points ? `+${points} Study Points. Time for a short break.` : 'Nice work. Time for a short break.', { link: '/app/focus' });
      checkGoals();
      if (settings.autoStartBreaks) startTimer(nextCycle >= settings.longEvery ? 'long' : 'short');
    } else {
      alertUser('break', 'Break finished', 'Ready when you are — no rush.', { link: '/app/focus' });
      if (settings.autoStartFocus) startTimer('focus');
    }
  } finally {
    completing = false;
  }
}

/** Daily goal & weekly balance bonuses (each granted once per day/week). */
export function checkGoals() {
  const { history } = useTimer.getState();
  const s = useSettings.getState();
  const game = useGame.getState();
  const today = dayKey();
  const todayMin = history.filter((h) => h.kind === 'focus' && dayKey(h.endedAt) === today).reduce((a, h) => a + h.durationMs / 60000, 0);
  if (s.dailyGoalMin > 0 && todayMin >= s.dailyGoalMin) {
    game.reward({ key: `daily-goal:${today}`, kind: 'daily-goal', points: ECONOMY.dailyGoal.points, label: 'Daily goal reached' });
  }
  const wk = weekKey();
  const weekSessions = history.filter((h) => weekKey(h.endedAt) === wk);
  const days = new Set(weekSessions.filter(isCountedSession).map((h) => dayKey(h.endedAt)));
  const tookBreaks = weekSessions.some((h) => h.kind === 'break');
  if (days.size >= ECONOMY.weeklyBalance.daysRequired && tookBreaks) {
    const r = game.reward({ key: `weekly:${wk}`, kind: 'weekly', points: ECONOMY.weeklyBalance.points, label: 'Balanced week bonus' });
    if (r.granted) alertUser('weekly', 'A balanced week.', `You focused on ${days.size} different days and remembered your breaks.`, { link: '/app/stats' });
  }
}

/** Completing a task: plan update + one-time reward per task id. */
export function completeTask(id: string) {
  const res = usePlan.getState().completeTask(id);
  if (!res) return null;
  useGame.getState().reward({ key: `task:${id}`, kind: 'task', points: ECONOMY.task.points, label: `Task done: ${res.task.title}` });
  return res;
}

/* ───────────── achievements ───────────── */
export function achievementContext(): AchContext {
  const g = useGame.getState();
  const t = useTimer.getState();
  const p = usePlan.getState();
  const st = houseStats(g.house);
  const focus = t.history.filter((h) => h.kind === 'focus');
  const counted = t.history.filter(isCountedSession);
  const breaks = t.history.filter((h) => h.kind === 'break');
  const focusDays = new Set(counted.map((h) => dayKey(h.endedAt)));
  const balancedDay = breaks.some((b) => focusDays.has(dayKey(b.endedAt)));
  const s = useSettings.getState();
  const byDay = new Map<string, number>();
  focus.forEach((h) => byDay.set(dayKey(h.endedAt), (byDay.get(dayKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
  const days = [...focusDays].sort();
  let gap = false;
  for (let i = 1; i < days.length; i++) if (differenceInCalendarDays(parseISO(days[i]), parseISO(days[i - 1])) >= 3) gap = true;
  return {
    focusSessions: counted.length,
    breaks: breaks.length,
    tasksDone: p.tasks.filter((x) => x.completedAt).length,
    purchases: g.wallet.txns.filter((x) => x.kind === 'purchase').length,
    floorTiles: Object.keys(g.house.floors).length,
    walls: Object.keys(g.house.walls).length,
    roofs: st.roofs,
    furniture: g.house.objects.filter((o) => ['furniture', 'kitchen', 'lighting', 'decor', 'rug'].includes(getItem(o.item)?.category ?? '')).length,
    plantsGarden: st.plants + st.garden,
    upperTiles: Object.keys(g.house.floors).filter((k) => !k.startsWith('0:')).length,
    landExpanded: g.house.land > 8 || Object.keys(g.wallet.keys).some((k) => k.startsWith('land')),
    balancedDay,
    dailyGoalMet: s.dailyGoalMin > 0 && [...byDay.values()].some((m) => m >= s.dailyGoalMin),
    together: t.history.filter((h) => h.together).length,
    communityPosts: g.wallet.keys['community:first-post'] ? 1 : 0,
    returnedAfterBreak: gap,
    avatarCustomized: !!g.wallet.keys['avatar:customized'],
  };
}

function evaluateAchievements() {
  const g = useGame.getState();
  if (!g.profile.onboarded) return;
  const ctx = achievementContext();
  for (const a of ACHIEVEMENTS) {
    if (g.achievements[a.id]) continue;
    const [v, target] = a.progress(ctx);
    if (v >= target) g.unlockAchievement(a.id, a.title, a.points);
  }
}

/* ───────────── deadline reminders ───────────── */
export function checkDeadlines() {
  const g = useGame.getState();
  const today = dayKey();
  for (const e of usePlan.getState().events) {
    if ((e.type !== 'exam' && e.type !== 'assignment') || e.date < today || e.doneDates.includes(e.date)) continue;
    const days = differenceInCalendarDays(parseISO(e.date), new Date());
    if (days > 2) continue;
    const key = `${e.id}:${e.date}:${days}`;
    if (useGame.getState().reminded.includes(key)) continue;
    const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
    const exam = e.type === 'exam';
    // remembered only once it was really given, so switching reminders back on still works today
    if (alertUser(exam ? 'exam' : 'deadline', `${exam ? 'Exam' : 'Assignment'} ${when}: ${e.title}`, 'You’ve got this.', { link: '/app/planner', topic: `remind:${e.id}` })) g.markReminded(key);
  }
}

/* ───────────── theme ───────────── */
function applyTheme() {
  const s = useSettings.getState();
  const dark = s.theme === 'dark' || (s.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.classList.toggle('reduce-motion', s.reducedMotion);
  root.style.setProperty('--sl-scale', String(s.uiScale));
}

/** While a focus session runs, ambient creatures (butterflies, birds, wandering pets) rest so nothing distracts. */
function applyFocusCalm() {
  const a = useTimer.getState().active;
  document.documentElement.classList.toggle('focus-calm', !!a && a.running && (a.mode === 'focus' || a.mode === 'custom'));
}

/**
 * XP became hours studied (Dec 2026). A guest's wallet starts the new count at 0, so rebuild it
 * once from the counted sessions on this device. Signed-in players get the server's number on sync.
 */
function rebuildStudyMinutes() {
  const g = useGame.getState();
  if (!g.profile.onboarded || g.wallet.keys['hours:v1']) return;
  const fromHistory = useTimer.getState().history.filter(isCountedSession).reduce((m, h) => m + Math.floor(h.durationMs / 60000), 0);
  useGame.setState({ wallet: { ...g.wallet, studyMin: Math.max(g.wallet.studyMin ?? 0, fromHistory), keys: { ...g.wallet.keys, 'hours:v1': true } } });
}

export function useAppEngines() {
  useEffect(() => {
    rebuildStudyMinutes();
    // timer tick — compares timestamps, so throttled background tabs stay accurate
    const tick = () => {
      const a = useTimer.getState().active;
      if (a && a.running && isDone(a)) completeActive();
    };
    const iv = window.setInterval(tick, 500);
    const vis = () => {
      tick();
      document.documentElement.classList.toggle('paused-motion', document.visibilityState !== 'visible');
      if (document.visibilityState === 'visible') checkDeadlines();
    };
    document.addEventListener('visibilitychange', vis);
    tick();

    applyTheme();
    applyFocusCalm();
    const u5 = useTimer.subscribe(applyFocusCalm);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    const unsubSettings = useSettings.subscribe(applyTheme);

    let achTimer: number | undefined;
    const queueAch = () => {
      window.clearTimeout(achTimer);
      achTimer = window.setTimeout(evaluateAchievements, 400);
    };
    const u1 = useGame.subscribe(queueAch);
    const u2 = useTimer.subscribe(queueAch);
    const u3 = usePlan.subscribe(queueAch);
    queueAch();

    checkDeadlines();
    const dl = window.setInterval(checkDeadlines, 30 * 60_000);
    // an exam added for tomorrow is worth a reminder now, not at the next half hour
    let dlTimer: number | undefined;
    const u6 = usePlan.subscribe((s, prev) => {
      if (s.events === prev.events) return;
      window.clearTimeout(dlTimer);
      dlTimer = window.setTimeout(checkDeadlines, 1500);
    });

    const applySound = () => {
      const s = useSound.getState();
      if (!s.playing) return;
      mixer.apply(s.volumes, s.master, s.muted);
    };
    const u4 = useSound.subscribe(applySound);

    return () => {
      window.clearInterval(iv);
      window.clearInterval(dl);
      document.removeEventListener('visibilitychange', vis);
      mq.removeEventListener('change', applyTheme);
      unsubSettings();
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      window.clearTimeout(dlTimer);
    };
  }, []);
}
