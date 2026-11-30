/**
 * Compact floating timer for when you're looking after your land: a small pill
 * with a progress ring, the countdown and one control. Opening it goes to the
 * full (minimal) Focus page. Uses the same timer store as everything else.
 */
import { Link } from 'react-router-dom';
import { Maximize2, Pause, Play } from 'lucide-react';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { elapsed, isBreak, remaining } from '@/game/timer';
import { startTimer } from '@/features/engine';
import { useNow } from '@/lib/hooks';
import { cn, formatDuration } from '@/lib/utils';
import { mixer } from '@/lib/audio';

export function FloatingTimer({ className }: { className?: string }) {
  const active = useTimer((s) => s.active);
  const pause = useTimer((s) => s.pause);
  const resume = useTimer((s) => s.resume);
  const focusMin = useSettings((s) => s.focusMin);
  const now = useNow(active?.running ? 1000 : null);

  const brk = active ? isBreak(active.mode) : false;
  const el = active ? elapsed(active, now) : 0;
  const rem = active ? remaining(active, now) : focusMin * 60000;
  const target = active?.targetMs ?? focusMin * 60000;
  const progress = active ? (active.targetMs ? el / active.targetMs : (el % 3600000) / 3600000) : 0;
  const label = active ? (active.running ? (brk ? 'Cozy break' : 'Focusing') : 'Paused') : 'Focus';
  const display = active?.mode === 'stopwatch' ? formatDuration(el) : formatDuration(rem ?? target);

  const r = 15;
  const c = 2 * Math.PI * r;
  const start = () => {
    try {
      mixer.apply({}, 0, true); // unlock audio on a user gesture for the completion chime
    } catch {
      /* ignore */
    }
    startTimer('focus');
  };

  return (
    <div className={cn('flex items-center gap-2 rounded-full bg-white/90 py-1.5 pl-1.5 pr-2 shadow-[0_8px_22px_-12px_rgba(40,70,50,.5)] backdrop-blur-md dark:bg-card/90', className)} role="group" aria-label="Focus timer">
      <svg viewBox="0 0 36 36" width={36} height={36} aria-hidden className="shrink-0">
        <circle cx={18} cy={18} r={r} fill={brk ? '#e6f4fb' : '#eef8ea'} />
        <circle cx={18} cy={18} r={r} fill="none" stroke={brk ? 'var(--sl-sky-strong)' : '#38a853'} strokeWidth={4} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, progress))} transform="rotate(-90 18 18)" style={{ transition: 'stroke-dashoffset 1s linear' }} />
      </svg>
      <span className="leading-none">
        <span className="block text-[11px] font-black uppercase tracking-wide text-muted">{label}</span>
        <span className="font-display text-lg font-semibold tabular-nums" role="timer" aria-live="off">
          {display}
        </span>
      </span>
      {!active ? (
        <button onClick={start} className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-[#38a853] text-white shadow-[0_3px_0_#22733a] transition-transform hover:-translate-y-0.5 active:translate-y-0.5" aria-label={`Start a ${focusMin} minute focus session`}>
          <Play size={16} fill="currentColor" />
        </button>
      ) : active.running ? (
        <button onClick={pause} className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-ink/[0.06] transition-transform hover:-translate-y-0.5" aria-label="Pause">
          <Pause size={16} />
        </button>
      ) : (
        <button onClick={resume} className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-[#38a853] text-white shadow-[0_3px_0_#22733a] transition-transform hover:-translate-y-0.5" aria-label="Resume">
          <Play size={16} fill="currentColor" />
        </button>
      )}
      <Link to="/app/focus" className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink" aria-label="Open the focus room">
        <Maximize2 size={15} />
      </Link>
    </div>
  );
}
