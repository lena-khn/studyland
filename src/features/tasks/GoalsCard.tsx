import { useMemo } from 'react';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { ProgressBar } from '@/components/ui';
import { cn, dayKey, formatMinutes, weekKey } from '@/lib/utils';
import { GrowingPlant } from '@/features/stats/GrowingPlant';
import { ECONOMY } from '@/game/config';

export function useFocusTotals() {
  const history = useTimer((s) => s.history);
  return useMemo(() => {
    const today = dayKey();
    const wk = weekKey();
    const focus = history.filter((h) => h.kind === 'focus');
    const todayMin = focus.filter((h) => dayKey(h.endedAt) === today).reduce((a, h) => a + h.durationMs / 60000, 0);
    const weekDays = new Set(focus.filter((h) => weekKey(h.endedAt) === wk).map((h) => dayKey(h.endedAt))).size;
    const sessionsToday = focus.filter((h) => dayKey(h.endedAt) === today).length;
    const breaksToday = history.filter((h) => h.kind === 'break' && dayKey(h.endedAt) === today).length;
    return { todayMin, weekDays, sessionsToday, breaksToday };
  }, [history]);
}

export function GoalsCard() {
  const goal = useSettings((s) => s.dailyGoalMin);
  const t = useFocusTotals();
  const todayPct = goal > 0 ? t.todayMin / goal : 0;
  const need = ECONOMY.weeklyBalance.daysRequired;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-[1.4rem] bg-bg2 p-3">
        <GrowingPlant value={todayPct} size={52} />
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display font-semibold">Today’s focus</span>
            <span className="text-sm font-bold text-muted">
              {formatMinutes(t.todayMin)} {goal > 0 && `/ ${formatMinutes(goal)}`}
            </span>
          </div>
          <ProgressBar value={todayPct} label="Daily focus goal" />
          <p className="mt-1 text-xs font-semibold text-muted">{todayPct >= 1 ? 'In full bloom today — lovely work.' : t.todayMin > 0 ? 'Growing nicely. A little progress is still progress.' : 'Ready to grow something wonderful?'}</p>
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between text-sm font-bold">
          <span className="font-display text-base font-semibold">Balanced week</span>
          <span className="text-muted">
            {t.weekDays}/{need} days
          </span>
        </div>
        <div className="flex gap-1.5" role="progressbar" aria-label="Days focused this week" aria-valuenow={Math.min(t.weekDays, need)} aria-valuemin={0} aria-valuemax={need}>
          {Array.from({ length: need }).map((_, i) => (
            <span
              key={i}
              aria-hidden
              className={cn('h-3.5 flex-1 rounded-full transition-colors duration-500', i < t.weekDays ? 'bg-brand shadow-[inset_0_-2px_0_var(--sl-green-edge)]' : 'bg-ink/[0.08]')}
            />
          ))}
        </div>
      </div>
      <p className="text-xs font-semibold text-muted">
        {t.sessionsToday} sessions and {t.breaksToday} breaks today. Breaks count too — rest is part of studying well.
      </p>
    </div>
  );
}
