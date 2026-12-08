/**
 * Focus — a full-screen, illustrated place to concentrate.
 *
 * Composition (back to front): painted parallax backdrop for the chosen
 * activity → your 3D companion doing that activity → foreground framing →
 * the countdown, set large in the sky → a minimal control dock.
 *
 * The scene *is* the progress indicator: seeds become flowers, batter becomes
 * cake, a blank canvas becomes a landscape as the session runs. A thin line
 * under the clock is the only explicit progress bar. While a session runs the
 * interface steps back (fades after a few still seconds) and ambient motion
 * gets quieter; everything stays reachable from the keyboard.
 *
 * Uses the shared timer store/engine, so leaving the page keeps the session
 * running in the floating timer.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Maximize2, Minimize2, Minus, Pause, Play, Plus, RotateCcw, SkipForward, SlidersHorizontal, Square, Users, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useTimerShortcuts } from '@/features/focus/TimerPanel';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { useGame } from '@/stores/game';
import { Button, Input, Modal, Select, Toggle } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { cn, formatDuration } from '@/lib/utils';
import { useNow, usePrefersReducedMotion } from '@/lib/hooks';
import { mixer } from '@/lib/audio';
import { useDayPhase } from '@/world/daynight';
import { elapsed, isBreak, remaining, type TimerMode } from '@/game/timer';
import { durationFor, finishNow, skipBreak, startTimer } from '@/features/engine';
import { ECONOMY } from '@/game/config';
import { STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { CloudGate } from '@/features/social/CloudGate';
import { rooms, type StudyRoom } from '@/services/social';
import { SCENE_ACTIVITIES, sceneActivity } from '@/features/focus/scene/activities';
import { SceneBack, SceneFront, SceneThumb } from '@/features/focus/scene/Backdrop';
import { Clock, TitleCard } from '@/features/focus/scene/Clock';
import { Diorama, type SceneMode } from '@/features/focus/scene/Diorama';
import { PALETTES } from '@/features/focus/scene/palette';
import { depth, isLowPower, usePointerSpring } from '@/features/focus/scene/pointer';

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
  return minutes >= ECONOMY.focus.fullMinutes ? ECONOMY.focus.fullPoints : minutes >= ECONOMY.focus.shortMinutes ? ECONOMY.focus.shortPoints : 0;
}

type Sheet = null | 'activity' | 'sounds' | 'settings' | 'together';

export default function FocusPage() {
  useTimerShortcuts();
  const active = useTimer((s) => s.active);
  const cycle = useTimer((s) => s.cycle);
  const summary = useTimer((s) => s.summary);
  const label = useTimer((s) => s.label);
  const pause = useTimer((s) => s.pause);
  const resume = useTimer((s) => s.resume);
  const reset = useTimer((s) => s.reset);
  const settings = useSettings();
  const setS = useSettings((s) => s.set);
  const companion = useGame((s) => s.companion);
  const reduced = usePrefersReducedMotion(settings.reducedMotion);
  const phase = useDayPhase('local');
  const pal = PALETTES[phase];
  const low = useMemo(isLowPower, []);
  const [mode, setMode] = useState<TimerMode>('focus');
  const [params] = useSearchParams();
  // the town's Study Gazebo links here with ?together=1
  const [sheet, setSheet] = useState<Sheet>(() => (params.get('together') ? 'together' : null));
  const [full, setFull] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [still, setStill] = useState(false);
  const [poke, setPoke] = useState(0);
  const [hearts, setHearts] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const root = useRef<HTMLDivElement>(null);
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
  const activity = sceneActivity(settings.focusActivity);
  const reward = finished ? summary!.points : expectedReward(shownMode, targetMin);
  const sceneMode: SceneMode = finished ? 'done' : brk && active ? (shownMode === 'long' ? 'long' : 'short') : brk ? (mode === 'long' ? 'long' : 'short') : running ? 'focus' : active ? 'paused' : 'idle';
  const longEvery = Math.max(2, settings.longEvery || 4);
  const roundsDone = Math.min(cycle, longEvery);
  const name = companion.name || 'Your companion';

  // Ambient parallax quietens while you focus.
  const gaze = usePointerSpring(root, { amount: running && !brk ? 0.45 : 1, reduced });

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

  const begin = () => {
    try {
      mixer.apply({}, 0, true); // unlock audio on a user gesture for the completion chime
    } catch {
      /* ignore */
    }
    startTimer(mode);
  };

  const onPoke = useCallback((x?: number, y?: number) => {
    setPoke((n) => n + 1);
    const id = Date.now() + Math.random();
    const px = x ?? window.innerWidth / 2;
    const py = y ?? window.innerHeight * 0.62;
    setHearts((h) => [...h.slice(-2), { id, x: px, y: py }]);
    window.setTimeout(() => setHearts((h) => h.filter((k) => k.id !== id)), 1400);
  }, []);

  const caption = finished
    ? activity.done
    : brk
      ? shownMode === 'long' || mode === 'long'
        ? `${name} is having a nap`
        : `${name} is having a cup of tea`
      : running
        ? `${name} is ${activity.busy}`
        : active
          ? 'Paused — we’ll wait right here'
          : `${name} will be ${activity.busy}`;

  const chromeOut = hidden || still;
  const barStyle = { '--fx-bar': pal.night ? '#272c3d' : '#fbf8f1', '--fx-bar-ink': pal.night ? '#efe8d8' : '#2b3a32', '--fx-line': pal.night ? 'rgba(255,255,255,.09)' : 'rgba(43,58,50,.09)' } as React.CSSProperties;

  return (
    <div
      ref={root}
      className={cn('fixed inset-0 z-30 overflow-hidden', pal.night && 'sl-night', reduced && 'fx-still', active && !running && 'sl-paused-scene')}
      style={{ color: pal.ink, background: pal.sky[2], ...barStyle }}
    >
      {/* ── the place ── */}
      <AnimatePresence initial={false}>
        <motion.div key={`${activity.place}-${phase}`} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <SceneBack place={activity.place} phase={phase} />
        </motion.div>
      </AnimatePresence>

      {/* ── your companion, in 3D ── */}
      <div className="absolute inset-x-0 bottom-0 h-[68%]" style={depth(30)}>
        <div className="absolute -inset-x-[70px] inset-y-0" role="img" aria-label={caption}>
          <Diorama kind={companion.kind} activity={activity.id} mode={sceneMode} p={finished ? 1 : progress} pal={pal} gaze={gaze} reduced={reduced} low={low} pokeSignal={poke} onPoke={onPoke} />
        </div>
      </div>

      <AnimatePresence initial={false}>
        <motion.div key={`f-${activity.place}-${phase}`} className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.9 }}>
          <SceneFront place={activity.place} phase={phase} />
        </motion.div>
      </AnimatePresence>

      {sceneMode === 'long' && !reduced && <Snooze color={pal.inkSoft} />}
      {finished && !reduced && <PetalFall colors={pal.bloom} />}

      {/* hearts when you pet your companion */}
      <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
        <AnimatePresence>
          {hearts.map((h) => (
            <motion.svg key={h.id} viewBox="0 0 24 22" width={26} height={24} className="absolute" style={{ left: h.x - 13, top: h.y - 30 }} initial={{ y: 0, scale: 0.4, opacity: 0 }} animate={{ y: -70, scale: 1, opacity: [0, 1, 1, 0], rotate: (h.id % 1) * 30 - 15 }} transition={{ duration: 1.3, ease: 'easeOut' }}>
              <path d="M12 21 C5 16 1 12 1 7 C1 3.5 3.7 1 7 1 C9.2 1 11 2.3 12 4 C13 2.3 14.8 1 17 1 C20.3 1 23 3.5 23 7 C23 12 19 16 12 21Z" fill={pal.bloom[0]} />
            </motion.svg>
          ))}
        </AnimatePresence>
      </div>

      <ModeVeil mode={brk ? 'break' : 'focus'} pal={pal} reduced={reduced} label={brk ? (shownMode === 'long' ? 'Long break' : 'Short break') : 'Focus'} />

      {/* ── the clock: the focal point ── */}
      <section className="pointer-events-none absolute inset-x-0 top-[9vh] z-20 flex flex-col items-center px-4 text-center sm:top-[10vh]" aria-label="Focus timer">
        {/* modes: quiet words, not a segmented pill */}
        <div className={cn('pointer-events-auto mb-3 transition-opacity duration-500', chromeOut && 'opacity-0 focus-within:opacity-100')}>
          {active ? (
            <span className="text-[12px] font-semibold uppercase tracking-[0.22em]" style={{ color: pal.inkSoft }}>
              {brk ? (shownMode === 'long' ? 'Long break' : 'Short break') : shownMode === 'stopwatch' ? 'Stopwatch' : shownMode === 'custom' ? 'Custom' : 'Focus'} · Round {Math.min(roundsDone + (brk ? 0 : 1), longEvery)} of {longEvery}
            </span>
          ) : (
            <ModeTabs mode={mode} setMode={setMode} ink={pal.ink} soft={pal.inkSoft} />
          )}
        </div>

        <div role="timer" aria-live="off" aria-label={`${display} ${shownMode === 'stopwatch' ? 'elapsed' : 'remaining'}`} className="relative">
          <AnimatePresence mode="wait" initial={false}>
            {finished ? (
              <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="sl-clock text-[clamp(4.2rem,11vw,9.5rem)]">
                <TitleCard text="Well done" reduced={reduced} />
              </motion.div>
            ) : (
              <motion.div key="clock" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: reduced ? 0 : 0.5 }}>
                <Clock text={display} reduced={reduced} className={cn('text-[clamp(6.2rem,15vw,12.5rem)] transition-opacity duration-700', active && !running && 'opacity-60')} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* progress: a single hairline that fills, plus a dot per round */}
        <div className={cn('mt-4 flex items-center gap-3 transition-opacity duration-500', finished && 'opacity-0')} aria-hidden>
          <div className="relative h-[3px] w-[min(46vw,15rem)] overflow-hidden rounded-full" style={{ background: pal.night ? 'rgba(243,236,220,.16)' : 'rgba(43,58,50,.12)' }}>
            <div className="absolute inset-y-0 left-0 origin-left rounded-full" style={{ width: '100%', transform: `scaleX(${progress})`, background: brk ? (pal.night ? '#a9b8d6' : '#6f99a8') : pal.ink, transition: reduced ? undefined : 'transform .6s linear' }} />
          </div>
          {shownMode !== 'stopwatch' && (
            <div className="flex items-center gap-1.5">
              {Array.from({ length: longEvery }, (_, i) => (
                <span key={i} className="h-[6px] w-[6px] rounded-full transition-colors duration-500" style={{ background: i < roundsDone ? pal.ink : 'transparent', boxShadow: `inset 0 0 0 1.25px ${pal.inkSoft}` }} />
              ))}
            </div>
          )}
        </div>

        <p className={cn('mt-3 max-w-[34rem] text-[15px] font-medium transition-opacity duration-700', running && !finished && 'opacity-0')} style={{ color: pal.inkSoft }}>
          {finished ? (
            <span className="inline-flex items-center gap-1.5">
              <PointCoin size={16} /> +{reward} Study Points · {activity.done}
            </span>
          ) : label && !brk ? (
            <>“{label}”</>
          ) : (
            caption
          )}
        </p>
      </section>

      {/* ── top: way out, and the few things you might reach for ── */}
      <header className={cn('absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 transition-[opacity,transform] duration-500 sm:p-5', chromeOut && '-translate-y-2 opacity-0 focus-within:translate-y-0 focus-within:opacity-100 [&:hover]:opacity-100')}>
        <Link to="/app" className="fx-quiet flex h-10 items-center gap-1.5 rounded-[12px] px-3 text-[14px] font-semibold">
          <ArrowLeft size={17} strokeWidth={2} /> My Land
        </Link>
        <div className="relative flex items-center gap-1.5">
          <button
            onClick={() => setSheet(sheet === 'activity' ? null : 'activity')}
            disabled={running && !brk}
            aria-expanded={sheet === 'activity'}
            aria-haspopup="dialog"
            className="fx-bar flex h-10 items-center gap-2 rounded-[12px] pl-2.5 pr-2 text-[14px] font-semibold disabled:opacity-60"
            title={running && !brk ? 'Pause to change the activity' : 'What should your companion do?'}
          >
            <activity.icon size={17} strokeWidth={1.9} />
            <span className="hidden sm:inline">{activity.label}</span>
            <ChevronDown size={15} className={cn('opacity-60 transition-transform', sheet === 'activity' && 'rotate-180')} />
          </button>
          <div className="fx-bar flex h-10 items-center rounded-[12px] px-0.5">
            <BarIcon label="Ambient sounds" pressed={sheet === 'sounds'} onClick={() => setSheet(sheet === 'sounds' ? null : 'sounds')}>
              <Volume2 size={17} />
            </BarIcon>
            <BarIcon label="Session settings" pressed={sheet === 'settings'} onClick={() => setSheet(sheet === 'settings' ? null : 'settings')}>
              <SlidersHorizontal size={17} />
            </BarIcon>
            {!active && (
              <BarIcon label="Study together" onClick={() => setSheet('together')}>
                <Users size={17} />
              </BarIcon>
            )}
            <span className="mx-0.5 h-5 w-px" style={{ background: 'var(--fx-line)' }} />
            <BarIcon label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.())}>
              {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </BarIcon>
            <BarIcon label="Hide interface (H)" onClick={() => setHidden(true)}>
              <EyeOff size={17} />
            </BarIcon>
          </div>

          <Popover open={sheet === 'activity'} onClose={() => setSheet(null)} label="What should your companion do?" width={392}>
            <ActivityPicker
              current={activity.id}
              phase={phase}
              onPick={(id) => {
                setS({ focusActivity: id });
                setSheet(null);
              }}
            />
          </Popover>
          <Popover open={sheet === 'sounds'} onClose={() => setSheet(null)} label="Ambient sounds" width={340}>
            <SoundMixer compact />
          </Popover>
          <Popover open={sheet === 'settings'} onClose={() => setSheet(null)} label="Session" width={340}>
            <SessionSettings locked={!!active} />
          </Popover>
        </div>
      </header>

      {/* ── controls: one primary action, two quiet ones ── */}
      <nav aria-label="Timer controls" className={cn('absolute inset-x-0 bottom-0 z-30 flex justify-center pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-500', chromeOut && 'translate-y-2 opacity-0 focus-within:translate-y-0 focus-within:opacity-100 [&:hover]:opacity-100')}>
        <div className="flex items-center gap-3">
          {active ? (
            <>
              <DockButton label="Reset (discard this session)" onClick={reset}>
                <RotateCcw size={18} />
              </DockButton>
              <PrimaryButton label={running ? 'Pause' : 'Resume'} onClick={running ? pause : resume} night={pal.night}>
                {running ? <Pause size={26} fill="currentColor" strokeWidth={0} /> : <Play size={26} fill="currentColor" strokeWidth={0} className="translate-x-[2px]" />}
              </PrimaryButton>
              {isBreak(active.mode) ? (
                <DockButton label="Skip break" onClick={skipBreak}>
                  <SkipForward size={18} />
                </DockButton>
              ) : (
                <DockButton label="End session and keep the time" onClick={finishNow}>
                  {active.mode === 'stopwatch' ? <Square size={16} /> : <Check size={19} />}
                </DockButton>
              )}
            </>
          ) : (
            <PrimaryButton label={`Start ${isBreak(mode) ? 'break' : mode === 'stopwatch' ? 'stopwatch' : 'focus'}`} onClick={begin} night={pal.night} wide>
              <Play size={20} fill="currentColor" strokeWidth={0} />
              <span className="text-[16px] font-semibold">{isBreak(mode) ? 'Take a break' : 'Begin'}</span>
              {reward > 0 && (
                <span className="ml-1 flex items-center gap-1 rounded-full bg-white/15 py-0.5 pl-1 pr-2 text-[12px] font-semibold tabular-nums">
                  <PointCoin size={14} />+{reward}
                </span>
              )}
            </PrimaryButton>
          )}
        </div>
      </nav>

      {/* bring the interface back after hiding it */}
      {hidden && (
        <button onClick={() => setHidden(false)} className="fx-bar absolute bottom-5 right-5 z-30 grid h-10 w-10 place-items-center rounded-[12px] opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100" aria-label="Show interface (H)" title="Show interface (H)">
          <Eye size={17} />
        </button>
      )}
      {/* keyboard way to pet the companion */}
      <button className="sr-only focus:not-sr-only focus:absolute focus:bottom-24 focus:left-1/2 focus:z-40 focus:-translate-x-1/2 focus:rounded-[12px] focus:bg-[var(--fx-bar)] focus:px-3 focus:py-2 focus:text-sm" onClick={() => onPoke()}>
        Pet {name}
      </button>
      <p className="sr-only" aria-live="polite">
        {finished ? `Session complete. ${activity.done}.` : brk && active ? 'Break time.' : running ? 'Focus session running.' : ''}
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

function ModeTabs({ mode, setMode, ink, soft }: { mode: TimerMode; setMode: (m: TimerMode) => void; ink: string; soft: string }) {
  const [more, setMore] = useState(false);
  const all = [...MODES, ...MORE_MODES];
  return (
    <div role="tablist" aria-label="Timer mode" className="relative flex items-center gap-1 sm:gap-2">
      {(more ? all : MODES).map((m) => {
        const on = mode === m.id;
        return (
          <button key={m.id} role="tab" aria-selected={on} onClick={() => setMode(m.id)} className="group relative px-2 py-1.5 text-[13px] font-semibold uppercase tracking-[0.16em] transition-colors sm:px-2.5" style={{ color: on ? ink : soft }}>
            {m.label}
            {on && <motion.span layoutId="mode-dot" className="absolute -bottom-0.5 left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full" style={{ background: ink }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
          </button>
        );
      })}
      <button onClick={() => setMore((m) => !m)} aria-label={more ? 'Fewer timer modes' : 'More timer modes'} className="grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-[color:var(--fx-line)]" style={{ color: soft }}>
        {more ? <Minus size={14} /> : <Plus size={14} />}
      </button>
    </div>
  );
}

function BarIcon({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={pressed} title={label} className="fx-icon grid h-9 w-9 place-items-center rounded-[10px]">
      {children}
    </button>
  );
}

function DockButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }} onClick={onClick} aria-label={label} title={label} className="fx-bar grid h-12 w-12 place-items-center rounded-full">
      {children}
    </motion.button>
  );
}

function PrimaryButton({ label, onClick, children, night, wide }: { label: string; onClick: () => void; children: ReactNode; night: boolean; wide?: boolean }) {
  return (
    <motion.button
      layout
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.94, y: 0 }}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('flex h-[68px] items-center justify-center gap-2.5 rounded-full shadow-[0_14px_30px_-14px_rgba(30,40,34,.55),inset_0_1px_0_rgba(255,255,255,.18)]', wide ? 'px-7' : 'w-[68px]')}
      style={{ background: night ? '#e9dfc7' : '#33473b', color: night ? '#262233' : '#f8f3e8' }}
    >
      {children}
    </motion.button>
  );
}

/** A solid floating panel anchored under the top-right toolbar. */
function Popover({ open, onClose, label, width, children }: { open: boolean; onClose: () => void; label: string; width: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    window.setTimeout(() => ref.current?.querySelector<HTMLElement>('button,input,select,[tabindex]')?.focus(), 30);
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
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="dialog"
          aria-label={label}
          className="fx-panel absolute right-0 top-[calc(100%+10px)] z-40 max-h-[min(72vh,40rem)] overflow-y-auto p-4"
          style={{ width: `min(${width}px, calc(100vw - 1.5rem))`, transformOrigin: 'top right' }}
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        >
          <h2 className="mb-3 font-display text-[17px] font-semibold">{label}</h2>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ActivityPicker({ current, phase, onPick }: { current: string; phase: ReturnType<typeof useDayPhase>; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Activities" className="grid grid-cols-3 gap-2">
      {SCENE_ACTIVITIES.map((a, i) => {
        const on = current === a.id;
        return (
          <motion.button
            key={a.id}
            role="radio"
            aria-checked={on}
            aria-label={a.label}
            onClick={() => onPick(a.id)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.025, duration: 0.25 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            className={cn('group overflow-hidden rounded-[12px] text-left outline-offset-2 transition-shadow', on ? 'shadow-[0_0_0_2px_var(--fx-bar-ink)]' : 'shadow-[0_0_0_1px_var(--fx-line)]')}
          >
            <span className="block h-[62px] overflow-hidden">
              <SceneThumb place={a.place} phase={phase} />
            </span>
            <span className="flex items-center gap-1.5 px-2 py-1.5 text-[12.5px] font-semibold">
              <a.icon size={14} strokeWidth={2} className="opacity-70" />
              {a.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function Stepper({ label, value, onChange, min = 1, max = 180 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-[14px] font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <button className="fx-icon grid h-8 w-8 place-items-center rounded-[9px]" aria-label={`Less ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - (value > 20 ? 5 : 1)))}>
          <Minus size={14} />
        </button>
        <span className="w-12 text-center font-display text-[17px] font-semibold tabular-nums" aria-live="polite">
          {value}
          <span className="ml-0.5 text-[11px] font-medium opacity-60">m</span>
        </span>
        <button className="fx-icon grid h-8 w-8 place-items-center rounded-[9px]" aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + (value >= 20 ? 5 : 1)))}>
          <Plus size={14} />
        </button>
      </div>
    </div>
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
        <div role="group" aria-label="Rhythm presets" className="grid grid-cols-3 gap-1 rounded-[11px] p-1" style={{ background: 'var(--fx-line)' }}>
          {PRESETS.map((p) => {
            const on = settings.focusMin === p.focusMin && settings.shortMin === p.shortMin && settings.longMin === p.longMin;
            return (
              <button key={p.id} aria-pressed={on} disabled={locked} onClick={() => setS({ focusMin: p.focusMin, shortMin: p.shortMin, longMin: p.longMin })} className={cn('rounded-[8px] px-2 py-1.5 text-center transition-colors disabled:opacity-50', on ? 'bg-[var(--fx-bar)] shadow-[0_1px_2px_rgba(0,0,0,.12)]' : 'hover:bg-[var(--fx-bar)]/60')}>
                <span className="block text-[13px] font-semibold">{p.name}</span>
                <span className="block text-[11px] tabular-nums opacity-60">
                  {p.focusMin}·{p.shortMin}·{p.longMin}
                </span>
              </button>
            );
          })}
        </div>
        <div className={cn('mt-2 divide-y divide-[color:var(--fx-line)]', locked && 'pointer-events-none opacity-50')}>
          <Stepper label="Focus" value={settings.focusMin} onChange={(v) => setS({ focusMin: v })} />
          <Stepper label="Short break" value={settings.shortMin} onChange={(v) => setS({ shortMin: v })} />
          <Stepper label="Long break" value={settings.longMin} onChange={(v) => setS({ longMin: v })} />
          <Stepper label="Custom timer" value={customMin} onChange={(v) => setMeta({ customMin: v })} />
          <div className="flex items-center justify-between py-1.5">
            <span className="font-medium">Long break every</span>
            <Select aria-label="Long break every" value={settings.longEvery} onChange={(e) => setS({ longEvery: Number(e.target.value) })} className="h-8 w-24 py-0 text-[13px]">
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} rounds
                </option>
              ))}
            </Select>
          </div>
        </div>
        {locked && <p className="mt-1 text-[12px] opacity-60">Durations apply from the next session.</p>}
      </div>

      <div>
        <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] opacity-60">This session</h3>
        <SessionDetails />
      </div>

      <div className="divide-y divide-[color:var(--fx-line)]">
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
 * Focus ↔ break: a wash of colour with the new mode's name, then an iris that
 * opens onto the changed scene.
 */
function ModeVeil({ mode, pal, reduced, label }: { mode: 'focus' | 'break'; pal: (typeof PALETTES)['morning']; reduced: boolean; label: string }) {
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
          style={{ background: mode === 'break' ? (pal.night ? '#2b3149' : '#e7ddd0') : pal.night ? '#1f2436' : '#dfe4dc', color: pal.ink }}
          initial={{ opacity: 0, ['--r' as string]: '0%' }}
          animate={{ opacity: 1, ['--r' as string]: ['0%', '0%', '160%'] }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 0.35 }, ['--r' as string]: { duration: 1.6, times: [0, 0.45, 1], ease: [0.65, 0, 0.35, 1] as [number, number, number, number] } }}
        >
          <div className="absolute inset-0" style={{ background: 'inherit', WebkitMaskImage: 'radial-gradient(circle at 50% 70%, transparent var(--r), #000 calc(var(--r) + 12%))', maskImage: 'radial-gradient(circle at 50% 70%, transparent var(--r), #000 calc(var(--r) + 12%))' }} />
          <motion.span className="sl-clock relative text-[clamp(3rem,8vw,6.5rem)]" initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0] }} transition={{ duration: 1.1, times: [0, 0.6, 1] }}>
            <TitleCard text={label} reduced={false} />
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Snooze({ color }: { color: string }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-[56%] z-10 font-display" style={{ color }} aria-hidden>
      {['z', 'z', 'Z'].map((z, i) => (
        <motion.span key={i} className="absolute" style={{ fontSize: 18 + i * 8, left: i * 16 }} initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 1, 0], y: -60, x: 12 }} transition={{ duration: 3.6, repeat: Infinity, delay: i * 1.1, ease: 'easeOut' }}>
          {z}
        </motion.span>
      ))}
    </div>
  );
}

/** A slow fall of paper petals when a session completes. Once, then gone. */
function PetalFall({ colors }: { colors: [string, string, string] }) {
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ x: (i * 37) % 100, d: 2.8 + ((i * 7) % 10) / 6, delay: ((i * 13) % 10) / 8, r: (i * 47) % 360, c: colors[i % 3], s: 8 + (i % 4) * 3 })), [colors]);
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block rounded-[60%_10%_60%_10%]"
          style={{ left: `${b.x}%`, width: b.s, height: b.s * 0.7, background: b.c }}
          initial={{ y: -40, rotate: b.r, opacity: 0 }}
          animate={{ y: '105vh', rotate: b.r + 300, x: [0, 30, -20, 10], opacity: [0, 1, 1, 0] }}
          transition={{ duration: b.d * 1.6, delay: b.delay, ease: 'linear' }}
        />
      ))}
    </div>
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
