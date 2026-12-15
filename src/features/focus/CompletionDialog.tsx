/**
 * The end of a focus session — the moment people remember most (peak-end rule).
 * A one-time celebration (no loops): the companion hops, rewards pop in one after
 * another, and the points are tied back to something real on your land.
 * Never guilt, streak pressure or "don't stop now" — the suggested next step is a break.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Coffee, Hammer, Hourglass } from 'lucide-react';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useSettings } from '@/stores/settings';
import { Button, Modal, ProgressBar } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { formatMinutes } from '@/lib/utils';
import { completeTask, startTimer } from '@/features/engine';
import { useFocusTotals } from '@/features/tasks/GoalsCard';
import { Companion } from '@/assets/characters';
import { useGame } from '@/stores/game';
import { ECONOMY } from '@/game/config';
import { isCountedSession } from '@/game/economy';
import { nextGoal } from '@/features/house/nextGoal';
import { usePrefersReducedMotion } from '@/lib/hooks';

const CONFETTI = ['#ffd66e', '#f9bdd1', '#9fdcb9', '#b3e3f6', '#dcd1f6', '#ffb38a'];

export function CompletionDialog() {
  const summary = useTimer((s) => s.summary);
  const dismiss = useTimer((s) => s.dismissSummary);
  const cycle = useTimer((s) => s.cycle);
  const task = usePlan((s) => s.tasks.find((t) => t.id === summary?.taskId));
  const settings = useSettings();
  const totals = useFocusTotals();
  const companion = useGame((s) => s.companion);
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const reduced = usePrefersReducedMotion(settings.reducedMotion);
  const nav = useNavigate();
  // On the Focus page the scene celebrates first (hops, petals, the finished
  // piece); the summary follows once that moment has landed.
  const onFocus = useLocation().pathname.startsWith('/app/focus');
  const [ready, setReady] = useState(false);
  const key = summary?.endedAt;
  // the Focus page already told this ending in its scene: leaving Focus must not tell it twice
  // (kept for the tab, so a reload doesn't tell it again either)
  const toldOnFocus = useRef<number | null>(Number(sessionStorage.getItem('sl-told')) || null);
  if (onFocus && key && toldOnFocus.current !== key) {
    toldOnFocus.current = key;
    sessionStorage.setItem('sl-told', String(key));
  }
  const repeat = !onFocus && !!key && toldOnFocus.current === key;
  // sessions under the short-reward length are never celebrated
  const early = !!summary && summary.kind === 'focus' && !isCountedSession(summary);
  useEffect(() => {
    if (!onFocus && (repeat || early)) dismiss();
  }, [onFocus, repeat, early, dismiss]);
  useEffect(() => {
    if (!key) return setReady(false);
    if (!onFocus || reduced) return setReady(true);
    setReady(false);
    const t = window.setTimeout(() => setReady(true), 3400);
    return () => window.clearTimeout(t);
  }, [key, onFocus, reduced]);
  // the Focus page tells this ending inside its scene (see scene/Finale)
  if (!summary || summary.kind !== 'focus' || !ready || onFocus || repeat || early) return null;
  const min = summary.durationMs / 60000;
  const longNext = cycle >= settings.longEvery;
  const shortSession = min < ECONOMY.focus.shortMinutes;
  const goal = nextGoal(house, owned, wallet.points, wallet.studyMin);
  const name = companion.name || 'Your companion';

  return (
    <Modal open onClose={dismiss} title="Session complete" hero>
      <div className="flex flex-col items-center text-center">
        {/* stage: soft sunburst, the companion mid-hop, a single confetti puff */}
        {!onFocus && (
        <div className="relative -mx-6 mb-1 grid h-48 w-[calc(100%+3rem)] place-items-center overflow-hidden bg-[radial-gradient(60%_80%_at_50%_100%,#fff1c2_0%,#fff7e3_55%,transparent_100%)] dark:bg-[radial-gradient(60%_80%_at_50%_100%,#4b4330_0%,transparent_100%)]">
          <svg viewBox="-100 -100 200 200" className="absolute top-6 h-64 w-64 opacity-60 anim-pop" aria-hidden>
            {Array.from({ length: 12 }).map((_, i) => (
              <path key={i} d="M0 0 L-9 -96 L9 -96Z" fill="#ffe08a" opacity={0.5} transform={`rotate(${i * 30})`} />
            ))}
          </svg>
          {!reduced && (
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {Array.from({ length: 16 }).map((_, i) => {
                const a = (i / 16) * Math.PI * 2;
                return (
                  <span
                    key={i}
                    className="m-burst absolute left-1/2 top-[58%] h-2 w-2 rounded-[3px]"
                    style={{ background: CONFETTI[i % CONFETTI.length], ['--bx' as string]: `${Math.cos(a) * (90 + (i % 3) * 30)}px`, ['--by' as string]: `${Math.sin(a) * 70 - 20}px`, animationDelay: `${0.15 + (i % 4) * 0.04}s`, animationDuration: '1.1s' }}
                  />
                );
              })}
            </div>
          )}
          <svg viewBox="-30 -42 60 48" width={170} height={136} className="relative mt-6" aria-hidden>
            <ellipse cx={0} cy={2} rx={18} ry={4} fill="#5a4a2a" opacity={0.12} />
            <g className={reduced ? undefined : 'm-hop'} style={{ animationDelay: '.25s' }}>
              <Companion kind={companion.kind} mood="cheer" accessory={companion.accessory} coat={companion.coat} />
            </g>
          </svg>
        </div>
        )}

        <h3 className="sl-world-title text-[2.1rem]">You did it!</h3>
        <p className="mt-1 text-lead font-bold text-ink/80">
          {formatMinutes(min)} of focus{summary.label ? ` on “${summary.label}”` : ''}. {name} is proud of you.
        </p>

        <div className="mt-4 flex gap-2.5">
          <span className="anim-coin flex items-center gap-1.5 rounded-full bg-butter px-4 py-2 font-display text-lg font-semibold" style={{ animationDelay: '.45s' }}>
            <PointCoin size={22} /> +{summary.points}
          </span>
          {/* time that counts toward unlocks (replaced XP) */}
          <span className="anim-coin flex items-center gap-1.5 rounded-full bg-sage px-4 py-2 font-display text-lg font-semibold" style={{ animationDelay: '.6s' }} title="Hours studied unlock new pieces">
            <Hourglass size={18} /> +{Math.floor(min)} min
          </span>
        </div>
        {shortSession && <p className="mt-3 text-sm text-muted">Sessions of {ECONOMY.focus.shortMinutes}+ minutes earn Study Points. Every minute still counts toward your stats.</p>}
        {summary.points === 0 && !shortSession && <p className="mt-3 text-sm text-muted">You’ve reached today’s point limit — what a day! Your time still counts toward unlocks and stats. Rest is welcome.</p>}

        {/* Reflective: what this session means for your little world */}
        <div className="mt-5 w-full rounded-tile bg-card p-3.5 text-left shadow-[var(--sl-surface-ring)]">
          <p className="text-xs font-black uppercase tracking-wide text-muted">{goal.progress >= 1 ? 'Ready to build' : 'Growing toward'}</p>
          <p className="font-display text-lead font-semibold leading-tight">{goal.label}</p>
          <div className="mt-2 flex items-center gap-2">
            <ProgressBar value={goal.progress} tone="butter" label="Points toward your next goal" />
            <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold tabular-nums">
              <PointCoin size={14} /> {Math.min(wallet.points, goal.cost)}/{goal.cost}
            </span>
          </div>
          {settings.dailyGoalMin > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs font-bold text-muted">
                <span>Today</span>
                <span>
                  {formatMinutes(totals.todayMin)} / {formatMinutes(settings.dailyGoalMin)}
                </span>
              </div>
              <ProgressBar value={totals.todayMin / settings.dailyGoalMin} tone="sage" label="Daily goal progress" />
            </div>
          )}
        </div>

        {task && !task.completedAt && (
          <Button variant="leaf" className="mt-3" onClick={() => completeTask(task.id)}>
            Mark “{task.title}” as done
          </Button>
        )}

        <div className="mt-5 flex w-full flex-wrap justify-center gap-2">
          <Button
            size="lg"
            className="flex-1 rounded-full"
            onClick={() => {
              dismiss();
              startTimer(longNext ? 'long' : 'short');
            }}
          >
            <Coffee size={18} /> {longNext ? `${settings.longMin}` : `${settings.shortMin}`}-min break
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="flex-1 rounded-full"
            onClick={() => {
              dismiss();
              nav(goal.progress >= 1 ? goal.to : '/app');
            }}
          >
            <Hammer size={18} /> {goal.progress >= 1 ? 'Go build it' : 'Visit my land'}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted">Stretch, sip some water, look out a window.</p>
      </div>
    </Modal>
  );
}
