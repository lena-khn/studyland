/**
 * Exams: what's coming, a calm countdown, and a revision plan that can be re-made when life happens.
 * Plans are ordinary study events in the planner (Day / Week / Month show them too), so they stay
 * after Plus ends and can be edited or deleted by hand.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Check, Play, Plus } from 'lucide-react';
import { usePlan, type CalEvent } from '@/stores/plan';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { openLimit, startUse, useAllowance, useOpened } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { PlusLockInline } from '@/features/plus/PlusMark';
import { Button, Card, EmptyState, Modal, Textarea } from '@/components/ui';
import { planRevision, revisionId, revisionOf, revisionTitle, topicOf, uncovered, type RevisionSession } from '@/game/revision';
import { cn, dayKey } from '@/lib/utils';
import { cleanText } from '@/lib/sanitize';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEK_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const isDone = (e: CalEvent) => e.doneDates.includes(e.date);

export function ExamsTab({ onAdd }: { onAdd: () => void }) {
  const events = usePlan((s) => s.events);
  const today = dayKey();
  const countdowns = useAllowance('exam-countdowns');
  const [planning, setPlanning] = useState<CalEvent | null>(null);
  const upcoming = events.filter((e) => (e.type === 'exam' || e.type === 'assignment') && e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const counted = new Set(upcoming.filter((e) => e.type === 'exam').slice(0, countdowns.limit).map((e) => e.id));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sheet rounded-tl-none bg-card p-4 shadow-soft ring-1 ring-line/60">
        <p className="text-sm font-semibold text-muted">Add an exam, then let the revision planner spread its topics over the days you have.</p>
        <Button onClick={onAdd}>
          <Plus size={16} /> Add exam or deadline
        </Button>
      </div>
      {upcoming.length === 0 ? (
        <EmptyState title="No upcoming exams or deadlines" body="Add one to see a calm countdown and a nudge a couple of days before." />
      ) : (
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {upcoming.map((e) => (
            <li key={e.id}>
              <ExamCard exam={e} counted={e.type !== 'exam' || counted.has(e.id)} onPlan={() => setPlanning(e)} />
            </li>
          ))}
        </ul>
      )}
      {planning && <PlanDialog exam={planning} onClose={() => setPlanning(null)} />}
    </div>
  );
}

function ExamCard({ exam, counted, onPlan }: { exam: CalEvent; counted: boolean; onPlan: () => void }) {
  const nav = useNavigate();
  const events = usePlan((s) => s.events);
  const toggle = usePlan((s) => s.toggleEventDone);
  const subject = usePlan((s) => s.subjects.find((x) => x.id === exam.subjectId));
  const setMeta = useTimer((s) => s.setMeta);
  const today = dayKey();
  const n = differenceInCalendarDays(parseISO(exam.date), new Date());
  const plan = useMemo(() => events.filter((e) => revisionOf(e.id) === exam.id).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)), [events, exam.id]);
  const done = plan.filter(isDone).length;
  const missed = plan.some((e) => !isDone(e) && e.date < today);
  // the next few things to do; what was missed first, without calling it late
  const next = plan.filter((e) => !isDone(e)).slice(0, 4);
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl text-center" style={{ background: exam.type === 'exam' ? 'var(--sl-pink)' : 'var(--sl-yellow)' }}>
          {counted ? (
            <span>
              <span className="block font-display text-3xl font-semibold leading-none tabular-nums">{n}</span>
              <span className="text-xs font-bold">{n === 1 ? 'day' : 'days'}</span>
            </span>
          ) : (
            <span className="font-display text-xl font-semibold leading-tight">{format(parseISO(exam.date), 'd MMM')}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg">{exam.title}</h3>
          <p className="text-sm text-muted">
            {format(parseISO(exam.date), 'EEEE, d MMMM')}
            {subject ? ` · ${subject.name}` : ''}
          </p>
          {!counted && (
            <button type="button" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2" onClick={() => openLimit('exam-countdowns', { title: `A countdown for ${exam.title}` })}>
              Count down to this one too <PlusLockInline />
            </button>
          )}
        </div>
      </div>

      {exam.type === 'exam' &&
        (plan.length ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">
                {done} of {plan.length} sessions done
              </span>
              <button type="button" className="font-semibold underline underline-offset-2" onClick={onPlan}>
                {missed ? 'Fit it around what’s left' : 'Change the plan'}
              </button>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={plan.length} aria-label="Revision sessions done">
              <div className="h-full rounded-full bg-[var(--sl-green-deep)] transition-[width] duration-500" style={{ width: `${(done / plan.length) * 100}%` }} />
            </div>
            <ul className="divide-y divide-line/60">
              {next.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2">
                  <button type="button" aria-label={`Mark ${e.title} done`} onClick={() => toggle(e.id, e.date)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-transparent shadow-[0_0_0_2px_var(--sl-outline)] transition hover:bg-[var(--sl-mint)] hover:text-ink">
                    <Check size={15} strokeWidth={3} />
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{e.title}</span>
                    <span className="text-xs text-muted">{e.date < today ? 'Whenever you’re ready' : e.date === today ? 'Today' : format(parseISO(e.date), 'EEE d MMM')}</span>
                  </span>
                  {e.date <= today && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setMeta({ label: e.title.slice(0, 60), subjectId: exam.subjectId });
                        nav('/app/focus');
                      }}
                    >
                      <Play size={14} /> Study
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {!next.length && <p className="text-sm text-muted">That’s everything. Rest well before the day.</p>}
          </div>
        ) : n > 0 ? (
          <Button variant="secondary" onClick={onPlan}>
            Plan my revision
          </Button>
        ) : (
          <p className="text-sm text-muted">It’s today. You’ve prepared, trust yourself.</p>
        ))}
    </Card>
  );
}

function PlanDialog({ exam, onClose }: { exam: CalEvent; onClose: () => void }) {
  const events = usePlan((s) => s.events);
  const importState = usePlan((s) => s.importState);
  const focusMin = useSettings((s) => s.focusMin);
  const toast = useGame((s) => s.toast);
  const opened = useOpened('revision-planner', exam.id);
  const mine = useMemo(() => events.filter((e) => revisionOf(e.id) === exam.id), [events, exam.id]);
  const known = useMemo(() => [...new Set(mine.map((e) => topicOf(e.title)).filter((t): t is string => !!t))], [mine]);
  const [text, setText] = useState(known.join('\n'));
  const [perDay, setPerDay] = useState(1);
  const [rest, setRest] = useState<number[]>([0]);
  const [busy, setBusy] = useState(false);

  const topics = text.split('\n').map((t) => cleanText(t, 60)).filter(Boolean).slice(0, 40);
  const finished = mine.filter(isDone);
  const doneCount: Record<string, number> = {};
  for (const e of finished) {
    const t = topicOf(e.title);
    if (t) doneCount[t] = (doneCount[t] ?? 0) + 1;
  }
  const input = { exam: exam.date, from: dayKey(), topics, perDay, rest, done: doneCount };
  const sessions = planRevision(input);
  const tight = uncovered(input);
  const perDate = sessions.reduce<Record<string, RevisionSession[]>>((m, s) => ((m[s.date] ??= []).push(s), m), {});

  const save = async () => {
    setBusy(true);
    // one use per exam: changing this exam's plan again is always free
    const ref = opened ? exam.id : await startUse('revision-planner', { ref: exam.id, title: `A revision plan for ${exam.title}` });
    setBusy(false);
    if (!ref) return;
    const stamp = Date.now().toString(36);
    const made: CalEvent[] = sessions.map((s, i) => ({
      id: revisionId(exam.id, `${stamp}${String(i).padStart(2, '0')}`),
      title: revisionTitle(s).slice(0, 120),
      type: 'study',
      date: s.date,
      start: null,
      end: null,
      subjectId: exam.subjectId,
      recurrence: 'none',
      doneDates: [],
      notes: '',
    }));
    // finished sessions stay exactly where they are; only what's left moves
    const others = usePlan.getState().events.filter((e) => revisionOf(e.id) !== exam.id || isDone(e));
    importState({ events: [...others, ...made] });
    toast(`${made.length} sessions are in your planner.`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={mine.length ? 'Change the plan' : `Plan for ${exam.title}`}
      footer={
        <>
          {!opened && <TrialChip feature="revision-planner" className="mr-auto" />}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={!sessions.length}>
            {sessions.length ? `Add ${sessions.length} sessions` : 'Add sessions'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          Topics, one per line
          <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" placeholder={'Cell structure\nGenetics\nEcosystems'} />
        </label>
        <div className="flex flex-wrap gap-6">
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">Sessions a day</legend>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((n) => (
                <Choice key={n} on={perDay === n} onClick={() => setPerDay(n)} label={`${n} a day`}>
                  {n}
                </Choice>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">Days off</legend>
            <div className="flex gap-1.5">
              {WEEK.map((d, i) => (
                <Choice key={i} on={rest.includes(i)} onClick={() => setRest(rest.includes(i) ? rest.filter((x) => x !== i) : [...rest, i])} label={WEEK_LONG[i]}>
                  {d}
                </Choice>
              ))}
            </div>
          </fieldset>
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          {topics.length > 0 && !sessions.length && <p className="text-sm">There are no study days left before this one. Free up a day off, or check the date.</p>}
          {sessions.length > 0 && (
            <>
              <p className="text-sm font-semibold">
                About {perDay * focusMin} minutes on {Object.keys(perDate).length} days.
              </p>
              {tight.length > 0 && <p className="rounded-tile bg-[var(--sl-yellow)] p-3 text-sm">These don’t fit in the time left: {tight.join(', ')}. Add a session a day, or put the topics that matter most at the top.</p>}
              <ol className="max-h-36 overflow-y-auto rounded-tile bg-bg2 p-3 text-sm">
                {Object.entries(perDate).map(([d, list]) => (
                  <li key={d} className="flex gap-3 py-1">
                    <span className="w-20 shrink-0 text-muted">{format(parseISO(d), 'EEE d MMM')}</span>
                    <span>{list.map(revisionTitle).join(' · ')}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Choice({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick} className={cn('grid h-10 w-10 place-items-center rounded-full text-sm font-bold transition-colors', on ? 'bg-inkfill text-[var(--sl-card)]' : 'bg-bg2 hover:bg-ink/10')}>
      {children}
    </button>
  );
}
