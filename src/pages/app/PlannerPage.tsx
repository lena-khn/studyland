import { useMemo, useState } from 'react';
import { addDays, addMonths, differenceInCalendarDays, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { Archive, ChevronDown, ChevronLeft, ChevronRight, GripVertical, NotebookPen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { occursOn, usePlan, type CalEvent, type EventType, type Priority, type Recurrence, type Task } from '@/stores/plan';
import { completeTask } from '@/features/engine';
import { TaskCheck } from '@/features/tasks/TodayTasks';
import { GoalsCard } from '@/features/tasks/GoalsCard';
import { Button, Card, Confirm, EmptyState, Input, Modal, PageHeader, Pill, SectionTitle, Select, Tabs, Textarea } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { NotebookPage, NotebookTabs, Washi } from '@/features/planner/NotebookTabs';
import { cn, dayKey } from '@/lib/utils';
import { cleanText } from '@/lib/sanitize';

type Tab = 'tasks' | 'day' | 'week' | 'month' | 'subjects' | 'exams' | 'notes';
type TaskView = 'today' | 'upcoming' | 'all' | 'completed' | 'overdue' | 'subject';
const PRIO: Record<Priority, { label: string; tone: 'pink' | 'butter' | 'neutral' }> = { 1: { label: 'High', tone: 'pink' }, 2: { label: 'Medium', tone: 'butter' }, 3: { label: 'Low', tone: 'neutral' } };
const EVENT_COLORS: Record<EventType, string> = { exam: 'var(--sl-pink)', assignment: 'var(--sl-yellow)', personal: 'var(--sl-lavender)', study: 'var(--sl-mint)' };

export default function PlannerPage() {
  const [tab, setTab] = useState<Tab>('tasks');
  const [day, setDay] = useState(dayKey());
  return (
    <div className="mx-auto flex max-w-6xl flex-col">
      <PageHeader mascot={{ who: 'panda', prop: 'clipboard' }} art={<NavIcon name="planner" size={40} />} title="Planner" subtitle="Plan gently. Deadlines are little reminders, not pressure." />
      <NotebookTabs
        label="Planner sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'tasks', label: 'Tasks', tint: 'var(--sl-green)' },
          { id: 'day', label: 'Day', tint: 'var(--sl-sky-strong)' },
          { id: 'week', label: 'Week', tint: 'var(--sl-sky-strong)' },
          { id: 'month', label: 'Month', tint: 'var(--sl-sky-strong)' },
          { id: 'exams', label: 'Exams', tint: 'var(--sl-pink-strong)' },
          { id: 'subjects', label: 'Subjects', tint: 'var(--sl-yellow-strong)' },
          { id: 'notes', label: 'Notes', tint: 'var(--sl-lav-strong)' },
        ]}
      />
      <div className="-mt-px flex flex-col gap-5">
      {tab === 'tasks' && <TasksTab />}
      {(tab === 'day' || tab === 'week' || tab === 'month') && <CalendarTab mode={tab} day={day} setDay={setDay} onOpenDay={(d) => { setDay(d); setTab('day'); }} />}
      {tab === 'subjects' && <SubjectsTab />}
      {tab === 'exams' && <ExamsTab />}
      {tab === 'notes' && <NotesTab />}
      </div>
    </div>
  );
}

/* ───────────────────────── Tasks ───────────────────────── */
function TasksTab() {
  const tasks = usePlan((s) => s.tasks);
  const subjects = usePlan((s) => s.subjects);
  const reorder = usePlan((s) => s.reorder);
  const reopen = usePlan((s) => s.reopenTask);
  const archive = usePlan((s) => s.archiveCompleted);
  const [view, setView] = useState<TaskView>('today');
  const [q, setQ] = useState('');
  const [prio, setPrio] = useState<'all' | Priority>('all');
  const [subj, setSubj] = useState<string>('all');
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const today = dayKey();

  const list = useMemo(() => {
    let l = tasks.filter((t) => !t.archived || view === 'completed');
    if (view === 'today') l = l.filter((t) => !t.completedAt && (t.due === null || t.due <= today));
    if (view === 'upcoming') l = l.filter((t) => !t.completedAt && t.due !== null && t.due > today);
    if (view === 'all') l = l.filter((t) => !t.completedAt);
    if (view === 'completed') l = l.filter((t) => t.completedAt);
    if (view === 'overdue') l = l.filter((t) => !t.completedAt && t.due !== null && t.due < today);
    if (q) l = l.filter((t) => (t.title + ' ' + t.description).toLowerCase().includes(q.toLowerCase()));
    if (prio !== 'all') l = l.filter((t) => t.priority === prio);
    if (subj !== 'all') l = l.filter((t) => (subj === 'none' ? !t.subjectId : t.subjectId === subj));
    return l.sort((a, b) => (view === 'completed' ? (b.completedAt ?? 0) - (a.completedAt ?? 0) : a.order - b.order));
  }, [tasks, view, q, prio, subj, today]);

  const groups = view === 'subject' ? [...subjects.map((s) => ({ id: s.id, name: s.name, color: s.color })), { id: null, name: 'No subject', color: '#e7e0d8' }] : null;

  const onDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = list.map((t) => t.id).filter((id) => id !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    reorder(ids);
    setDragId(null);
  };
  const moveBy = (id: string, delta: number) => {
    const ids = list.map((t) => t.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorder(ids);
  };

  const row = (t: Task) => {
    const sub = subjects.find((s) => s.id === t.subjectId);
    const overdue = !t.completedAt && t.due && t.due < today;
    const doneSubs = t.subtasks.filter((s) => s.done).length;
    return (
      <li
        key={t.id}
        draggable={view !== 'completed'}
        onDragStart={() => setDragId(t.id)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => onDrop(t.id)}
        onKeyDown={(e) => {
          if (e.altKey && e.key === 'ArrowUp') moveBy(t.id, -1);
          if (e.altKey && e.key === 'ArrowDown') moveBy(t.id, 1);
        }}
        className={cn('sl-surface group flex items-center gap-3 rounded-tile px-3 py-2.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift', dragId === t.id && 'rotate-1 opacity-50')}
      >
        {view !== 'completed' && <GripVertical size={16} className="shrink-0 cursor-grab text-muted/60 transition-colors group-hover:text-muted" aria-hidden />}
        <TaskCheck done={!!t.completedAt} label={t.title} onToggle={() => (t.completedAt ? reopen(t.id) : completeTask(t.id))} />
        <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(t)} aria-label={`Edit ${t.title}. Alt+arrow keys to reorder.`}>
          <span className={cn('block truncate font-bold', t.completedAt && 'text-muted line-through decoration-2')}>{t.title}</span>
          <span className="mt-0.5 flex flex-wrap gap-1.5 text-xs font-semibold text-muted">
            {t.due && <span className={cn(overdue && 'rounded-full bg-butter px-1.5 font-bold text-ink')}>{overdue ? 'Was due' : 'Due'} {format(parseISO(t.due), 'EEE, MMM d')}</span>}
            {t.estimateMin && <span>· ~{t.estimateMin} min</span>}
            {t.subtasks.length > 0 && (
              <span>
                · {doneSubs}/{t.subtasks.length} steps
              </span>
            )}
            {t.recurrence !== 'none' && <span>· repeats {t.recurrence}</span>}
          </span>
        </button>
        {sub && (
          <Pill>
            <span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />
            {sub.name}
          </Pill>
        )}
        <Pill tone={PRIO[t.priority].tone}>{PRIO[t.priority].label}</Pill>
      </li>
    );
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <div className="flex flex-col gap-3">
        <Card className="flex flex-wrap items-center gap-2.5 rounded-tl-none p-4">
          <Tabs
            label="Task view"
            value={view}
            onChange={setView}
            tabs={[
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'all', label: 'All' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'completed', label: 'Completed' },
              { id: 'subject', label: 'By subject' },
            ]}
          />
          <Button size="sm" className="ml-auto" onClick={() => setEditing('new')}>
            <Plus size={16} /> New task
          </Button>
          <div className="flex w-full flex-wrap gap-2">
            <label className="relative min-w-40 flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="py-2 pl-8" />
            </label>
            <Select aria-label="Filter by priority" value={String(prio)} onChange={(e) => setPrio(e.target.value === 'all' ? 'all' : (Number(e.target.value) as Priority))} className="w-auto py-2 pr-9">
              <option value="all">Any priority</option>
              <option value="1">High</option>
              <option value="2">Medium</option>
              <option value="3">Low</option>
            </Select>
            <Select aria-label="Filter by subject" value={subj} onChange={(e) => setSubj(e.target.value)} className="w-auto py-2 pr-9">
              <option value="all">Any subject</option>
              <option value="none">No subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            {view === 'completed' && (
              <Button size="sm" variant="secondary" onClick={archive}>
                <Archive size={14} /> Archive completed
              </Button>
            )}
          </div>
        </Card>
        {list.length === 0 ? (
          <EmptyState title={view === 'overdue' ? 'Nothing overdue' : 'A fresh, empty page'} body={view === 'overdue' ? 'You’re all caught up. Nice!' : 'Add a task — small steps count.'} action={<Button onClick={() => setEditing('new')}>Add a task</Button>} />
        ) : groups ? (
          groups.map((g) => {
            const items = list.filter((t) => t.subjectId === g.id && !t.completedAt);
            if (!items.length) return null;
            return (
              <section key={g.id ?? 'none'}>
                <h3 className="mb-2 flex items-center gap-2 px-1">
                  <span className="h-3.5 w-3.5 rounded-full ring-2 ring-white" style={{ background: g.color }} />
                  {g.name}
                </h3>
                <ul className="flex flex-col gap-2">{items.map(row)}</ul>
              </section>
            );
          })
        ) : (
          <ul className="flex flex-col gap-2">{list.map(row)}</ul>
        )}
        <p className="sl-caption">Drag tasks (or use Alt + ↑/↓) to reorder. Each task earns Study Points once, even if you reopen it.</p>
      </div>
      <aside className="flex flex-col gap-4">
        <Card className="relative">
          <Washi color="var(--sl-mint)" />
          <SectionTitle icon={<NavIcon name="focus" size={26} />}>Focus goals</SectionTitle>
          <GoalsCard />
        </Card>
      </aside>
      {editing && <TaskEditor task={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TaskEditor({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const subjects = usePlan((s) => s.subjects);
  const addTask = usePlan((s) => s.addTask);
  const updateTask = usePlan((s) => s.updateTask);
  const deleteTask = usePlan((s) => s.deleteTask);
  const [d, setD] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    due: task?.due ?? '',
    priority: task?.priority ?? (2 as Priority),
    subjectId: task?.subjectId ?? '',
    estimateMin: task?.estimateMin ?? '',
    recurrence: task?.recurrence ?? ('none' as Recurrence),
    subtasks: task?.subtasks ?? [],
  });
  const [newSub, setNewSub] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const extras = [d.description, d.subjectId, d.estimateMin !== '' ? 1 : '', d.recurrence !== 'none' ? 1 : '', d.subtasks.length ? 1 : ''].filter(Boolean).length;
  const [more, setMore] = useState(() => extras > 0);
  const save = () => {
    const title = cleanText(d.title, 200);
    if (!title) return;
    const patch = {
      title,
      description: cleanText(d.description, 2000),
      due: d.due || null,
      priority: d.priority,
      subjectId: d.subjectId || null,
      estimateMin: d.estimateMin === '' ? null : Math.max(1, Math.min(600, Number(d.estimateMin))),
      recurrence: d.recurrence,
      subtasks: d.subtasks,
    };
    if (task) updateTask(task.id, patch);
    else addTask(patch);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      footer={
        <>
          {task && (
            <Button variant="ghost" onClick={() => setConfirmDel(true)} className="mr-auto text-danger">
              <Trash2 size={16} /> Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!d.title.trim()}>
            Save
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => (e.preventDefault(), save())}>
        {/* The essentials first: what, when, how important. Everything else waits behind "More details". */}
        <label className="sr-only" htmlFor="task-title">
          Title
        </label>
        <Input id="task-title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={200} autoFocus required placeholder="What would you like to do?" className="h-[3.25rem] font-display text-lead font-semibold" />
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <label className="text-label font-bold text-muted">
            Deadline
            <Input type="date" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} className="mt-1 py-2" />
          </label>
          <fieldset>
            <legend className="mb-1 text-label font-bold text-muted">Priority</legend>
            <div className="flex h-11 rounded-control bg-ink/[0.05] p-1" role="radiogroup" aria-label="Priority">
              {([
                [1, 'High'],
                [2, 'Medium'],
                [3, 'Low'],
              ] as const).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={d.priority === v} onClick={() => setD({ ...d, priority: v as Priority })} className={cn('rounded-[0.7rem] px-3 text-sm font-extrabold transition-colors duration-150', d.priority === v ? 'bg-card text-ink shadow-[0_1px_3px_rgba(57,71,62,.2)]' : 'text-muted hover:text-ink')}>
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-fit items-center gap-1 rounded-full py-1 pr-2 text-sm font-extrabold text-accent hover:underline">
          <ChevronDown size={16} className={cn('transition-transform duration-200', more && 'rotate-180')} /> {more ? 'Fewer details' : 'More details'}
          {!more && extras > 0 && <span className="ml-1 rounded-full bg-accent-soft px-1.5 text-[11px] text-accent-ink">{extras}</span>}
        </button>
        {more && (
        <div className="anim-rise flex flex-col gap-3">
        <label className="text-sm font-bold">
          Notes
          <Textarea value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={2000} className="mt-1 min-h-20" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-bold">
            Subject
            <Select value={d.subjectId} onChange={(e) => setD({ ...d, subjectId: e.target.value })} className="mt-1">
              <option value="">None</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="text-sm font-bold">
            Focus estimate (min)
            <Input type="number" min={1} max={600} value={d.estimateMin} onChange={(e) => setD({ ...d, estimateMin: e.target.value as unknown as number })} className="mt-1" />
          </label>
          <label className="col-span-2 text-sm font-bold">
            Repeat
            <Select value={d.recurrence} onChange={(e) => setD({ ...d, recurrence: e.target.value as Recurrence })} className="mt-1">
              <option value="none">Doesn’t repeat</option>
              <option value="daily">Every day</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Every week</option>
            </Select>
          </label>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-bold">Steps</legend>
          <ul className="flex flex-col gap-1">
            {d.subtasks.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <TaskCheck done={s.done} label={s.title} onToggle={() => setD({ ...d, subtasks: d.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
                <span className={cn('flex-1 text-sm', s.done && 'text-muted line-through')}>{s.title}</span>
                <button type="button" onClick={() => setD({ ...d, subtasks: d.subtasks.filter((x) => x.id !== s.id) })} className="text-muted hover:text-danger" aria-label={`Remove step ${s.title}`}>
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <Input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Add a step" aria-label="New step" maxLength={120} className="py-2" onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (newSub.trim()) setD({ ...d, subtasks: [...d.subtasks, { id: crypto.randomUUID(), title: cleanText(newSub, 120), done: false }] });
                setNewSub('');
              }
            }} />
            <Button type="button" variant="secondary" size="sm" onClick={() => {
              if (newSub.trim()) setD({ ...d, subtasks: [...d.subtasks, { id: crypto.randomUUID(), title: cleanText(newSub, 120), done: false }] });
              setNewSub('');
            }}>
              Add
            </Button>
          </div>
        </fieldset>
        </div>
        )}
      </form>
      <Confirm open={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={() => { if (task) deleteTask(task.id); onClose(); }} title="Delete this task?" body="This can’t be undone." confirmLabel="Delete" danger />
    </Modal>
  );
}

/* ───────────────────────── Calendar ───────────────────────── */
function CalendarTab({ mode, day, setDay, onOpenDay }: { mode: 'day' | 'week' | 'month'; day: string; setDay: (d: string) => void; onOpenDay: (d: string) => void }) {
  const events = usePlan((s) => s.events);
  const tasks = usePlan((s) => s.tasks);
  const updateEvent = usePlan((s) => s.updateEvent);
  const toggleDone = usePlan((s) => s.toggleEventDone);
  const [edit, setEdit] = useState<CalEvent | { date: string; start?: string } | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const d = parseISO(day);
  const shift = (n: number) => setDay(dayKey(mode === 'day' ? addDays(d, n) : mode === 'week' ? addDays(d, 7 * n) : addMonths(d, n)));
  const eventsOn = (k: string) => events.filter((e) => occursOn(e, k)).sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'));
  const tasksOn = (k: string) => tasks.filter((t) => t.due === k && !t.archived);
  const dropOn = (k: string, start?: string) => {
    if (!drag) return;
    const ev = events.find((e) => e.id === drag);
    if (ev) updateEvent(ev.id, { date: k, ...(start ? { start, end: ev.end && ev.start ? shiftTime(ev.end, ev.start, start) : null } : {}) });
    setDrag(null);
  };

  const Chip = ({ e, k }: { e: CalEvent; k: string }) => (
    <div
      draggable
      onDragStart={() => setDrag(e.id)}
      className="flex cursor-grab items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-bold text-ink shadow-[0_2px_0_rgba(57,71,62,.08)] transition-transform hover:-translate-y-0.5 hover:-rotate-1"
      style={{ background: EVENT_COLORS[e.type] }}
    >
      {e.type === 'study' && (
        <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--sl-green-edge)]" checked={e.doneDates.includes(k)} onChange={() => toggleDone(e.id, k)} aria-label={`Mark ${e.title} done`} onClick={(ev) => ev.stopPropagation()} />
      )}
      <button className="min-w-0 flex-1 truncate text-left" onClick={() => setEdit(e)}>
        {e.start && <span className="opacity-70">{e.start} </span>}
        {e.title}
      </button>
    </div>
  );

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="icon" onClick={() => shift(-1)} aria-label="Previous">
        <ChevronLeft size={18} />
      </Button>
      <h2 className="min-w-48 text-center text-xl md:text-2xl">
        {mode === 'day' ? format(d, 'EEEE, MMMM d') : mode === 'week' ? `Week of ${format(startOfWeek(d, { weekStartsOn: 1 }), 'MMM d')}` : format(d, 'MMMM yyyy')}
      </h2>
      <Button variant="secondary" size="icon" onClick={() => shift(1)} aria-label="Next">
        <ChevronRight size={18} />
      </Button>
      <Button size="sm" variant="leaf" onClick={() => setDay(dayKey())}>
        Today
      </Button>
      <Button size="sm" className="ml-auto" onClick={() => setEdit({ date: day })}>
        <Plus size={16} /> Add event
      </Button>
    </div>
  );

  return (
    <NotebookPage className="flex flex-col gap-4 rounded-tl-none">
      {header}
      {mode === 'day' && (
        <div className="grid gap-4 md:grid-cols-[1fr_260px]">
          <ol className="flex flex-col">
            {Array.from({ length: 18 }).map((_, i) => {
              const h = `${String(i + 6).padStart(2, '0')}:00`;
              const evs = eventsOn(day).filter((e) => e.start?.slice(0, 2) === h.slice(0, 2));
              return (
                <li key={h} className="flex min-h-12 gap-3 border-t-2 border-dashed border-line/80 py-1.5" onDragOver={(e) => e.preventDefault()} onDrop={() => dropOn(day, h)}>
                  <button className="w-12 shrink-0 text-right text-xs font-bold text-muted hover:text-ink" onClick={() => setEdit({ date: day, start: h })} aria-label={`Add event at ${h}`}>
                    {h}
                  </button>
                  <div className="flex flex-1 flex-col gap-1">
                    {evs.map((e) => (
                      <Chip key={e.id} e={e} k={day} />
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-col gap-3 self-start rounded-card bg-bg2 p-4">
            <h3 className="text-base">All day</h3>
            {eventsOn(day).filter((e) => !e.start).map((e) => (
              <Chip key={e.id} e={e} k={day} />
            ))}
            <h3 className="text-base">Tasks due</h3>
            {tasksOn(day).length ? (
              tasksOn(day).map((t) => (
                <div key={t.id} className="flex items-center gap-2 text-sm">
                  <TaskCheck done={!!t.completedAt} label={t.title} onToggle={() => (t.completedAt ? usePlan.getState().reopenTask(t.id) : completeTask(t.id))} />
                  <span className={cn(t.completedAt && 'text-muted line-through')}>{t.title}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">Nothing due — a breezy day.</p>
            )}
          </div>
        </div>
      )}
      {mode === 'week' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => {
            const k = dayKey(addDays(startOfWeek(d, { weekStartsOn: 1 }), i));
            return (
              <div key={k} className={cn('flex min-h-40 flex-col gap-1 rounded-tile bg-bg2 p-2 transition-shadow', k === dayKey() && 'bg-mint/60 ring-2 ring-brand')} onDragOver={(e) => e.preventDefault()} onDrop={() => dropOn(k)}>
                <button className="rounded-lg px-1 text-left font-display text-sm font-semibold hover:text-leaf" onClick={() => onOpenDay(k)}>
                  {format(parseISO(k), 'EEE d')}
                </button>
                {eventsOn(k).map((e) => (
                  <Chip key={e.id} e={e} k={k} />
                ))}
                {tasksOn(k).map((t) => (
                  <span key={t.id} className={cn('truncate rounded-xl bg-card px-2 py-1 text-xs font-bold', t.completedAt && 'line-through opacity-60')}>
                    ✓ {t.title}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {mode === 'month' && (
        <div>
          <div className="mb-1.5 grid grid-cols-7 text-center text-xs font-extrabold uppercase tracking-wide text-muted">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {(() => {
              const start = startOfWeek(startOfMonth(d), { weekStartsOn: 1 });
              const end = endOfWeek(endOfMonth(d), { weekStartsOn: 1 });
              const cells = [];
              for (let x = start; x <= end; x = addDays(x, 1)) {
                const k = dayKey(x);
                const evs = eventsOn(k);
                const ts = tasksOn(k);
                cells.push(
                  <button
                    key={k}
                    onClick={() => onOpenDay(k)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => dropOn(k)}
                    className={cn('flex min-h-20 flex-col items-start gap-0.5 rounded-control p-1.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft', isSameMonth(x, d) ? 'bg-bg2' : 'bg-transparent opacity-40', k === dayKey() && 'bg-mint/70 ring-2 ring-brand')}
                    aria-label={`${format(x, 'MMMM d')}: ${evs.length} events, ${ts.length} tasks`}
                  >
                    <span className={cn('grid h-6 min-w-6 place-items-center rounded-full px-1 text-xs font-extrabold', k === dayKey() && 'bg-brand text-[#1f3a2b]')}>{format(x, 'd')}</span>
                    {evs.slice(0, 2).map((e) => (
                      <span key={e.id} draggable onDragStart={(ev) => { ev.stopPropagation(); setDrag(e.id); }} className="w-full truncate rounded-md px-1 text-[11px] font-bold text-ink" style={{ background: EVENT_COLORS[e.type] }}>
                        {e.title}
                      </span>
                    ))}
                    {evs.length + ts.length > 2 && <span className="text-[11px] font-bold text-muted">+{evs.length + ts.length - Math.min(2, evs.length)} more</span>}
                  </button>,
                );
              }
              return cells;
            })()}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-bg2 px-3 py-2 text-xs">
        {(Object.keys(EVENT_COLORS) as EventType[]).map((t) => (
          <span key={t} className="flex items-center gap-1 font-bold capitalize">
            <span className="h-3.5 w-3.5 rounded-md ring-1 ring-line" style={{ background: EVENT_COLORS[t] }} /> {t === 'study' ? 'Planned study' : t}
          </span>
        ))}
        <span className="text-muted">· Drag events to reschedule.</span>
      </div>
      {edit && <EventEditor init={edit} onClose={() => setEdit(null)} />}
    </NotebookPage>
  );
}

function shiftTime(end: string, oldStart: string, newStart: string) {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const v = Math.min(23 * 60 + 59, m(newStart) + (m(end) - m(oldStart)));
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
}

function EventEditor({ init, onClose }: { init: CalEvent | { date: string; start?: string }; onClose: () => void }) {
  const subjects = usePlan((s) => s.subjects);
  const add = usePlan((s) => s.addEvent);
  const update = usePlan((s) => s.updateEvent);
  const del = usePlan((s) => s.deleteEvent);
  const existing = 'id' in init ? init : null;
  const [e, setE] = useState({
    title: existing?.title ?? '',
    type: existing?.type ?? ('study' as EventType),
    date: init.date,
    start: existing?.start ?? ('start' in init ? init.start ?? '' : ''),
    end: existing?.end ?? '',
    subjectId: existing?.subjectId ?? '',
    recurrence: existing?.recurrence ?? ('none' as CalEvent['recurrence']),
    notes: existing?.notes ?? '',
  });
  const save = () => {
    const title = cleanText(e.title, 120);
    if (!title) return;
    const p = { ...e, title, start: e.start || null, end: e.end || null, subjectId: e.subjectId || null, notes: cleanText(e.notes, 1000) };
    if (existing) update(existing.id, p);
    else add(p);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit event' : 'New event'}
      footer={
        <>
          {existing && (
            <Button variant="ghost" className="mr-auto text-danger" onClick={() => { del(existing.id); onClose(); }}>
              <Trash2 size={16} /> Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!e.title.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 text-sm font-bold">
          Title
          <Input value={e.title} onChange={(x) => setE({ ...e, title: x.target.value })} maxLength={120} autoFocus />
        </label>
        <label className="text-sm font-bold">
          Type
          <Select value={e.type} onChange={(x) => setE({ ...e, type: x.target.value as EventType })}>
            <option value="study">Planned study session</option>
            <option value="exam">Exam</option>
            <option value="assignment">Assignment deadline</option>
            <option value="personal">Personal</option>
          </Select>
        </label>
        <label className="text-sm font-bold">
          Date
          <Input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} />
        </label>
        <label className="text-sm font-bold">
          Start
          <Input type="time" value={e.start} onChange={(x) => setE({ ...e, start: x.target.value })} />
        </label>
        <label className="text-sm font-bold">
          End
          <Input type="time" value={e.end} onChange={(x) => setE({ ...e, end: x.target.value })} />
        </label>
        <label className="text-sm font-bold">
          Subject
          <Select value={e.subjectId} onChange={(x) => setE({ ...e, subjectId: x.target.value })}>
            <option value="">None</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-sm font-bold">
          Repeat
          <Select value={e.recurrence} onChange={(x) => setE({ ...e, recurrence: x.target.value as CalEvent['recurrence'] })}>
            <option value="none">Once</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Select>
        </label>
        <label className="col-span-2 text-sm font-bold">
          Notes
          <Textarea value={e.notes} onChange={(x) => setE({ ...e, notes: x.target.value })} maxLength={1000} />
        </label>
      </div>
    </Modal>
  );
}

/* ───────────────────────── Subjects ───────────────────────── */
function SubjectsTab() {
  const subjects = usePlan((s) => s.subjects);
  const add = usePlan((s) => s.addSubject);
  const update = usePlan((s) => s.updateSubject);
  const del = usePlan((s) => s.deleteSubject);
  const tasks = usePlan((s) => s.tasks);
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <NotebookPage className="flex flex-col gap-4 rounded-tl-none">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add(name); setName(''); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New subject (e.g. Biology)" aria-label="New subject" maxLength={40} />
        <Button type="submit">
          <Plus size={16} /> Add
        </Button>
      </form>
      {subjects.length === 0 ? (
        <EmptyState title="No subjects yet" body="Subjects color-code your tasks, events and focus statistics — like little coloured bookmarks." />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center gap-2 rounded-tile bg-bg2 p-2.5 transition-transform duration-200 hover:-translate-y-0.5">
              <input type="color" value={s.color} onChange={(e) => update(s.id, { color: e.target.value })} aria-label={`${s.name} color`} className="h-10 w-10 shrink-0 cursor-pointer rounded-full border-0 bg-transparent" />
              <Input value={s.name} onChange={(e) => update(s.id, { name: e.target.value.slice(0, 40) })} aria-label="Subject name" className="py-1.5" />
              <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs font-bold text-muted">{tasks.filter((t) => t.subjectId === s.id && !t.completedAt).length} open</span>
              <button onClick={() => setConfirm(s.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${s.name}`}>
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => confirm && del(confirm)} title="Delete subject?" body="Tasks and events keep existing, just without this subject." confirmLabel="Delete" danger />
    </NotebookPage>
  );
}

/* ───────────────────────── Exams & deadlines ───────────────────────── */
function ExamsTab() {
  const events = usePlan((s) => s.events);
  const subjects = usePlan((s) => s.subjects);
  const today = dayKey();
  const [edit, setEdit] = useState(false);
  const upcoming = events.filter((e) => (e.type === 'exam' || e.type === 'assignment') && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sheet rounded-tl-none bg-card p-4 shadow-soft ring-1 ring-line/60">
        <p className="text-sm font-semibold text-muted">Gentle countdowns for the big days, with a friendly nudge a couple of days before.</p>
        <Button onClick={() => setEdit(true)}>
          <Plus size={16} /> Add exam or deadline
        </Button>
      </div>
      {upcoming.length === 0 ? (
        <EmptyState title="No upcoming exams or deadlines" body="Add them here to see gentle countdowns and get a reminder a couple of days before." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((e) => {
            const n = differenceInCalendarDays(parseISO(e.date), new Date());
            const sub = subjects.find((s) => s.id === e.subjectId);
            return (
              <li key={e.id}>
                <Card className="flex h-full items-center gap-4 transition-transform duration-200 hover:-translate-y-1 hover:rotate-[-0.5deg]">
                  <div className="grid h-20 w-20 shrink-0 -rotate-3 place-items-center rounded-3xl text-center shadow-[inset_0_-4px_0_rgba(57,71,62,.08)]" style={{ background: EVENT_COLORS[e.type] }}>
                    <span>
                      <span className="block font-display text-3xl font-semibold leading-none">{n}</span>
                      <span className="text-xs font-bold">{n === 1 ? 'day' : 'days'}</span>
                    </span>
                  </div>
                  <div className="min-w-0">
                    <Pill tone={e.type === 'exam' ? 'pink' : 'butter'}>{e.type === 'exam' ? 'Exam' : 'Assignment'}</Pill>
                    <h3 className="mt-1 truncate">{e.title}</h3>
                    <p className="text-sm text-muted">
                      {format(parseISO(e.date), 'EEEE, MMM d')}
                      {sub ? ` · ${sub.name}` : ''}
                    </p>
                    <p className="text-xs text-muted">{n === 0 ? 'Today — you’ve prepared, trust yourself.' : n <= 3 ? 'Coming up soon. Small, steady sessions help.' : 'Plenty of time to prepare calmly.'}</p>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {edit && <EventEditor init={{ date: dayKey(addDays(new Date(), 7)) }} onClose={() => setEdit(false)} />}
    </div>
  );
}

/* ───────────────────────── Notes ───────────────────────── */
function NotesTab() {
  const notes = usePlan((s) => s.notes);
  const save = usePlan((s) => s.saveNote);
  const del = usePlan((s) => s.deleteNote);
  const subjects = usePlan((s) => s.subjects);
  const [current, setCurrent] = useState<string | null>(notes[0]?.id ?? null);
  const [q, setQ] = useState('');
  const note = notes.find((n) => n.id === current);
  const list = notes.filter((n) => !q || (n.title + n.body).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid gap-4 md:grid-cols-[260px_1fr]">
      <Card className="flex flex-col gap-2 self-start rounded-tl-none p-3">
        <Button size="sm" onClick={() => setCurrent(save({ title: 'Untitled note', body: '' }).id)}>
          <NotebookPen size={16} /> New note
        </Button>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="py-2" />
        <ul className="flex flex-col gap-1">
          {list.map((n) => (
            <li key={n.id}>
              <button onClick={() => setCurrent(n.id)} className={cn('w-full rounded-2xl px-3 py-2 text-left transition-all duration-200', current === n.id ? 'bg-lav shadow-[inset_0_-3px_0_rgba(57,71,62,.08)]' : 'hover:translate-x-0.5 hover:bg-bg2')}>
                <span className="block truncate text-sm font-bold">{n.title || 'Untitled'}</span>
                <span className="text-xs text-muted">{format(n.updatedAt, 'MMM d, HH:mm')}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {note ? (
        <NotebookPage ruled className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Input value={note.title} onChange={(e) => save({ id: note.id, title: e.target.value.slice(0, 120) })} aria-label="Note title" className="text-lg font-bold" />
            <Select value={note.subjectId ?? ''} onChange={(e) => save({ id: note.id, subjectId: e.target.value || null })} aria-label="Note subject" className="w-40">
              <option value="">No subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Button variant="ghost" size="icon" onClick={() => { del(note.id); setCurrent(null); }} aria-label="Delete note">
              <Trash2 size={16} />
            </Button>
          </div>
          <Textarea value={note.body} onChange={(e) => save({ id: note.id, body: e.target.value.slice(0, 20000) })} aria-label="Note text" className="min-h-[50vh] border-transparent bg-card/70 leading-8" placeholder="Write anything — summaries, ideas, little reminders…" />
          <p className="flex items-center gap-1 text-xs text-muted">
            <Pencil size={12} /> Saved automatically on this device.
          </p>
        </NotebookPage>
      ) : (
        <EmptyState title="A blank page is waiting" body="Create a note for study summaries, ideas or reminders." />
      )}
    </div>
  );
}
