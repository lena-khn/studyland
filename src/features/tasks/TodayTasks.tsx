import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { usePlan } from '@/stores/plan';
import { completeTask } from '@/features/engine';
import { dayKey, cn } from '@/lib/utils';
import { Input, Pill } from '@/components/ui';
import { SproutPot } from '@/components/illustrations';

/** Round, squishy checkbox: a mint bubble with a leafy tick when done. */
export function TaskCheck({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      onClick={onToggle}
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Reopen ${label}` : `Complete ${label}`}
      className={cn(
        'grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-200',
        done
          ? 'anim-pop bg-brand text-[#1f3a2b] shadow-[0_3px_0_0_var(--sl-green-edge)]'
          : 'bg-card2 shadow-[inset_0_0_0_2px_var(--sl-border),0_2px_0_0_var(--sl-border)] hover:scale-110 hover:shadow-[inset_0_0_0_2px_var(--sl-green),0_2px_0_0_var(--sl-border)]',
      )}
    >
      {done && (
        <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden>
          <path d="M3 8.5 l3 3 7 -7" stroke="currentColor" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

export function TodayTasks({ limit = 6 }: { limit?: number }) {
  const tasks = usePlan((s) => s.tasks);
  const subjects = usePlan((s) => s.subjects);
  const addTask = usePlan((s) => s.addTask);
  const reopen = usePlan((s) => s.reopenTask);
  const [title, setTitle] = useState('');
  const today = dayKey();
  const list = useMemo(
    () =>
      tasks
        .filter((t) => !t.archived && (t.due === null || t.due <= today) && (!t.completedAt || dayKey(t.completedAt) === today))
        .sort((a, b) => Number(!!a.completedAt) - Number(!!b.completedAt) || a.priority - b.priority || a.order - b.order)
        .slice(0, limit),
    [tasks, today, limit],
  );
  return (
    <div>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          addTask({ title, due: today });
          setTitle('');
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a little task for today…" aria-label="New task" maxLength={200} className="py-2" />
        <button
          type="submit"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-[#1f3a2b] shadow-[0_4px_0_0_var(--sl-green-edge)] transition-all hover:-translate-y-[1px] hover:rotate-6 active:translate-y-[3px] active:shadow-[0_1px_0_0_var(--sl-green-edge)]"
          aria-label="Add task"
        >
          <Plus size={20} strokeWidth={3} />
        </button>
      </form>
      {list.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[1.4rem] bg-bg2 p-4">
          <SproutPot size={56} />
          <p className="text-sm text-muted">
            <span className="block font-display text-base font-semibold text-ink">A clear little garden bed.</span>
            Add one small thing, or simply enjoy a focus session.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {list.map((t) => {
            const sub = subjects.find((s) => s.id === t.subjectId);
            return (
              <li key={t.id} className="flex items-center gap-2.5 rounded-2xl px-2 py-1.5 transition-all duration-200 hover:translate-x-0.5 hover:bg-bg2">
                <TaskCheck done={!!t.completedAt} label={t.title} onToggle={() => (t.completedAt ? reopen(t.id) : completeTask(t.id))} />
                <span className={cn('min-w-0 flex-1 truncate font-bold', t.completedAt && 'text-muted line-through decoration-2')}>{t.title}</span>
                {sub && (
                  <Pill className="shrink-0" tone="neutral">
                    <span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />
                    {sub.name}
                  </Pill>
                )}
                {t.priority === 1 && !t.completedAt && (
                  <Pill tone="pink" className="shrink-0">
                    <span aria-hidden>!</span>
                    <span className="sr-only">High priority</span>
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Link to="/app/planner" className="group mt-2 flex items-center justify-end gap-1 text-sm font-extrabold text-leaf">
        Open planner <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  );
}
