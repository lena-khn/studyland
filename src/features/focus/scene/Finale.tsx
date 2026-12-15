/**
 * The end of a session, told inside the scene instead of a dialog on top of it.
 *
 * The piece finishes (the garden blooms, the soup is served…) and your
 * companion cheers. Under the title, a paper tag receives the earned Study
 * Points and study time: a coin drops in with a squash and the numbers count up. The
 * next steps are the landing's own comic buttons. The scene is the
 * celebration, this is the receipt.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { animate, motion } from 'motion/react';
import { Coffee, Hammer, Check, Hourglass, Play, X } from 'lucide-react';
import { PointCoin } from '@/components/brand';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useSettings } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { completeTask, startTimer } from '@/features/engine';
import { nextGoal } from '@/features/house/nextGoal';
import { ECONOMY } from '@/game/config';
import { Button } from '@/components/ui';

function CountUp({ to, delay, reduced }: { to: number; delay: number; reduced: boolean }) {
  const [n, setN] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) return setN(to);
    const c = animate(0, to, { duration: 1.1, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to, delay, reduced]);
  return <span className="tabular-nums">{n}</span>;
}

/** A coin (or leaf) that drops in, squashes on landing and settles. */
function Drop({ children, delay, reduced }: { children: React.ReactNode; delay: number; reduced: boolean }) {
  return (
    <motion.span
      className="inline-grid place-items-center"
      initial={reduced ? false : { y: -40, scaleX: 0.7, scaleY: 1.3, opacity: 0, rotate: -30 }}
      animate={{ y: [null, 0, 0, 0], scaleX: [null, 1.3, 0.9, 1], scaleY: [null, 0.7, 1.1, 1], opacity: 1, rotate: 0 }}
      transition={{ delay, duration: 0.7, times: [0, 0.45, 0.72, 1], ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  );
}

export function RewardTally({ done, reduced, night }: { done: string; reduced: boolean; night: boolean }) {
  const summary = useTimer((s) => s.summary);
  const game = useGame();
  if (!summary) return null;
  const goal = nextGoal(game.house, game.owned, game.wallet.points, game.wallet.studyMin);
  const min = summary.durationMs / 60000;
  const note =
    min < ECONOMY.focus.shortMinutes
      ? `Sessions of ${ECONOMY.focus.shortMinutes}+ minutes earn Study Points`
      : summary.points === 0
        ? 'Today’s points are all collected. This time still counts'
        : goal.progress >= 1
          ? `Ready to build: ${goal.label.replace(/^an? /i, '').toLowerCase()}`
          : `${Math.min(game.wallet.points, goal.cost)} of ${goal.cost} toward ${goal.label.replace(/^an? /i, '').toLowerCase()}`;
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div
        className="sl-sticker gap-4 px-5 py-2 text-[1.3rem]"
        initial={reduced ? false : { scale: 0.4, rotate: -8, opacity: 0 }}
        animate={{ scale: 1, rotate: -2, opacity: 1 }}
        transition={{ delay: 1.2, type: 'spring', stiffness: 380, damping: 14 }}
      >
        <span className="flex items-center gap-2" aria-label={`${summary.points} Study Points earned`}>
          <Drop delay={1.45} reduced={reduced}>
            <PointCoin size={30} />
          </Drop>
          <span>
            +<CountUp to={summary.points} delay={1.6} reduced={reduced} />
          </span>
        </span>
        <span className="h-6 w-[2.5px] rounded-full bg-[#1d2a24] opacity-20" aria-hidden />
        {/* time that counts toward unlocks (replaced XP) */}
        <span className="flex items-center gap-2" aria-label={`${Math.floor(min)} minutes toward unlocks`}>
          <Drop delay={1.8} reduced={reduced}>
            <Hourglass size={24} strokeWidth={2.4} />
          </Drop>
          <span>
            +<CountUp to={Math.floor(min)} delay={1.95} reduced={reduced} /> <span className="text-[0.95rem]">min</span>
          </span>
        </span>
      </motion.div>
      <motion.p className={`fw-lede text-center ${night ? 'is-night' : ''}`} initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.4, duration: 0.6 }}>
        {done}. {note}
      </motion.p>
    </div>
  );
}

/** What next: a break first (never "keep going"), or go spend the points. */
export function FinaleActions({ reduced, early = false }: { reduced: boolean; early?: boolean }) {
  const summary = useTimer((s) => s.summary);
  const dismiss = useTimer((s) => s.dismissSummary);
  const cycle = useTimer((s) => s.cycle);
  const settings = useSettings();
  const task = usePlan((s) => s.tasks.find((t) => t.id === summary?.taskId));
  const game = useGame();
  const nav = useNavigate();
  const goal = nextGoal(game.house, game.owned, game.wallet.points, game.wallet.studyMin);
  const longNext = cycle >= settings.longEvery;
  if (early)
    return (
      <motion.div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5" initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4 }}>
        <Button
          size="lg"
          onClick={() => {
            dismiss();
            startTimer('focus');
          }}
        >
          <Play size={18} /> Start again
        </Button>
        <Button variant="secondary" onClick={dismiss}>
          Not now
        </Button>
      </motion.div>
    );
  return (
    <motion.div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5" initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6, type: 'spring', stiffness: 300, damping: 22 }}>
      {task && !task.completedAt && (
        <Button variant="secondary" onClick={() => completeTask(task.id)}>
          <Check size={17} /> Mark “{task.title.length > 22 ? `${task.title.slice(0, 21)}…` : task.title}” done
        </Button>
      )}
      <Button
        size="lg"
        onClick={() => {
          dismiss();
          startTimer(longNext ? 'long' : 'short');
        }}
      >
        <Coffee size={19} /> {longNext ? settings.longMin : settings.shortMin}-minute break
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          dismiss();
          nav(goal.progress >= 1 ? goal.to : '/app');
        }}
      >
        <Hammer size={17} /> {goal.progress >= 1 ? 'Go build it' : 'My Land'}
      </Button>
      <button className="sl-glass-bar grid h-11 w-11 place-items-center rounded-[0.85rem] text-ink/75 hover:text-ink" aria-label="Close and stay here" title="Close" onClick={dismiss}>
        <X size={18} />
      </button>
    </motion.div>
  );
}
