import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import { Button, Select, Input } from '@/components/ui';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { usePlan } from '@/stores/plan';
import { elapsed, isBreak, remaining, type TimerMode } from '@/game/timer';
import { durationFor, finishNow, skipBreak, startTimer } from '@/features/engine';
import { useNow } from '@/lib/hooks';
import { useShallow } from 'zustand/react/shallow';
import { cn, formatDuration } from '@/lib/utils';
import { mixer } from '@/lib/audio';
import { Companion } from '@/assets/characters';
import { useCharacters } from '@/features/house/useCharacters';
import { LlamaTea, PandaReading } from '@/world/mascots';

const MODES: Array<{ id: TimerMode; label: string; dot: string }> = [
  { id: 'focus', label: 'Focus', dot: 'var(--sl-green)' },
  { id: 'short', label: 'Short break', dot: 'var(--sl-sky-strong)' },
  { id: 'long', label: 'Long break', dot: 'var(--sl-lav-strong)' },
  { id: 'custom', label: 'Custom', dot: 'var(--sl-yellow-strong)' },
  { id: 'stopwatch', label: 'Stopwatch', dot: 'var(--sl-pink-strong)' },
];

/** `onStart` replaces the plain start (the Focus screen asks for a free try first when one is chosen). */
export function useTimerShortcuts(enabled = true, onStart?: () => void) {
  const go = useRef(onStart);
  go.current = onStart;
  useEffect(() => {
    if (!enabled) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest('input,textarea,select,[contenteditable=true]')) return;
      const s = useTimer.getState();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!s.active) (go.current ?? (() => startTimer('focus')))();
        else if (s.active.running) s.pause();
        else s.resume();
      } else if (e.key === 'r' && s.active) s.reset();
      else if (e.key === 'f' && s.active) finishNow();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [enabled]);
}

/** Cozy mode chips (keeps the tablist semantics of the shared Tabs component). */
function ModeChips({ value, onChange, modes }: { value: TimerMode; onChange: (m: TimerMode) => void; modes: typeof MODES }) {
  return (
    <div role="tablist" aria-label="Timer mode" className="flex flex-wrap justify-center gap-1.5">
      {modes.map((m) => {
        const on = value === m.id;
        return (
          <button
            key={m.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(m.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-all duration-150',
              on
                ? 'bg-card text-ink shadow-[0_3px_0_var(--sl-border),0_8px_16px_-10px_rgba(57,71,62,.45)] ring-1 ring-line'
                : 'bg-ink/[0.04] text-muted hover:-translate-y-0.5 hover:bg-card hover:text-ink',
            )}
          >
            <span className={cn('h-2.5 w-2.5 rounded-full transition-transform', on && 'scale-125')} style={{ background: m.dot }} aria-hidden />
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

/** Big friendly progress ring: a soft white dish, a chunky rounded track and a little sun bead at the tip. */
function FocusRing({ value, size, stroke, color, children }: { value: number; size: number; stroke: number; color: string; children: React.ReactNode }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2 - 6;
  const c = 2 * Math.PI * r;
  const a = v * 2 * Math.PI - Math.PI / 2;
  const cx = size / 2;
  const tipX = cx + r * Math.cos(a);
  const tipY = cx + r * Math.sin(a);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <div className="absolute inset-[3%] rounded-full bg-card shadow-lift ring-1 ring-line/70" aria-hidden />
      <svg width={size} height={size} className="relative" aria-hidden>
        {/* scalloped dots around the dish, like a cookie plate */}
        {Array.from({ length: 24 }, (_, i) => {
          const t = (i / 24) * 2 * Math.PI;
          const rr = r + stroke / 2 + 7;
          return <circle key={i} cx={cx + rr * Math.cos(t)} cy={cx + rr * Math.sin(t)} r={1.6} fill="var(--sl-border)" />;
        })}
        <circle cx={cx} cy={cx} r={r} stroke="var(--sl-bg-2)" strokeWidth={stroke} fill="none" />
        <circle cx={cx} cy={cx} r={r} stroke="var(--sl-border)" strokeOpacity={0.6} strokeWidth={1.5} fill="none" />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${cx} ${cx})`}
          style={{ transition: 'stroke-dashoffset 0.5s linear' }}
        />
        {/* highlight stripe on the progress arc */}
        <circle
          cx={cx}
          cy={cx}
          r={r - stroke * 0.18}
          stroke="#fff"
          strokeOpacity={0.45}
          strokeWidth={stroke * 0.22}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v * 0.98)}
          transform={`rotate(-90 ${cx} ${cx})`}
          style={{ transition: 'stroke-dashoffset 0.5s linear' }}
        />
        {v > 0.01 && (
          <g transform={`translate(${tipX} ${tipY})`}>
            <circle r={stroke * 0.62} fill="#ffe08a" stroke="#39473e" strokeOpacity={0.8} strokeWidth={1.5} />
            <circle r={stroke * 0.22} cx={-stroke * 0.15} cy={-stroke * 0.15} fill="#fff" opacity={0.7} />
          </g>
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/** A mascot busy with a calm activity: the panda reads during focus, the llama sips cocoa on breaks. */
function FocusVignette({ brk, running }: { brk: boolean; running: boolean }) {
  return (
    <svg viewBox="-135 -232 275 250" className={cn('h-36 w-auto md:h-44', !running && '[&_*]:![animation-play-state:paused]')} role="img" aria-label={brk ? 'The llama is enjoying a mug of cocoa' : 'The panda is reading alongside you'}>
      {brk ? <LlamaTea /> : <PandaReading />}
    </svg>
  );
}

export function TimerPanel({ compact = false, minimal = false }: { compact?: boolean; minimal?: boolean }) {
  const active = useTimer((s) => s.active);
  const cycle = useTimer((s) => s.cycle);
  const meta = useTimer(useShallow((s) => ({ label: s.label, subjectId: s.subjectId, taskId: s.taskId, customMin: s.customMin })));
  const setMeta = useTimer((s) => s.setMeta);
  const pause = useTimer((s) => s.pause);
  const resume = useTimer((s) => s.resume);
  const reset = useTimer((s) => s.reset);
  const settings = useSettings();
  const subjects = usePlan((s) => s.subjects);
  const tasks = usePlan(useShallow((s) => s.tasks.filter((t) => !t.completedAt && !t.archived)));
  const chars = useCharacters('local');
  const [mode, setMode] = useState<TimerMode>('focus');
  const now = useNow(active?.running ? 250 : null);
  // The minimal (focus page) ring grows up to 330px but never wider than its column.
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(330);
  useLayoutEffect(() => {
    if (!minimal || !box.current) return;
    const el = box.current;
    const ro = new ResizeObserver(() => setFit(Math.max(220, Math.min(330, el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [minimal]);

  const shownMode = active?.mode ?? mode;
  const target = active ? active.targetMs : (durationFor(mode) ?? 0) * 60000 || null;
  const el = active ? elapsed(active, now) : 0;
  const rem = active ? remaining(active, now) : target;
  const progress = target ? el / target : (el % 3600000) / 3600000;
  const display = shownMode === 'stopwatch' ? formatDuration(el) : formatDuration(rem ?? 0);
  const brk = isBreak(shownMode);
  const ringColor = brk ? 'var(--sl-sky-strong)' : 'var(--sl-green)';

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

  const status = active ? (active.running ? (brk ? 'Resting' : 'Focusing') : 'Paused') : MODES.find((m) => m.id === mode)?.label;

  return (
    <div ref={box} className={cn('flex w-full flex-col items-center gap-5', compact && 'gap-3')}>
      {!active && <ModeChips value={mode} onChange={setMode} modes={compact ? MODES.slice(0, 3) : MODES} />}
      {minimal && <FocusVignette brk={brk} running={!active || active.running} />}
      <FocusRing value={progress} size={compact ? 190 : minimal ? fit : 300} stroke={compact ? 12 : minimal ? 14 : 18} color={ringColor}>
        <div className="flex flex-col items-center text-center">
          {!compact && !minimal && (
            <svg viewBox="-26 -36 52 40" width={80} height={62} aria-hidden className="-mb-1">
              <ellipse cx={0} cy={1} rx={13} ry={2.6} fill="#2f4a3a" opacity={0.12} />
              <g className={active?.running ? 'anim-breathe' : 'anim-bob'}>
                <Companion kind={chars.companion.kind} mood={chars.companion.mood} accessory={chars.companion.accessory} coat={chars.companion.coat} />
              </g>
            </svg>
          )}
          <div
            className={cn('font-display font-semibold leading-none tabular-nums tracking-tight', compact ? 'text-hero' : minimal ? (fit < 300 ? 'text-[4.2rem]' : 'text-[5.2rem]') : 'text-[4.25rem]')}
            aria-live="off"
            role="timer"
            aria-label={`${display} ${shownMode === 'stopwatch' ? 'elapsed' : 'remaining'}`}
          >
            {display}
          </div>
          <div className={cn('mt-1.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-sm font-extrabold', brk ? 'bg-sky' : 'bg-mint')}>
            {status}
            {!brk && <span className="font-bold text-ink/70"> · round {cycle + 1}</span>}
          </div>
        </div>
      </FocusRing>

      {!active && mode === 'custom' && (
        <label className="flex items-center gap-2 rounded-full bg-butter/60 py-1 pl-4 pr-1 text-sm font-extrabold">
          Minutes
          <Input type="number" min={1} max={180} value={meta.customMin} onChange={(e) => setMeta({ customMin: Math.max(1, Math.min(180, Number(e.target.value) || 1)) })} className="w-24 rounded-full py-1.5" />
        </label>
      )}

      {!active && !compact && !isBreak(mode) && (
        <div className="grid w-full max-w-xl gap-2 sm:grid-cols-3">
          <Input placeholder="What are you working on?" aria-label="Session label" value={meta.label} maxLength={60} onChange={(e) => setMeta({ label: e.target.value })} />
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
      )}

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {!active && (
          <Button size={compact ? 'md' : 'lg'} onClick={begin} className={cn(!compact && 'min-w-56')}>
            <Play size={20} fill="currentColor" /> Start {brk ? 'break' : mode === 'stopwatch' ? 'stopwatch' : 'focus'}
          </Button>
        )}
        {active && (
          <>
            {active.running ? (
              <Button size={compact ? 'md' : 'lg'} variant="secondary" onClick={pause}>
                <Pause size={20} /> Pause
              </Button>
            ) : (
              <Button size={compact ? 'md' : 'lg'} onClick={resume}>
                <Play size={20} fill="currentColor" /> Resume
              </Button>
            )}
            {isBreak(active.mode) ? (
              <Button variant="leaf" size={compact ? 'md' : 'lg'} onClick={skipBreak}>
                <SkipForward size={20} /> Skip break
              </Button>
            ) : (
              <Button variant="sun" size={compact ? 'md' : 'lg'} onClick={finishNow} title="Finish now and keep the time you studied">
                {active.mode === 'stopwatch' ? <Square size={18} /> : <Check size={20} />} Finish
              </Button>
            )}
            <Button variant="secondary" size="icon" onClick={reset} aria-label="Reset timer (discard this session)" className="rounded-full">
              <RotateCcw size={18} />
            </Button>
          </>
        )}
      </div>
      {!compact && (
        <p className="text-center text-sm text-muted">
          Shortcuts: <Kbd>Space</Kbd> start/pause · <Kbd>F</Kbd> finish · <Kbd>R</Kbd> reset. A long break arrives every {settings.longEvery} rounds.
        </p>
      )}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="mx-0.5 rounded-lg bg-card px-1.5 py-0.5 font-sans text-xs font-extrabold text-ink shadow-[0_2px_0_var(--sl-border)] ring-1 ring-line">{children}</kbd>;
}
