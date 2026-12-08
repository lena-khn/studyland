/**
 * The end of a session, told inside the scene instead of a dialog on top of it.
 *
 * The garden blooms (or the cake comes out, the painting is finished…), then
 * the earned Study Points and XP count up beside a coin that drops in with a
 * squash, and two quiet next steps appear in the dock. No card, no confetti
 * cannon: the scene is the celebration, this is the receipt.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { animate, motion } from 'motion/react';
import { Coffee, Hammer, Check, X } from 'lucide-react';
import { PointCoin, XpLeaf } from '@/components/brand';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useSettings } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { completeTask, startTimer } from '@/features/engine';
import { nextGoal } from '@/features/house/nextGoal';
import { ECONOMY } from '@/game/config';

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
      initial={reduced ? false : { y: -26, scaleX: 0.7, scaleY: 1.3, opacity: 0 }}
      animate={{ y: [null, 0, 0, 0], scaleX: [null, 1.28, 0.92, 1], scaleY: [null, 0.72, 1.08, 1], opacity: 1 }}
      transition={{ delay, duration: 0.7, times: [0, 0.45, 0.72, 1], ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  );
}

export function RewardTally({ ink, soft, done, reduced }: { ink: string; soft: string; done: string; reduced: boolean }) {
  const summary = useTimer((s) => s.summary);
  const game = useGame();
  if (!summary) return null;
  const goal = nextGoal(game.house, game.owned, game.wallet.points, game.wallet.xp);
  const min = summary.durationMs / 60000;
  const note =
    min < ECONOMY.focus.shortMinutes
      ? `Sessions of ${ECONOMY.focus.shortMinutes}+ minutes earn Study Points`
      : summary.points === 0
        ? 'Today’s points are all collected. This time still counts'
        : `${Math.min(game.wallet.points, goal.cost)} of ${goal.cost} toward ${goal.label.replace(/^an? /i, '').toLowerCase()}`;
  return (
    <div className="flex flex-col items-center gap-2" style={{ color: ink }}>
      <div className="flex items-center gap-5 font-display text-[22px] font-semibold">
        <span className="flex items-center gap-2" aria-label={`${summary.points} Study Points earned`}>
          <Drop delay={1.4} reduced={reduced}>
            <PointCoin size={26} />
          </Drop>
          <span>
            +<CountUp to={summary.points} delay={1.55} reduced={reduced} />
          </span>
        </span>
        <span className="flex items-center gap-2" aria-label={`${summary.xp} XP earned`}>
          <Drop delay={1.75} reduced={reduced}>
            <XpLeaf size={22} />
          </Drop>
          <span>
            +<CountUp to={summary.xp} delay={1.9} reduced={reduced} /> <span className="text-[15px] font-medium" style={{ color: soft }}>XP</span>
          </span>
        </span>
      </div>
      <motion.p className="text-[14.5px] font-medium" style={{ color: soft }} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.4, duration: 0.6 }}>
        {done} · {note}
      </motion.p>
    </div>
  );
}

/** What next: a break first (never "keep going"), or go spend the points. */
export function FinaleActions({ night, reduced }: { night: boolean; reduced: boolean }) {
  const summary = useTimer((s) => s.summary);
  const dismiss = useTimer((s) => s.dismissSummary);
  const cycle = useTimer((s) => s.cycle);
  const settings = useSettings();
  const task = usePlan((s) => s.tasks.find((t) => t.id === summary?.taskId));
  const game = useGame();
  const nav = useNavigate();
  const goal = nextGoal(game.house, game.owned, game.wallet.points, game.wallet.xp);
  const longNext = cycle >= settings.longEvery;
  const quiet = 'fx-bar flex h-12 items-center gap-2 rounded-full px-4 text-[14px] font-semibold';
  return (
    <motion.div className="flex flex-wrap items-center justify-center gap-2.5" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6, type: 'spring', stiffness: 300, damping: 26 }}>
      {task && !task.completedAt && (
        <button className={quiet} onClick={() => completeTask(task.id)}>
          <Check size={17} /> Mark “{task.title.length > 22 ? `${task.title.slice(0, 21)}…` : task.title}” done
        </button>
      )}
      <motion.button
        whileHover={{ y: -2, scale: 1.02 }}
        whileTap={{ scale: 0.95 }}
        className="flex h-[60px] items-center gap-2.5 rounded-full px-7 text-[16px] font-semibold shadow-[0_14px_30px_-14px_rgba(30,40,34,.55)]"
        style={{ background: night ? '#e9dfc7' : '#33473b', color: night ? '#262233' : '#f8f3e8' }}
        onClick={() => {
          dismiss();
          startTimer(longNext ? 'long' : 'short');
        }}
      >
        <Coffee size={19} /> {longNext ? settings.longMin : settings.shortMin}-minute break
      </motion.button>
      <button
        className={quiet}
        onClick={() => {
          dismiss();
          nav(goal.progress >= 1 ? goal.to : '/app');
        }}
      >
        <Hammer size={16} /> {goal.progress >= 1 ? 'Go build it' : 'My Land'}
      </button>
      <button className="fx-bar grid h-12 w-12 place-items-center rounded-full" aria-label="Close and stay here" title="Close" onClick={dismiss}>
        <X size={17} />
      </button>
    </motion.div>
  );
}
