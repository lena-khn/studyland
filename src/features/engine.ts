/**
 * App-wide engines mounted once: timer completion (timestamp based, idempotent),
 * reward bookkeeping, achievements, notifications, theme and ambient audio.
 */
import { useEffect } from 'react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useTimer, type SessionRecord } from '@/stores/timer';
import { useGame } from '@/stores/game';
import { useSettings, inQuietHours, type NotifCategory } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { useSound } from '@/stores/sound';
import { elapsed, finishedAt, isBreak, isDone, type TimerMode } from '@/game/timer';
import { focusReward } from '@/game/economy';
import { ECONOMY } from '@/game/config';
import { ACHIEVEMENTS, type AchContext } from '@/game/achievements';
import { houseStats } from '@/engine/layout';
import { getItem } from '@/engine/catalog';
import { mixer } from '@/lib/audio';
import { dayKey, weekKey } from '@/lib/utils';
import { cloud } from '@/services/cloud';

/* ───────────── notifications ───────────── */
/**
 * Records a notification in the inbox and, optionally, raises a browser
 * notification. Timer and room moments pass `push: false`: their pop-ups,
 * cards and sounds come from features/notify (one tab, once).
 */
export function alertUser(cat: NotifCategory, title: string, body?: string, link?: string, opts: { push?: boolean } = {}) {
  const s = useSettings.getState();
  if (!s.notifEnabled || !s.notifCategories[cat]) return;
  useGame.getState().notify({ type: cat, title, body, link });
  if (opts.push === false || inQuietHours(s)) return;
  if (s.browserNotifs && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    try {
      new Notification(title, { body, icon: '/icon-192.png', tag: cat });
    } catch {
      /* some platforms only allow notifications from a service worker */
    }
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

export function startTimer(mode: TimerMode) {
  const t = useTimer.getState().start(mode, durationFor(mode));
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
    let xp = 0;
    if (!brk) {
      const r = focusReward(minutes);
      if (r.points > 0 || r.xp > 0) {
        // quiet: the points card comes from the notification system, a beat after the completion
        const res = game.reward({ key: `focus:${a.id}`, kind: 'focus', points: r.points, xp: r.xp, label: 'Focus session complete', meta: { minutes }, quiet: true });
        points = res.points;
        xp = res.xp;
      }
    } else if (minutes >= 3) {
      const res = game.reward({ key: `break:${a.id}`, kind: 'break', points: ECONOMY.breakTaken.points, xp: ECONOMY.breakTaken.xp, label: 'Break taken — well rested!', quiet: true });
      points = res.points;
      xp = res.xp;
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
      xp,
    };
    const nextCycle = brk ? (a.mode === 'long' ? 0 : ts.cycle) : ts.cycle + 1;
    ts.record(rec, nextCycle);

    // the completion sound, card and browser notification come from features/notify,
    // which reacts to this record landing in history (so it fires once, in one tab)
    if (!brk) {
      alertUser('session', 'Focus session complete', points ? `+${points} Study Points. Time for a little break.` : 'Nice work. Time for a little break.', '/app/focus', { push: false });
      checkGoals();
      if (settings.autoStartBreaks) startTimer(nextCycle >= settings.longEvery ? 'long' : 'short');
    } else {
      alertUser('break', 'Break finished', 'Ready when you are. No rush.', '/app/focus', { push: false });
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
    game.reward({ key: `daily-goal:${today}`, kind: 'daily-goal', points: ECONOMY.dailyGoal.points, xp: ECONOMY.dailyGoal.xp, label: 'Daily goal reached' });
  }
  const wk = weekKey();
  const weekSessions = history.filter((h) => weekKey(h.endedAt) === wk);
  const days = new Set(weekSessions.filter((h) => h.kind === 'focus').map((h) => dayKey(h.endedAt)));
  const tookBreaks = weekSessions.some((h) => h.kind === 'break');
  if (days.size >= ECONOMY.weeklyBalance.daysRequired && tookBreaks) {
    const r = game.reward({ key: `weekly:${wk}`, kind: 'weekly', points: ECONOMY.weeklyBalance.points, xp: ECONOMY.weeklyBalance.xp, label: 'Balanced week bonus' });
    if (r.granted) alertUser('weekly', 'Balanced week!', `You focused on ${days.size} different days and remembered your breaks.`);
  }
}

/** Completing a task: plan update + one-time reward per task id. */
export function completeTask(id: string) {
  const res = usePlan.getState().completeTask(id);
  if (!res) return null;
  useGame.getState().reward({ key: `task:${id}`, kind: 'task', points: ECONOMY.task.points, xp: ECONOMY.task.xp, label: `Task done: ${res.task.title}` });
  return res;
}

/* ───────────── achievements ───────────── */
export function achievementContext(): AchContext {
  const g = useGame.getState();
  const t = useTimer.getState();
  const p = usePlan.getState();
  const st = houseStats(g.house);
  const focus = t.history.filter((h) => h.kind === 'focus');
  const breaks = t.history.filter((h) => h.kind === 'break');
  const focusDays = new Set(focus.map((h) => dayKey(h.endedAt)));
  const balancedDay = breaks.some((b) => focusDays.has(dayKey(b.endedAt)));
  const s = useSettings.getState();
  const byDay = new Map<string, number>();
  focus.forEach((h) => byDay.set(dayKey(h.endedAt), (byDay.get(dayKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
  const days = [...focusDays].sort();
  let gap = false;
  for (let i = 1; i < days.length; i++) if (differenceInCalendarDays(parseISO(days[i]), parseISO(days[i - 1])) >= 3) gap = true;
  return {
    focusSessions: focus.length,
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
    houseScore: st.score,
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
function checkDeadlines() {
  const g = useGame.getState();
  const today = dayKey();
  const plan = usePlan.getState();
  plan.events
    .filter((e) => (e.type === 'exam' || e.type === 'assignment') && e.date >= today)
    .forEach((e) => {
      const days = differenceInCalendarDays(parseISO(e.date), new Date());
      if (days > 2) return;
      const key = `remind:${e.id}:${days}`;
      if (g.notifications.some((n) => n.body?.includes(key))) return;
      const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
      alertUser(e.type === 'exam' ? 'exam' : 'deadline', `${e.type === 'exam' ? 'Exam' : 'Assignment'} ${when}: ${e.title}`, `You’ve got this. (${key})`, '/app/planner');
    });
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

export function useAppEngines() {
  useEffect(() => {
    // timer tick — compares timestamps, so throttled background tabs stay accurate
    const tick = () => {
      const a = useTimer.getState().active;
      if (a && a.running && isDone(a)) completeActive();
    };
    const iv = window.setInterval(tick, 500);
    const vis = () => {
      tick();
      document.documentElement.classList.toggle('paused-motion', document.visibilityState !== 'visible');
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

    const applySound = () => {
      const s = useSound.getState();
      if (!s.playing) return;
      mixer.apply(s.volumes, s.master, s.muted || useSettings.getState().fx.muteAll);
    };
    const u4 = useSound.subscribe(applySound);
    // Mute all also covers the ambient mix
    let muteAll = useSettings.getState().fx.muteAll;
    const u6 = useSettings.subscribe((st) => {
      if (st.fx.muteAll === muteAll) return;
      muteAll = st.fx.muteAll;
      applySound();
    });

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
    };
  }, []);
}
