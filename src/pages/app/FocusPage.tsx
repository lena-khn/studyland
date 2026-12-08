/**
 * The dedicated Focus room: calm cream, your companion busy with a little
 * activity inside a big progress ring, a large countdown and simple controls.
 * Everything else (durations, sounds, session details, studying together)
 * lives behind small buttons so the screen stays distraction-free.
 *
 * Uses the same timer store/engine as the rest of the app; leaving the page
 * keeps the session running in the floating timer.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, Maximize2, Minimize2, Pause, Pencil, Play, Plus, RotateCcw, SkipForward, SlidersHorizontal, Square, Users, Volume2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence, motion } from 'motion/react';
import { useTimerShortcuts } from '@/features/focus/TimerPanel';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { useGame } from '@/stores/game';
import { Button, Card, Input, Modal, SectionTitle, Select, Toggle } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { PointCoin } from '@/components/brand';
import { cn, formatDuration } from '@/lib/utils';
import { useNow, usePrefersReducedMotion } from '@/lib/hooks';
import { mixer } from '@/lib/audio';
import { useDayPhase } from '@/world/daynight';
import { elapsed, isBreak, remaining, type TimerMode } from '@/game/timer';
import { durationFor, finishNow, skipBreak, startTimer } from '@/features/engine';
import { ECONOMY } from '@/game/config';
import { STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { ACTIVITIES, ActivityIcon, FocusScene, activityById, activityStage, type ActivityId } from '@/features/focus/activities';
import { CloudGate } from '@/features/social/CloudGate';
import { rooms, type StudyRoom } from '@/services/social';

/** One-tap rhythm presets: they only fill in the same three duration settings. */
const PRESETS = [
  { id: 'gentle', name: 'Gentle start', focusMin: 15, shortMin: 3, longMin: 10, note: 'Little steps count' },
  { id: 'classic', name: 'Classic', focusMin: 25, shortMin: 5, longMin: 15, note: 'The cozy standard' },
  { id: 'deep', name: 'Deep dive', focusMin: 50, shortMin: 10, longMin: 20, note: 'Long, calm stretches' },
] as const;

const MAIN_MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'focus', label: 'Focus' },
  { id: 'short', label: 'Short break' },
  { id: 'long', label: 'Long break' },
];
const EXTRA_MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'custom', label: 'Custom' },
  { id: 'stopwatch', label: 'Stopwatch' },
];

function expectedReward(mode: TimerMode, minutes: number) {
  if (mode === 'short' || mode === 'long') return minutes >= 3 ? ECONOMY.breakTaken.points : 0;
  if (mode === 'stopwatch') return ECONOMY.focus.fullPoints;
  return minutes >= ECONOMY.focus.fullMinutes ? ECONOMY.focus.fullPoints : minutes >= ECONOMY.focus.shortMinutes ? ECONOMY.focus.shortPoints : 0;
}

export default function FocusPage() {
  return <FocusRoom />;
}


function FocusRoom() {
  useTimerShortcuts();
  const active = useTimer((s) => s.active);
  const cycle = useTimer((s) => s.cycle);
  const summary = useTimer((s) => s.summary);
  const pause = useTimer((s) => s.pause);
  const customMin = useTimer((s) => s.customMin);
  const setMeta = useTimer((s) => s.setMeta);
  const resume = useTimer((s) => s.resume);
  const reset = useTimer((s) => s.reset);
  const settings = useSettings();
  const setS = useSettings((s) => s.set);
  const companion = useGame((s) => s.companion);
  const reduced = usePrefersReducedMotion(settings.reducedMotion);
  const night = useDayPhase('local') === 'night';
  const [mode, setMode] = useState<TimerMode>('focus');
  const [params] = useSearchParams();
  // the town's Study Gazebo links here with ?together=1
  const [sheet, setSheet] = useState<null | 'durations' | 'sounds' | 'details' | 'together'>(() => (params.get('together') ? 'together' : null));
  const [picker, setPicker] = useState(false);
  const [full, setFull] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const now = useNow(active?.running ? 500 : 30_000);

  // ring size follows the available width
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(360);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // Fit the ring to both the width and the height left over by the timer, controls and extras.
    const fit = () => setSize(Math.round(Math.max(220, Math.min(390, el.clientWidth, window.innerHeight - 430))));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const shownMode = active?.mode ?? mode;
  const brk = isBreak(shownMode);
  const targetMin = active ? (active.targetMs ?? 0) / 60000 : (durationFor(mode) ?? 0);
  const el = active ? elapsed(active, now) : 0;
  const rem = active ? remaining(active, now) : targetMin * 60000;
  const progress = active ? (active.targetMs ? el / active.targetMs : (el % 3600000) / 3600000) : 0;
  const display = shownMode === 'stopwatch' ? formatDuration(el) : formatDuration(rem ?? 0);
  const finished = !active && !!summary && summary.kind === 'focus' && now - summary.endedAt < 90_000;
  const activity = activityById(settings.focusActivity);
  const stage = activityStage(Math.min(1, progress), finished);
  const reward = finished ? summary!.points : expectedReward(shownMode, targetMin);
  const sceneMode = brk ? (shownMode === 'long' ? 'long' : 'short') : active ? 'focus' : 'idle';

  useEffect(() => {
    document.title = active ? `${display} · ${brk ? 'Break' : 'Focus'} — StudyLand` : 'StudyLand';
  }, [display, active, brk]);

  const begin = () => {
    try {
      mixer.apply({}, 0, true); // unlock audio context on a user gesture for the completion chime
    } catch {
      /* ignore */
    }
    startTimer(mode);
  };

  const caption = finished
    ? activity.done
    : brk
      ? shownMode === 'long'
        ? `${companion.name || 'Your companion'} is having a nap`
        : `${companion.name || 'Your companion'} is having a snack`
      : active?.running
        ? activity.busy
        : active
          ? 'Paused, we’ll wait right here'
          : `${activity.label} while you focus`;

  // ring geometry
  const stroke = 14;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const ringColor = brk ? 'var(--sl-sky-strong)' : 'var(--sl-accent-bright)';
  const tip = Math.min(1, progress) * 2 * Math.PI - Math.PI / 2;

  return (
    <div ref={wrap} className={cn('relative mx-auto flex max-w-2xl flex-col items-center pb-4 pt-1', night && 'dark text-ink', full && (night ? 'min-h-dvh justify-center bg-[#221f30] p-6' : 'min-h-dvh justify-center bg-[#fbf5ea] p-6 dark:bg-bg'))}>
      {/* The only way out is one quiet link — no sidebar, no counters, nothing asking for attention. */}
      {!full && (
        <Link to="/app" className="z-20 -mt-1 mb-2 flex items-center gap-1.5 self-start rounded-full px-3 py-2 text-sm font-bold text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink md:fixed md:left-5 md:top-5 md:m-0">
          <ArrowLeft size={16} /> My Land
        </Link>
      )}
      {/* modes */}
      {!active ? (
        <div role="tablist" aria-label="Timer mode" className="flex flex-wrap items-center justify-center gap-0.5 rounded-full bg-[#f3ead9] p-1 dark:bg-card">
          {[...MAIN_MODES, ...EXTRA_MODES].map((m) => (
            <button
              key={m.id}
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => setMode(m.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-extrabold transition-all duration-200',
                mode === m.id ? 'bg-white text-ink shadow-[0_3px_10px_-6px_rgba(90,70,40,.5)] dark:bg-bg2' : 'text-muted hover:text-ink',
                EXTRA_MODES.some((x) => x.id === m.id) && 'hidden sm:block',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      ) : (
        <span className={cn('rounded-full px-4 py-1.5 text-sm font-extrabold', brk ? 'bg-sky' : 'bg-[#e3f4dd] dark:bg-mint')}>
          {brk ? (shownMode === 'long' ? 'Long break' : 'Short break') : shownMode === 'stopwatch' ? 'Stopwatch' : `Focus · round ${cycle + 1}`}
        </span>
      )}

      {/* activity picker */}
      <div className="relative mt-3">
        <button
          onClick={() => setPicker((p) => !p)}
          disabled={brk || !!active?.running}
          aria-expanded={picker}
          className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 font-display text-lg font-semibold text-ink/85 transition-colors hover:bg-[#f3ead9] disabled:pointer-events-none dark:hover:bg-card"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white dark:bg-card">
            <ActivityIcon id={activity.id} size={30} />
          </span>
          {caption}
          {!brk && !active?.running && <ChevronDown size={16} className={cn('text-muted transition-transform', picker && 'rotate-180')} />}
        </button>
        <AnimatePresence>
          {picker && (
            <motion.div
              className="absolute left-1/2 top-full z-20 mt-2 grid w-[min(92vw,26rem)] -translate-x-1/2 grid-cols-5 gap-1 rounded-card bg-white p-2 shadow-[0_18px_40px_-18px_rgba(90,70,40,.5)] dark:bg-card"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              role="radiogroup"
              aria-label="What should your companion do?"
            >
              {ACTIVITIES.map((a) => (
                <button
                  key={a.id}
                  role="radio"
                  aria-checked={activity.id === a.id}
                  onClick={() => {
                    setS({ focusActivity: a.id as ActivityId });
                    setPicker(false);
                  }}
                  className={cn('flex flex-col items-center gap-0.5 rounded-2xl p-1.5 text-[11px] font-extrabold transition-colors', activity.id === a.id ? 'bg-[#e3f4dd] dark:bg-mint' : 'hover:bg-[#f6efe2] dark:hover:bg-bg2')}
                >
                  <ActivityIcon id={a.id} size={40} />
                  {a.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ring + scene */}
      <div ref={box} className="mt-2 flex w-full justify-center">
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="absolute inset-0" aria-hidden>
            <circle cx={size / 2} cy={size / 2} r={r} fill="#fffdf6" className="dark:fill-[var(--sl-card)]" />
            <circle cx={size / 2} cy={size / 2} r={r} stroke={night ? '#3b3652' : '#efe3cc'} strokeWidth={stroke} fill="none" />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={ringColor}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - Math.min(1, finished ? 1 : progress))}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: reduced || !active ? undefined : 'stroke-dashoffset .5s linear' }}
            />
            {progress > 0.01 && !finished && (
              <circle cx={size / 2 + r * Math.cos(tip)} cy={size / 2 + r * Math.sin(tip)} r={stroke * 0.7} fill="#ffe08a" stroke="#fff" strokeWidth={3} />
            )}
          </svg>
          <div className="absolute overflow-hidden rounded-full" style={{ inset: stroke * 1.6 }}>
            <svg viewBox="-134 -106 268 176" className={cn('h-full w-full transition-[filter] duration-1000', night && 'brightness-[.82] saturate-[.9] sepia-[.12]', active && !active.running && '[&_*]:![animation-play-state:paused]')} role="img" aria-label={caption}>
              <FocusScene kind={companion.kind} accessory={companion.accessory} activity={activity.id} stage={stage} mode={sceneMode} running={!!active?.running} />
            </svg>
          </div>
          {finished && !reduced && <Celebrate />}
        </div>
      </div>

      {/* countdown */}
      <div className="mt-3 font-display text-[4.2rem] font-semibold leading-none tabular-nums tracking-tight sm:text-[5rem]" role="timer" aria-live="off" aria-label={`${display} ${shownMode === 'stopwatch' ? 'elapsed' : 'remaining'}`}>
        {display}
      </div>
      <p className={cn('mt-2 flex items-center gap-1.5 rounded-full bg-[#fff1c7] px-3 py-1 text-sm font-extrabold transition-opacity duration-500 dark:bg-butter', active?.running && !finished && 'opacity-0')} aria-hidden={active?.running && !finished ? true : undefined}>
        <PointCoin size={18} />
        {finished ? `+${reward} Study Points earned!` : reward > 0 ? `${shownMode === 'stopwatch' ? 'Up to ' : ''}+${reward} Study Points` : 'Focus 10+ minutes to earn points'}
      </p>

      {/* controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        {!active && (
          <Button size="lg" onClick={begin} className="min-w-52 rounded-full">
            <Play size={20} fill="currentColor" /> Start {isBreak(mode) ? 'break' : mode === 'stopwatch' ? 'stopwatch' : 'focus'}
          </Button>
        )}
        {active && (
          <>
            {active.running ? (
              <Button size="lg" variant="secondary" onClick={pause} className="rounded-full">
                <Pause size={20} /> Pause
              </Button>
            ) : (
              <Button size="lg" onClick={resume} className="rounded-full">
                <Play size={20} fill="currentColor" /> Resume
              </Button>
            )}
            {isBreak(active.mode) ? (
              <Button variant="leaf" size="lg" onClick={skipBreak} className="rounded-full">
                <SkipForward size={20} /> Skip break
              </Button>
            ) : (
              <Button variant="sun" size="lg" onClick={finishNow} title="End now and keep the time you studied" className="rounded-full">
                {active.mode === 'stopwatch' ? <Square size={18} /> : <Check size={20} />} End session
              </Button>
            )}
            <Button variant="soft" size="icon" onClick={reset} aria-label="Reset timer (discard this session)" className="rounded-full">
              <RotateCcw size={18} />
            </Button>
          </>
        )}
      </div>

      {/* quiet extras */}
      {/* Quiet extras. While a session runs only Sounds and Fullscreen remain, and they fade back until you reach for them. */}
      <div className={cn('mt-4 flex flex-wrap items-center justify-center gap-1 transition-opacity duration-500', active?.running && 'opacity-40 hover:opacity-100 focus-within:opacity-100')}>
        {!active && <Extra icon={<SlidersHorizontal size={16} />} label="Durations" onClick={() => setSheet('durations')} />}
        <Extra icon={<Volume2 size={16} />} label="Sounds" onClick={() => setSheet('sounds')} />
        {!active && !brk && <Extra icon={<Pencil size={16} />} label="Session details" onClick={() => setSheet('details')} />}
        {!active && <Extra icon={<Users size={16} />} label="Study together" onClick={() => setSheet('together')} />}
        <Extra
          icon={full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          label={full ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : wrap.current?.requestFullscreen())}
        />
      </div>

      <Modal open={sheet === 'durations'} onClose={() => setSheet(null)} title="Session rhythm">
        <div className="mb-4 flex flex-col gap-2" role="group" aria-label="Session presets">
          {PRESETS.map((p) => {
            const on = settings.focusMin === p.focusMin && settings.shortMin === p.shortMin && settings.longMin === p.longMin;
            return (
              <button
                key={p.id}
                aria-pressed={on}
                onClick={() => setS({ focusMin: p.focusMin, shortMin: p.shortMin, longMin: p.longMin })}
                className={cn('flex items-center justify-between gap-2 rounded-control px-3.5 py-2.5 text-left transition-colors', on ? 'bg-[#e3f4dd] dark:bg-mint' : 'bg-ink/[0.04] hover:bg-accent-wash')}
              >
                <span>
                  <span className="block font-extrabold">{p.name}</span>
                  <span className="text-sm text-muted">{p.note}</span>
                </span>
                <span className="text-sm font-extrabold tabular-nums">
                  {p.focusMin}/{p.shortMin}/{p.longMin}
                </span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['focusMin', 'Focus'],
              ['shortMin', 'Short'],
              ['longMin', 'Long'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="text-sm font-bold">
              {label} <span className="font-semibold text-muted">(min)</span>
              <Input type="number" min={1} max={180} value={settings[k]} onChange={(e) => setS({ [k]: Math.max(1, Math.min(180, Number(e.target.value) || 1)) })} className="mt-1 text-center font-extrabold" />
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm font-bold">
          Custom timer
          <Input type="number" min={1} max={180} value={customMin} onChange={(e) => setMeta({ customMin: Math.max(1, Math.min(180, Number(e.target.value) || 1)) })} className="w-24 text-center" />
          min
        </label>
        <div className="mt-3 divide-y divide-line/70">
          <Toggle checked={settings.autoStartBreaks} onChange={(v) => setS({ autoStartBreaks: v })} label="Auto-start breaks" />
          <Toggle checked={settings.autoStartFocus} onChange={(v) => setS({ autoStartFocus: v })} label="Auto-start next focus" />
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
            description="Asks your browser for permission first."
          />
        </div>
        <p className="mt-3 text-xs text-muted">Shortcuts: Space start/pause · F end session · R reset. A long break arrives every {settings.longEvery} rounds.</p>
      </Modal>

      <Modal open={sheet === 'sounds'} onClose={() => setSheet(null)} title="Ambient sounds">
        <SoundMixer compact />
      </Modal>

      <Modal open={sheet === 'details'} onClose={() => setSheet(null)} title="What are you working on?">
        <SessionDetails />
      </Modal>

      <Modal open={sheet === 'together'} onClose={() => setSheet(null)} title="Study together" wide>
        <LocationPicker />
        <div className="mt-5">
          <StudyTogether />
        </div>
        <Link to="/app/stats" className="mt-4 block text-right text-sm font-extrabold text-leaf hover:underline">
          Your recent sessions →
        </Link>
      </Modal>
    </div>
  );
}

function Extra({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-muted transition-colors hover:bg-[#f3ead9] hover:text-ink dark:hover:bg-card">
      {icon}
      {label}
    </button>
  );
}

/** A short, soft burst of confetti around the ring when a session completes. */
function Celebrate() {
  const bits = Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {bits.map((i) => {
        const a = (i / bits.length) * Math.PI * 2;
        return (
          <span
            key={i}
            className="m-burst absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-sm"
            style={{
              background: ['#ffd84a', '#f58ba8', '#7cc46b', '#6cb9d8', '#b9a6f0'][i % 5],
              ['--bx' as string]: `${Math.cos(a) * 190}px`,
              ['--by' as string]: `${Math.sin(a) * 190}px`,
              animationDelay: `${(i % 6) * 0.05}s`,
              animationDuration: '1.4s',
            }}
          />
        );
      })}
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
      <Input placeholder="e.g. Chapter 3 notes" aria-label="Session label" value={meta.label} maxLength={60} onChange={(e) => setMeta({ label: e.target.value })} />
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
  );
}

function LocationPicker() {
  const location = useTimer((s) => s.location);
  const setMeta = useTimer((s) => s.setMeta);
  return (
    <div>
      <h3 className="mb-2 text-base">Where are you studying today?</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STUDY_ENVIRONMENTS.map((e) => {
          const on = location === e.id;
          return (
            <button key={e.id} onClick={() => setMeta({ location: e.id })} aria-pressed={on} className={cn('rounded-control p-3 text-left transition-colors', on ? 'bg-[#fff1c7] dark:bg-butter' : 'bg-ink/[0.04] hover:bg-[#fff6dc]')}>
              <span className="block font-display font-semibold">{e.name}</span>
              <span className="text-xs text-muted">{e.blurb}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StudyTogether() {
  return (
    <Card className="p-6">
      <SectionTitle icon={<NavIcon name="friends" size={30} />}>Study together</SectionTitle>
      <CloudGate feature="Study rooms">
        <RoomsList />
      </CloudGate>
    </Card>
  );
}

const roomCard = 'block w-full rounded-tile bg-lav/50 p-3.5 text-left transition-all duration-200 hover:-translate-y-1 hover:bg-lav/80 hover:shadow-soft';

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
      {err && <p className="rounded-2xl bg-danger/10 px-4 py-2 text-sm font-bold text-danger">{err}</p>}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-base">Your private rooms</h3>
          <Button size="sm" onClick={() => setCreate(true)}>
            <Plus size={16} /> New room
          </Button>
        </div>
        {mine === null ? (
          <p className="text-sm text-muted">Fluffing the cushions…</p>
        ) : mine.length === 0 ? (
          <p className="rounded-control bg-bg2 px-4 py-3 text-sm text-muted">No rooms yet. Make one and invite friends with a private link — studying side by side feels lovely.</p>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {mine.map((r) => (
              <li key={r.id}>
                <Link to={`/app/study/${r.id}`} className={roomCard}>
                  <span className="font-extrabold">{r.name}</span>
                  <span className="block text-sm text-muted">{STUDY_ENVIRONMENTS.find((e) => e.id === r.environment)?.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {spaces.length > 0 && (
        <div>
          <h3 className="mb-1 text-base">Public study spaces</h3>
          <p className="mb-2 text-sm text-muted">Quiet, moderated spaces. Only avatars, focus status and friendly reactions — no chat.</p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {spaces.map((r) => (
              <li key={r.id}>
                <button
                  className={roomCard}
                  onClick={async () => {
                    try {
                      await rooms.joinPublic(r.id);
                      nav(`/app/study/${r.id}`);
                    } catch (e) {
                      setErr((e as Error).message);
                    }
                  }}
                >
                  <span className="font-extrabold">{r.name}</span>
                  <span className="block text-sm text-muted">{STUDY_ENVIRONMENTS.find((e) => e.id === r.environment)?.blurb}</span>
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
          <label className="text-sm font-bold">
            Room name
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Library buddies" className="mt-1" />
          </label>
          <label className="text-sm font-bold">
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
