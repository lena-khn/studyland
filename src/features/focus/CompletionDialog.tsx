import { useNavigate } from 'react-router-dom';
import { Coffee, Hammer } from 'lucide-react';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useSettings } from '@/stores/settings';
import { Button, Modal, ProgressBar } from '@/components/ui';
import { PointCoin, XpLeaf } from '@/components/brand';
import { formatMinutes } from '@/lib/utils';
import { completeTask, startTimer } from '@/features/engine';
import { useFocusTotals } from '@/features/tasks/GoalsCard';
import { Companion } from '@/assets/characters';
import { useGame } from '@/stores/game';
import { ECONOMY } from '@/game/config';

export function CompletionDialog() {
  const summary = useTimer((s) => s.summary);
  const dismiss = useTimer((s) => s.dismissSummary);
  const cycle = useTimer((s) => s.cycle);
  const task = usePlan((s) => s.tasks.find((t) => t.id === summary?.taskId));
  const settings = useSettings();
  const totals = useFocusTotals();
  const companion = useGame((s) => s.companion);
  const nav = useNavigate();
  if (!summary || summary.kind !== 'focus') return null;
  const min = summary.durationMs / 60000;
  const longNext = cycle >= settings.longEvery;
  const shortSession = min < ECONOMY.focus.shortMinutes;
  return (
    <Modal open onClose={dismiss} title="Session complete!">
      <div className="flex flex-col items-center gap-4 text-center">
        <svg viewBox="-30 -40 60 46" width={120} height={92} aria-hidden>
          <Companion kind={companion.kind} mood="happy" accessory={companion.accessory} />
        </svg>
        <p className="text-lg font-bold">
          You focused for {formatMinutes(min)}
          {summary.label ? ` on “${summary.label}”` : ''}.
        </p>
        <div className="flex gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-butter px-3 py-1.5 font-extrabold">
            <PointCoin /> +{summary.points}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-sage px-3 py-1.5 font-extrabold">
            <XpLeaf /> +{summary.xp} XP
          </span>
        </div>
        {shortSession && <p className="text-sm text-muted">Sessions of {ECONOMY.focus.shortMinutes}+ minutes earn Study Points. Every minute still counts toward your stats.</p>}
        {summary.points === 0 && !shortSession && <p className="text-sm text-muted">You’ve reached today’s point limit — that’s a great day! Your time still counts toward XP and stats. Rest is welcome.</p>}
        {settings.dailyGoalMin > 0 && (
          <div className="w-full">
            <div className="mb-1 flex justify-between text-sm font-bold">
              <span>Daily goal</span>
              <span>
                {formatMinutes(totals.todayMin)} / {formatMinutes(settings.dailyGoalMin)}
              </span>
            </div>
            <ProgressBar value={totals.todayMin / settings.dailyGoalMin} label="Daily goal progress" />
          </div>
        )}
        {task && !task.completedAt && (
          <Button variant="leaf" onClick={() => completeTask(task.id)}>
            Mark “{task.title}” as done
          </Button>
        )}
        <p className="text-sm text-muted">Suggested next: a {longNext ? `${settings.longMin}-minute long` : `${settings.shortMin}-minute`} break. Stretch, sip some water, look out a window.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              dismiss();
              startTimer(longNext ? 'long' : 'short');
            }}
          >
            <Coffee size={18} /> Start break
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              dismiss();
              nav('/app/build');
            }}
          >
            <Hammer size={18} /> Go build
          </Button>
        </div>
      </div>
    </Modal>
  );
}
