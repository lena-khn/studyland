/**
 * Focus — a full-screen, illustrated place to concentrate.
 *
 * Built from the landing page's own kit, so it reads as the same world: the
 * sunburst sky and cumulus banks, ink-contoured hills and homes, the comic
 * title type for the countdown, the springy ink buttons and round chips,
 * paper tags, the paper grain, the pointer physics (planes parallax, clouds
 * get pushed, flowers bend, eyes follow) and pokes.
 *
 * Composition (back to front): the valley (FocusWorld) with your companion
 * working on the session's piece on the near hill → the countdown lettered
 * into the sky → a vine that grows with the session → one primary action.
 * The piece *is* the progress: seeds become flowers, vegetables become soup,
 * a blank canvas becomes a landscape. While a session runs the interface
 * steps back after a few still seconds; everything stays reachable from the
 * keyboard.
 *
 * Uses the shared timer store/engine, so leaving the page keeps the session
 * running in the floating timer.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Eye, X, EyeOff, Maximize2, Minimize2, Minus, Pause, Play, Plus, RotateCcw, SkipForward, SlidersHorizontal, Square, Users, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useTimerShortcuts } from '@/features/focus/TimerPanel';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { useGame } from '@/stores/game';
import { Button, Input, Modal, Select, Toggle } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { cn, formatDuration, uid } from '@/lib/utils';
import { useNow, usePrefersReducedMotion } from '@/lib/hooks';
import { mixer } from '@/lib/audio';
import { useDayPhase } from '@/world/daynight';
import { elapsed, isBreak, remaining, type TimerMode } from '@/game/timer';
import { durationFor, finishNow, skipBreak, startTimer } from '@/features/engine';
import { ECONOMY } from '@/game/config';
import { focusReward, isCountedSession } from '@/game/economy';
import { STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { CloudGate } from '@/features/social/CloudGate';
import { rooms, type StudyRoom } from '@/services/social';
import { SCENE_ACTIVITIES, sceneActivity } from '@/features/focus/scene/activities';
import { Seeds, Vine } from '@/features/focus/scene/Vine';
import { FinaleActions, RewardTally } from '@/features/focus/scene/Finale';
import { SubjectChip } from '@/features/focus/SubjectChip';
import { FocusWorld, SKY } from '@/features/focus/world/FocusWorld';
import type { WorldMode } from '@/features/focus/world/acts';
import { CompanionPortrait } from '@/assets/characters';
import { isPlus } from '@/game/plans';
import { openLimit, startUse, useAllowance, useHasPlus, withinLimit } from '@/stores/plus';
import { cleanText } from '@/lib/sanitize';
import { PlusBadge } from '@/features/plus/PlusMark';
import { TrialChip } from '@/features/plus/TrialChip';
import { WorldNav } from '@/components/layout/AppLayout';
import { createField } from '@/pages/public/landing/field';
import { createAlive } from '@/pages/public/landing/alive';
import '@/pages/public/landing/landing.css';
import '@/features/focus/world/world.css';

/** One-tap rhythm presets: they only fill in the same three duration settings. */
const PRESETS = [
  { id: 'gentle', name: 'Gentle', focusMin: 15, shortMin: 3, longMin: 10 },
  { id: 'classic', name: 'Classic', focusMin: 25, shortMin: 5, longMin: 15 },
  { id: 'deep', name: 'Deep', focusMin: 50, shortMin: 10, longMin: 20 },
] as const;

const MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'focus', label: 'Focus' },
  { id: 'short', label: 'Short break' },
  { id: 'long', label: 'Long break' },
];
const MORE_MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'custom', label: 'Custom' },
  { id: 'stopwatch', label: 'Stopwatch' },
];

function expectedReward(mode: TimerMode, minutes: number) {
  if (mode === 'short' || mode === 'long') return minutes >= 3 ? ECONOMY.breakTaken.points : 0;
  if (mode === 'stopwatch') return ECONOMY.focus.fullPoints;
  return focusReward(minutes).points;
}

type Sheet = null | 'activity' | 'sounds' | 'settings' | 'together';

export default function FocusPage() {
  const active = useTimer((s) => s.active);
  const cycle = useTimer((s) => s.cycle);
  const summary = useTimer((s) => s.summary);
  const subject = usePlan((s) => s.subjects.find((x) => x.id === active?.subjectId));
  const label = useTimer((s) => s.label);
  const pause = useTimer((s) => s.pause);
  const resume = useTimer((s) => s.resume);
  const reset = useTimer((s) => s.reset);
  const settings = useSettings();
  const setS = useSettings((s) => s.set);
  const companion = useGame((s) => s.companion);
  const reduced = usePrefersReducedMotion(settings.reducedMotion);
  const phase = useDayPhase('local');
  const night = phase === 'night';
  const [mode, setMode] = useState<TimerMode>('focus');
  const [params] = useSearchParams();
  // the town's Study Gazebo links here with ?together=1
  const [sheet, setSheet] = useState<Sheet>(() => (params.get('together') ? 'together' : null));
  const [full, setFull] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [still, setStill] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const wide = useWide();
  const now = useNow(active?.running ? 250 : 30_000);

  const shownMode = active?.mode ?? mode;
  const brk = isBreak(shownMode);
  const running = !!active?.running;
  const targetMin = active ? (active.targetMs ?? 0) / 60000 : (durationFor(mode) ?? 0);
  const el = active ? elapsed(active, now) : 0;
  const rem = active ? remaining(active, now) : targetMin * 60000;
  const progress = active ? Math.min(1, active.targetMs ? el / active.targetMs : (el % 3600000) / 3600000) : 0;
  const display = shownMode === 'stopwatch' ? formatDuration(el) : formatDuration(rem ?? 0);
  const finished = !active && !!summary && summary.kind === 'focus' && now - summary.endedAt < 90_000;
  // ended before the short-reward length: acknowledged quietly, never celebrated
  const early = finished && !isCountedSession(summary!);
  const hasPlus = useHasPlus();
  // A Plus activity plays with Plus, or for one session on a free try. A try belongs to the session it
  // was started with (`active.activity`), so it always plays to the end; `picked` is the one lined up next.
  const [picked, setPicked] = useState<string | null>(null);
  const trial = !hasPlus && !!picked && !active;
  const ownActivity = isPlus('activity', settings.focusActivity) && !hasPlus ? 'studying' : settings.focusActivity;
  const activity = sceneActivity(active?.activity ?? (!active && !picked && summary?.kind === 'focus' ? summary.activity : undefined) ?? (trial ? picked! : ownActivity));
  const reward = finished ? summary!.points : expectedReward(shownMode, targetMin);
  const worldMode: WorldMode = finished && !early ? 'done' : early ? 'idle' : brk && active ? (shownMode === 'long' ? 'long' : 'short') : running ? 'focus' : active ? 'paused' : 'idle';
  // during a break the piece rests where the last focus session left it
  const pieceP = early ? 0 : finished ? 1 : brk ? 0.55 : progress;
  const longEvery = Math.max(2, settings.longEvery || 4);
  const roundsDone = Math.min(cycle, longEvery);
  const name = companion.name || 'Your companion';

  // the landing's pointer field and pokes, scoped to this page
  useEffect(() => {
    if (reduced || !root.current) return;
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const field = createField(root.current);
    const alive = createAlive(root.current, { field, lenis: null, touch });
    return () => {
      alive.destroy();
      field.destroy();
    };
  }, [reduced]);

  useEffect(() => {
    document.title = active ? `${display} · ${brk ? 'Break' : 'Focus'} — StudyLand` : 'Focus — StudyLand';
    return () => {
      document.title = 'StudyLand';
    };
  }, [display, active, brk]);

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  // While a session runs, the interface fades after a few still seconds.
  useEffect(() => {
    if (!running || sheet) {
      setStill(false);
      return;
    }
    let t = window.setTimeout(() => setStill(true), 3500);
    const wake = () => {
      setStill(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setStill(true), 3500);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, [running, sheet]);

  // H hides the interface entirely; Esc brings it back.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'h' || e.key === 'H') setHidden((h) => !h);
      if (e.key === 'Escape' && !sheet) setHidden(false);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [sheet]);

  const [starting, setStarting] = useState(false);
  const begin = async () => {
    if (starting) return;
    try {
      mixer.apply({}, 0, true); // unlock audio on a user gesture for the completion chime
    } catch {
      /* ignore */
    }
    if (!trial || isBreak(mode)) return void startTimer(mode);
    setStarting(true);
    const id = uid('ses');
    const ok = await startUse('focus-activities', { ref: id, title: activity.label, preview: <CompanionPortrait kind={companion.kind} mood={PICK_MOOD[activity.id]} size={220} /> });
    setStarting(false);
    setPicked(null);
    // used up, or offline: nothing starts by surprise; Begin now starts the usual free activity
    if (ok && !useTimer.getState().active) startTimer(mode, { id, activity: activity.id });
  };
  useTimerShortcuts(true, mode === 'focus' ? () => void begin() : undefined);

  const [hello, setHello] = useState(0);
  const onPoke = useCallback(() => setHello((n) => n + 1), []);

  const caption = early
    ? `${name} will be ${activity.busy}`
    : finished
    ? activity.done
    : brk
      ? shownMode === 'long' || mode === 'long'
        ? `${name} is having a nap`
        : `${name} is having a cup of tea`
      : running
        ? `${name} is ${activity.busy}`
        : active
          ? 'Paused. We’ll wait right here'
          : `${name} will be ${activity.busy}`;

  const chromeOut = hidden || still;

  return (
    <div ref={root} className={cn('sl-landing fixed inset-0 z-30 overflow-hidden', reduced && 'fw-still')} style={{ background: SKY[phase] }}>
      <h1 className="sr-only">Focus</h1>
      {/* ── the place ── */}
      <FocusWorld activity={activity.id} mode={worldMode} p={pieceP} kind={companion.kind} phase={phase} onPoke={onPoke} />
      <div className="lw-grain" aria-hidden />

      <ModeVeil mode={brk ? 'break' : 'focus'} phase={phase} reduced={reduced} label={brk ? (shownMode === 'long' ? 'Long break' : 'Short break') : 'Focus'} />

      {/* ── the clock, lettered into the sky ── */}
      <section className="pointer-events-none absolute inset-x-0 top-[8.5svh] z-20 flex flex-col items-center px-4 text-center sm:top-[9svh] [@media(max-aspect-ratio:3/4)]:top-[21svh]" aria-label="Focus timer">
        {active && (
          <div className={cn('fw-chrome pointer-events-auto mb-3', chromeOut && 'is-out')}>
            <span className="sl-sticker h-9 gap-2 px-3.5 text-sm">
              <span className={cn('h-2 w-2 rounded-full', running ? 'bg-accent' : 'bg-ink/30')} aria-hidden />
              {brk ? (shownMode === 'long' ? 'Long break' : 'Short break') : shownMode === 'stopwatch' ? 'Stopwatch' : shownMode === 'custom' ? 'Custom' : 'Focus'}
              {!brk && subject && <span className="max-w-[12rem] truncate">· {subject.name}</span>}
              <span className="text-muted">· Round {Math.min(roundsDone + (brk ? 0 : 1), longEvery)} of {longEvery}</span>
            </span>
          </div>
        )}

        <div role="timer" aria-live="off" aria-label={finished ? 'Session complete' : `${display} ${shownMode === 'stopwatch' ? 'elapsed' : 'remaining'}`}>
          <AnimatePresence mode="wait" initial={false}>
            {early ? (
              <motion.h1 key="early" className="lw-title fw-clock text-[clamp(3rem,8vw,6.5rem)]" initial={reduced ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                Stopped early
              </motion.h1>
            ) : finished ? (
              <motion.h1 key="done" className="lw-title fw-clock text-[clamp(4rem,11vw,9rem)]" initial={reduced ? false : { scale: 0.6, opacity: 0, rotate: -4 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 13 }}>
                Well <span className="lw-title-gold">done!</span>
              </motion.h1>
            ) : (
              <motion.div key="clock" initial={reduced ? false : { opacity: 0, y: -24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                <Countdown text={display} paused={!!active && !running} className="text-[clamp(5.6rem,17vw,13rem)]" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {early ? (
          <p className={cn('fw-lede pointer-events-auto mt-4 max-w-md text-center', night && 'is-night')}>
            That’s fine. Sessions of {ECONOMY.focus.shortMinutes}+ minutes grow your land, and these minutes still count in Progress.
          </p>
        ) : finished ? (
          <div className="pointer-events-auto mt-4">
            <RewardTally done={activity.done} reduced={reduced} night={night} />
          </div>
        ) : (
          <>
            {/* progress: a vine that grows with the session, then a seed per round */}
            <div className="mt-4 flex items-center gap-3" aria-hidden>
              <Vine p={progress} bloom={false} reduced={reduced} night={night} className="w-[min(56vw,17rem)]" />
              {shownMode !== 'stopwatch' && <Seeds n={longEvery} done={roundsDone} night={night} />}
            </div>
            <p className={cn('fw-lede mt-3 max-w-[30rem] transition-opacity duration-700', night && 'is-night', running && 'opacity-0')}>{label && !brk ? <>“{label}”</> : caption}</p>
          </>
        )}
      </section>

      {/* ── top: the same floating HUD as Town: places on the left, tools on the right ── */}
      <header className={cn('fw-chrome pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-between gap-2', chromeOut && 'is-out')}>
        <div className="pointer-events-auto relative flex flex-col items-start gap-2">
          <WorldNav wallet={wide} />
          <button
            onClick={() => setSheet(sheet === 'activity' ? null : 'activity')}
            disabled={running && !brk}
            aria-expanded={sheet === 'activity'}
            aria-haspopup="dialog"
            className={cn(chip, 'pl-2.5 pr-2.5 disabled:cursor-default')}
            title={running && !brk ? 'Pause to change the activity' : `What should ${name} do?`}
          >
            <activity.icon size={18} strokeWidth={2} className="text-ink/75" />
            <span className="text-left leading-tight">
              <span className="block font-display text-[1.05rem] font-medium">{activity.label}</span>
              <span className="block text-[11px] font-medium text-muted">{running && !brk ? `${name} is busy` : 'Focus room'}</span>
            </span>
            {!(running && !brk) && <ChevronDown size={15} className={cn('text-muted transition-transform', sheet === 'activity' && 'rotate-180')} />}
          </button>
          <Popover open={sheet === 'activity'} onClose={() => setSheet(null)} label={`What should ${name} do?`} width={400} side="left">
            <ActivityPicker
              current={activity.id}
              kind={companion.kind}
              onPick={(id) => {
                if (isPlus('activity', id) && !hasPlus) setPicked(id);
                else {
                  setPicked(null);
                  setS({ focusActivity: id });
                }
                setSheet(null);
              }}
            />
          </Popover>
        </div>
        <div className="pointer-events-auto relative flex items-center gap-2 max-sm:absolute max-sm:right-0 max-sm:top-14">
          <Fab label="Ambient sounds" pressed={sheet === 'sounds'} onClick={() => setSheet(sheet === 'sounds' ? null : 'sounds')}>
            <Volume2 size={18} />
          </Fab>
          <Fab label="Session settings" pressed={sheet === 'settings'} onClick={() => setSheet(sheet === 'settings' ? null : 'settings')}>
            <SlidersHorizontal size={18} />
          </Fab>
          {!active && (
            <Fab label="Study together" onClick={() => setSheet('together')} className="max-sm:hidden">
              <Users size={18} />
            </Fab>
          )}
          <Fab label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.())} className="max-sm:hidden">
            {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </Fab>
          <Fab label="Hide the interface (H)" onClick={() => setHidden(true)}>
            <EyeOff size={18} />
          </Fab>
          <Popover open={sheet === 'sounds'} onClose={() => setSheet(null)} label="Ambient sounds" width={340}>
            <SoundMixer compact />
          </Popover>
          <Popover open={sheet === 'settings'} onClose={() => setSheet(null)} label="Session" width={350}>
            <SessionSettings locked={!!active} />
          </Popover>
        </div>
      </header>

      {/* ── bottom dock, like Town's: modes and one primary action ── */}
      <nav aria-label="Timer controls" className={cn('fw-chrome pointer-events-none absolute inset-x-3 bottom-0 z-30 flex flex-col items-center gap-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]', chromeOut && 'is-out')}>
        {finished ? (
          <FinaleActions reduced={reduced} early={early} />
        ) : active ? (
          <div className="sl-hud pointer-events-auto flex items-center gap-1 rounded-full p-1.5" role="toolbar" aria-label="Session">
            <DockBtn label="Reset (discard this session)" onClick={reset}>
              <RotateCcw size={18} />
            </DockBtn>
            <button
              className="grid h-14 w-14 place-items-center rounded-full bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
              onClick={running ? pause : resume}
              aria-label={running ? 'Pause' : 'Resume'}
              title={running ? 'Pause (Space)' : 'Resume (Space)'}
            >
              {running ? <Pause size={22} fill="currentColor" strokeWidth={0} /> : <Play size={22} fill="currentColor" strokeWidth={0} className="translate-x-[2px]" />}
            </button>
            {isBreak(active.mode) ? (
              <DockBtn label="Skip break" onClick={skipBreak}>
                <SkipForward size={18} />
              </DockBtn>
            ) : (
              <DockBtn label="End session and keep the time (F)" onClick={finishNow}>
                {active.mode === 'stopwatch' ? <Square size={16} /> : <Check size={20} />}
              </DockBtn>
            )}
          </div>
        ) : (
          <>
            {!isBreak(mode) && <SubjectChip />}
            {trial && !isBreak(mode) && (
              <span className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                <TrialChip feature="focus-activities" />
                <button type="button" onClick={() => setPicked(null)} className="rounded-full bg-card px-2.5 py-1 text-[12px] font-semibold text-muted underline underline-offset-2 hover:text-ink">
                  use a free activity
                </button>
              </span>
            )}
            <ModeTabs mode={mode} setMode={setMode} />
            <Button size="lg" className="pointer-events-auto" onClick={() => void begin()} loading={starting} aria-label={`Start ${isBreak(mode) ? 'break' : mode === 'stopwatch' ? 'stopwatch' : 'focus'}`}>
              <Play size={18} fill="currentColor" strokeWidth={0} />
              {isBreak(mode) ? 'Take a break' : 'Begin'}
              {reward > 0 && (
                <span className="-mr-2 ml-1 flex items-center gap-1 rounded-full bg-card py-0.5 pl-1 pr-2.5 text-sm font-semibold text-ink tabular-nums">
                  <PointCoin size={16} />+{reward}
                </span>
              )}
            </Button>
          </>
        )}
      </nav>

      {/* bring the interface back after hiding it */}
      {hidden && (
        <button onClick={() => setHidden(false)} className="sl-glass-bar absolute right-3 top-3 z-30 grid h-11 w-11 place-items-center rounded-[0.85rem] text-ink/75 hover:text-ink" aria-label="Show interface (H)" title="Show interface (H)">
          <Eye size={18} strokeWidth={2.4} />
        </button>
      )}
      {/* keyboard way to say hello to the companion */}
      <button className="sr-only focus:not-sr-only focus:absolute focus:bottom-28 focus:left-1/2 focus:z-40 focus:-translate-x-1/2 focus:rounded-full focus:border-[2.5px] focus:border-[#1d2a24] focus:bg-[#fff8ec] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold" onClick={onPoke}>
        Say hello to {name}
      </button>
      <p className="sr-only" aria-live="polite">
        {early ? 'Session stopped early.' : finished ? `Session complete. ${activity.done}.` : brk && active ? 'Break time.' : running ? 'Focus session running.' : hello ? `${name} waves back.` : ''}
      </p>

      <Modal open={sheet === 'together'} onClose={() => setSheet(null)} title="Study together" wide>
        <LocationPicker />
        <div className="mt-6">
          <CloudGate feature="Study rooms">
            <RoomsList />
          </CloudGate>
        </div>
        <Link to="/app/stats" className="mt-5 block text-right text-sm font-semibold text-accent-ink hover:underline">
          Your recent sessions →
        </Link>
      </Modal>
    </div>
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

/** Phones drop the wallet from the nav so the bar fits. */
function useWide() {
  const q = '(min-width: 640px)';
  const [m, setM] = useState(() => typeof window === 'undefined' || window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

/** The countdown in the landing's title type; each changed digit springs. */
function Countdown({ text, paused, className }: { text: string; paused: boolean; className?: string }) {
  return (
    <div className={cn('lw-title fw-clock', paused && 'is-paused', className)} aria-hidden>
      {text.split('').map((c, i) =>
        c === ':' ? (
          <span key={`c${i}`} className="fw-colon">
            :
          </span>
        ) : (
          // keyed by position + value, so only the digits that change re-mount and spring
          <span key={`${i}-${c}`} className="fw-d">
            {c}
          </span>
        ),
      )}
    </div>
  );
}

const chip = 'sl-glass-bar flex h-11 items-center gap-2 rounded-[0.85rem] py-1.5 transition-colors hover:bg-card';

/** Town's segmented control: honey for the selected mode, ink ring around it. */
function ModeTabs({ mode, setMode }: { mode: TimerMode; setMode: (m: TimerMode) => void }) {
  const [more, setMore] = useState(false);
  const all = [...MODES, ...MORE_MODES];
  return (
    <div role="tablist" aria-label="Timer mode" className="sl-noscrollbar sl-hud pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1">
      {(more ? all : MODES).map((m) => {
        const on = mode === m.id;
        return (
          <button
            key={m.id}
            role="tab"
            aria-selected={on}
            onClick={() => setMode(m.id)}
            className={cn('h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition-colors', on ? 'bg-[var(--sl-honey)] text-[#1d2a24] shadow-[inset_0_0_0_1.5px_var(--sl-outline)]' : 'text-ink/65 hover:bg-ink/[0.06] hover:text-ink')}
          >
            {m.label}
          </button>
        );
      })}
      <button onClick={() => setMore((m) => !m)} aria-label={more ? 'Fewer timer modes' : 'More timer modes'} title={more ? 'Fewer modes' : 'More modes'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink">
        {more ? <Minus size={16} /> : <Plus size={16} />}
      </button>
    </div>
  );
}

function Fab({ label, onClick, children, pressed, className }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn('sl-glass-bar grid h-11 w-11 place-items-center rounded-[0.85rem] text-ink/75 transition-colors hover:bg-card hover:text-ink', pressed && '!bg-[var(--sl-honey)] !text-[#1d2a24]', className)}
    >
      {children}
    </button>
  );
}

function DockBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-full text-ink/75 transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-ink/[0.06] hover:text-ink active:scale-90">
      {children}
    </button>
  );
}

/** Town's popover: a paper card with an ink contour, a title and a close button. */
function Popover({ open, onClose, label, width, side = 'right', children }: { open: boolean; onClose: () => void; label: string; width: number; side?: 'left' | 'right'; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    window.setTimeout(() => ref.current?.querySelector<HTMLElement>('[role="radio"],input,select,button')?.focus(), 30);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest('[aria-haspopup],[aria-pressed]')) onClose();
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', down);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      className={cn('anim-rise sl-surface absolute top-[calc(100%+10px)] z-40 max-h-[min(70vh,40rem)] overflow-y-auto p-4 text-left', side === 'left' ? 'left-0' : 'right-0')}
      style={{ width: `min(${width}px, calc(100vw - 1.5rem))` }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg">{label}</h2>
        <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-ink/[0.06]" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}

/** What should your companion do: little portraits of it, mid-activity. */
const PICK_MOOD = { studying: 'focus', reading: 'read', gardening: 'garden', cooking: 'cook', baking: 'cook', painting: 'paint', building: 'build', knitting: 'focus', fishing: 'idle' } as const;
function ActivityPicker({ current, kind, onPick }: { current: string; kind: Parameters<typeof CompanionPortrait>[0]['kind']; onPick: (id: string) => void }) {
  const hasPlus = useHasPlus();
  const { left } = useAllowance('focus-activities');
  return (
    <>
    {!hasPlus && (
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
        <TrialChip feature="focus-activities" />
        <span>{left > 0 ? 'A try is one whole session. Stop in the first 5 minutes and it doesn’t count.' : 'Studying, reading and baking are always free.'}</span>
      </div>
    )}
    <div role="radiogroup" aria-label="Activities" className="grid grid-cols-3 gap-2.5">
      {SCENE_ACTIVITIES.map((a, i) => {
        const on = current === a.id;
        const plus = isPlus('activity', a.id);
        const locked = plus && !hasPlus && left === 0;
        return (
          <motion.button
            key={a.id}
            role="radio"
            aria-checked={on}
            aria-label={locked ? `${a.label}, StudyLand Plus, locked` : a.label}
            onClick={() => {
              if (locked) return openLimit('focus-activities', { title: a.label, preview: <CompanionPortrait kind={kind} mood={PICK_MOOD[a.id]} size={200} /> });
              onPick(a.id);
            }}
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: i * 0.03, type: 'spring', stiffness: 420, damping: 22 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            className={cn('relative flex flex-col items-center gap-0.5 rounded-2xl pb-2 pt-1 outline-offset-2 transition-colors', on ? 'bg-[var(--sl-honey)] shadow-[inset_0_0_0_1.5px_var(--sl-outline)]' : 'bg-ink/[0.035] hover:bg-ink/[0.07]')}
          >
            {plus && <PlusBadge className="absolute right-1 top-1" size={18} locked={locked} />}
            <CompanionPortrait kind={kind} mood={PICK_MOOD[a.id]} size={58} />
            <span className="flex items-center gap-1 text-[13px] font-semibold text-ink">
              <a.icon size={14} strokeWidth={2.6} />
              {a.label}
            </span>
          </motion.button>
        );
      })}
    </div>
    </>
  );
}

function Stepper({ label, value, onChange, min = 1, max = 180 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-[14.5px] font-semibold">{label}</span>
      <div className="flex items-center gap-1.5">
        <button className="grid h-8 w-8 place-items-center rounded-full bg-ink/[0.06] text-ink transition-colors hover:bg-ink/[0.1] active:scale-90" aria-label={`Less ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - (value > 20 ? 5 : 1)))}>
          <Minus size={14} strokeWidth={2.8} />
        </button>
        <span className="w-12 text-center font-display text-[18px] font-semibold tabular-nums" aria-live="polite">
          {value}
          <span className="ml-0.5 text-[11px] font-medium opacity-60">m</span>
        </span>
        <button className="grid h-8 w-8 place-items-center rounded-full bg-ink/[0.06] text-ink transition-colors hover:bg-ink/[0.1] active:scale-90" aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + (value >= 20 ? 5 : 1)))}>
          <Plus size={14} strokeWidth={2.8} />
        </button>
      </div>
    </div>
  );
}

/** Your own timers. Free keeps two; ones saved on Plus stay usable afterwards. */
function SavedTimers({ locked }: { locked: boolean }) {
  const settings = useSettings();
  const setS = useSettings((s) => s.set);
  const [name, setName] = useState('');
  const mine = settings.timerPresets ?? [];
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold">Your timers</h3>
        <TrialCount used={mine.length} />
      </div>
      {mine.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {mine.map((p) => {
            const on = settings.focusMin === p.focusMin && settings.shortMin === p.shortMin && settings.longMin === p.longMin;
            return (
              <li key={p.id} className="flex items-center gap-1">
                <button type="button" aria-pressed={on} disabled={locked} onClick={() => setS({ focusMin: p.focusMin, shortMin: p.shortMin, longMin: p.longMin })} className={cn('flex min-h-10 flex-1 items-center justify-between rounded-2xl px-3 text-left transition-colors disabled:opacity-50', on ? 'bg-[var(--sl-honey)] text-[#1d2a24] shadow-[inset_0_0_0_1.5px_var(--sl-outline)]' : 'bg-ink/[0.035] hover:bg-ink/[0.07]')}>
                  <span className="truncate font-bold">{p.name}</span>
                  <span className="text-[12px] tabular-nums">
                    {p.focusMin}·{p.shortMin}·{p.longMin}
                  </span>
                </button>
                <button type="button" aria-label={`Delete ${p.name}`} onClick={() => setS({ timerPresets: mine.filter((x) => x.id !== p.id) })} className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink/10">
                  <X size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!withinLimit('timer-presets', mine.length + 1)) return;
          const n = cleanText(name, 24) || `${settings.focusMin} minutes`;
          setS({ timerPresets: [...mine, { id: uid('timer'), name: n, focusMin: settings.focusMin, shortMin: settings.shortMin, longMin: settings.longMin }] });
          setName('');
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Name these lengths" aria-label="Timer name" className="py-1.5" />
        <Button type="submit" size="sm" variant="secondary">
          Save
        </Button>
      </form>
    </div>
  );
}
function TrialCount({ used }: { used: number }) {
  const a = useAllowance('timer-presets');
  return a.unlimited ? null : (
    <span className="text-[12px]">
      {used} of {a.limit} saved
    </span>
  );
}

function SessionSettings({ locked }: { locked: boolean }) {
  const settings = useSettings();
  const setS = useSettings((s) => s.set);
  const customMin = useTimer((s) => s.customMin);
  const setMeta = useTimer((s) => s.setMeta);
  return (
    <div className="flex flex-col gap-4 text-[14px]">
      <div>
        <div role="group" aria-label="Rhythm presets" className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => {
            const on = settings.focusMin === p.focusMin && settings.shortMin === p.shortMin && settings.longMin === p.longMin;
            return (
              <button key={p.id} aria-pressed={on} disabled={locked} onClick={() => setS({ focusMin: p.focusMin, shortMin: p.shortMin, longMin: p.longMin })} className={cn('rounded-2xl px-2 py-1.5 text-center transition-colors disabled:opacity-50', on ? 'bg-[var(--sl-honey)] text-[#1d2a24] shadow-[inset_0_0_0_1.5px_var(--sl-outline)]' : 'bg-ink/[0.035] hover:bg-ink/[0.07]')}>
                <span className="block text-[13px] font-extrabold">{p.name}</span>
                <span className="block text-[11px] tabular-nums opacity-60">
                  {p.focusMin}·{p.shortMin}·{p.longMin}
                </span>
              </button>
            );
          })}
        </div>
        <div className={cn('mt-2 divide-y divide-[#1d2a24]/10', locked && 'pointer-events-none opacity-50')}>
          <Stepper label="Focus" value={settings.focusMin} onChange={(v) => setS({ focusMin: v })} />
          <Stepper label="Short break" value={settings.shortMin} onChange={(v) => setS({ shortMin: v })} />
          <Stepper label="Long break" value={settings.longMin} onChange={(v) => setS({ longMin: v })} />
          <Stepper label="Custom timer" value={customMin} onChange={(v) => setMeta({ customMin: v })} />
          <div className="flex items-center justify-between py-1.5">
            <span className="font-medium">Long break every</span>
            <Select aria-label="Long break every" value={settings.longEvery} onChange={(e) => setS({ longEvery: Number(e.target.value) })} className="h-8 w-[7.5rem] py-0 text-[13px]">
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} rounds
                </option>
              ))}
            </Select>
          </div>
        </div>
        {locked && <p className="mt-1 text-[12px] opacity-60">Durations apply from the next session.</p>}
        <SavedTimers locked={locked} />
      </div>

      <div>
        <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] opacity-60">This session</h3>
        <SessionDetails />
      </div>

      <div className="divide-y divide-[#1d2a24]/10">
        <Toggle checked={settings.autoStartBreaks} onChange={(v) => setS({ autoStartBreaks: v })} label="Start breaks automatically" />
        <Toggle checked={settings.autoStartFocus} onChange={(v) => setS({ autoStartFocus: v })} label="Start the next focus automatically" />
        <Toggle checked={settings.completionSound} onChange={(v) => setS({ completionSound: v })} label="Completion chime" />
        <Toggle
          checked={settings.browserNotifs}
          onChange={async (v) => {
            if (!v) return setS({ browserNotifs: false });
            if (typeof Notification === 'undefined') return;
            const p = await Notification.requestPermission();
            setS({ browserNotifs: p === 'granted' });
          }}
          label="Browser notifications"
        />
      </div>
      <p className="text-[12px] leading-relaxed opacity-60">Space start / pause · F end · R reset · H hide interface</p>
    </div>
  );
}

function SessionDetails() {
  const meta = useTimer(useShallow((s) => ({ label: s.label, subjectId: s.subjectId, taskId: s.taskId })));
  const setMeta = useTimer((s) => s.setMeta);
  const subjects = usePlan((s) => s.subjects);
  const tasks = usePlan(useShallow((s) => s.tasks.filter((t) => !t.completedAt && !t.archived)));
  return (
    <div className="flex flex-col gap-2">
      <Input placeholder="What are you working on?" aria-label="Session intention" value={meta.label} maxLength={60} onChange={(e) => setMeta({ label: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <Select aria-label="Subject" value={meta.subjectId ?? ''} onChange={(e) => setMeta({ subjectId: e.target.value || null })}>
          <option value="">No subject</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Task" value={meta.taskId ?? ''} onChange={(e) => setMeta({ taskId: e.target.value || null })}>
          <option value="">No task</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

/**
 * Focus ↔ break: the sky washes over the scene with the new mode lettered in
 * the landing's title type, then an iris opens onto the changed scene.
 */
function ModeVeil({ mode, phase, reduced, label }: { mode: 'focus' | 'break'; phase: keyof typeof SKY; reduced: boolean; label: string }) {
  const prev = useRef(mode);
  const [show, setShow] = useState<null | { key: number; label: string }>(null);
  useEffect(() => {
    if (prev.current === mode) return;
    prev.current = mode;
    if (reduced) return;
    setShow({ key: Date.now(), label });
    const t = window.setTimeout(() => setShow(null), 1900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key={show.key}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[25] grid place-items-center"
          initial={{ opacity: 0, ['--r' as string]: '0%' }}
          animate={{ opacity: 1, ['--r' as string]: ['0%', '0%', '160%'] }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 0.3 }, ['--r' as string]: { duration: 1.6, times: [0, 0.45, 1], ease: [0.65, 0, 0.35, 1] as [number, number, number, number] } }}
        >
          {/* a crisp iris (a 12% feather made a blurry blob of the scene) with the landing's ink rim */}
          <div className="absolute inset-0" style={{ background: SKY[phase], WebkitMaskImage: 'radial-gradient(circle at 50% 70%, transparent var(--r), #000 calc(var(--r) + 0.4%))', maskImage: 'radial-gradient(circle at 50% 70%, transparent var(--r), #000 calc(var(--r) + 0.4%))' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 70%, transparent var(--r), #1d2a24 calc(var(--r) + 0.1%), #1d2a24 calc(var(--r) + 0.55%), transparent calc(var(--r) + 0.65%))' }} />
          <motion.span className="lw-title fw-clock relative text-[clamp(3.4rem,9vw,7rem)]" initial={{ scale: 0.5, rotate: -6 }} animate={{ scale: [0.5, 1.08, 1, 1], rotate: -2, opacity: [1, 1, 1, 0] }} transition={{ duration: 1.5, times: [0, 0.25, 0.7, 1] }}>
            {show.label}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function LocationPicker() {
  const location = useTimer((s) => s.location);
  const setMeta = useTimer((s) => s.setMeta);
  return (
    <div>
      <h3 className="mb-2 text-[15px] font-semibold">Where are you studying today?</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STUDY_ENVIRONMENTS.map((e) => {
          const on = location === e.id;
          return (
            <button key={e.id} onClick={() => setMeta({ location: e.id })} aria-pressed={on} className={cn('rounded-control p-3 text-left ring-1 transition-colors', on ? 'bg-accent-soft ring-accent/40' : 'bg-card ring-line hover:bg-accent-wash')}>
              <span className="block font-display font-semibold">{e.name}</span>
              <span className="text-xs text-muted">{e.blurb}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const roomRow = 'flex w-full items-center justify-between gap-3 rounded-tile bg-card px-4 py-3 text-left ring-1 ring-line transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-wash';

function RoomsList() {
  const [mine, setMine] = useState<StudyRoom[] | null>(null);
  const [spaces, setSpaces] = useState<StudyRoom[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const [name, setName] = useState('');
  const [envId, setEnvId] = useState('cafe');
  const nav = useNavigate();
  useEffect(() => {
    rooms.mine().then(setMine).catch((e) => setErr(e.message));
    rooms.publicSpaces().then(setSpaces).catch(() => undefined);
  }, []);
  return (
    <div className="flex flex-col gap-5">
      {err && <p className="rounded-control bg-danger/10 px-4 py-2 text-sm font-semibold text-danger">{err}</p>}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">Your private rooms</h3>
          <Button size="sm" onClick={() => setCreate(true)}>
            <Plus size={16} /> New room
          </Button>
        </div>
        {mine === null ? (
          <p className="text-sm text-muted">Fluffing the cushions…</p>
        ) : mine.length === 0 ? (
          <p className="rounded-control bg-bg2 px-4 py-3 text-sm text-muted">No rooms yet. Make one and invite friends with a private link.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {mine.map((r) => (
              <li key={r.id}>
                <Link to={`/app/study/${r.id}`} className={roomRow}>
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-sm text-muted">{STUDY_ENVIRONMENTS.find((e) => e.id === r.environment)?.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {spaces.length > 0 && (
        <div>
          <h3 className="mb-1 text-[15px] font-semibold">Public study spaces</h3>
          <p className="mb-2 text-sm text-muted">Quiet, moderated spaces. Only avatars, focus status and friendly reactions — no chat.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {spaces.map((r) => (
              <li key={r.id}>
                <button
                  className={roomRow}
                  onClick={async () => {
                    try {
                      await rooms.joinPublic(r.id);
                      nav(`/app/study/${r.id}`);
                    } catch (e) {
                      setErr((e as Error).message);
                    }
                  }}
                >
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-sm text-muted">{STUDY_ENVIRONMENTS.find((e) => e.id === r.environment)?.blurb}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Modal open={create} onClose={() => setCreate(false)} title="Create a private study room">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const id = await rooms.create({ name: name.trim() || 'Study room', environment: envId, focus: 25, break: 5 });
              nav(`/app/study/${id}`);
            } catch (er) {
              setErr((er as Error).message);
              setCreate(false);
            }
          }}
        >
          <label className="text-sm font-semibold">
            Room name
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Library buddies" className="mt-1" />
          </label>
          <label className="text-sm font-semibold">
            Environment
            <Select value={envId} onChange={(e) => setEnvId(e.target.value)} className="mt-1">
              {STUDY_ENVIRONMENTS.filter((e) => e.id !== 'home').map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
          </label>
          <p className="text-sm text-muted">Rooms are private: only people with your invite link (and friends you invite) can join. No webcams or microphones.</p>
          <Button type="submit">Create room</Button>
        </form>
      </Modal>
    </div>
  );
}
