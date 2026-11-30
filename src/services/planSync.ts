/**
 * Planner sync for signed-in users (tasks, subtasks, recurrence, subjects, events, notes).
 * Planner rows carry no economic value, so the owner writes them directly under RLS.
 * Strategy: last-writer-wins per device, debounced; first sign-in on an empty device pulls.
 */
import { supabase } from './supabase';
import { useAuth } from '@/stores/auth';
import { usePlan, type Task, type Subject, type CalEvent, type Note } from '@/stores/plan';

let timer: number | undefined;
let applying = false;

export async function pushPlanner() {
  const sb = supabase;
  const user = useAuth.getState().user;
  if (!sb || !user) return;
  const { tasks, subjects, events, notes } = usePlan.getState();
  const uid = user.id;
  await sb.from('subjects').upsert(subjects.map((s) => ({ user_id: uid, client_id: s.id, name: s.name, color: s.color })), { onConflict: 'user_id,client_id' });
  const { data: taskRows } = await sb
    .from('tasks')
    .upsert(
      tasks.slice(0, 2000).map((t) => ({
        user_id: uid,
        client_id: t.id,
        title: t.title,
        description: t.description,
        due: t.due,
        priority: t.priority,
        subject_client_id: t.subjectId,
        estimate_min: t.estimateMin,
        completed_at: t.completedAt ? new Date(t.completedAt).toISOString() : null,
        archived: t.archived,
        sort_order: t.order,
        created_at: new Date(t.createdAt).toISOString(),
      })),
      { onConflict: 'user_id,client_id' },
    )
    .select('id, client_id');
  if (taskRows) {
    const idOf = new Map(taskRows.map((r: { id: string; client_id: string }) => [r.client_id, r.id]));
    await sb.from('subtasks').delete().eq('user_id', uid);
    const subs = tasks.flatMap((t) => t.subtasks.map((s, i) => ({ task_id: idOf.get(t.id), user_id: uid, title: s.title, done: s.done, sort_order: i }))).filter((s) => s.task_id);
    if (subs.length) await sb.from('subtasks').insert(subs);
    await sb.from('recurring_tasks').delete().eq('user_id', uid);
    const rec = tasks.filter((t) => t.recurrence !== 'none' && idOf.get(t.id)).map((t) => ({ task_id: idOf.get(t.id), user_id: uid, recurrence: t.recurrence }));
    if (rec.length) await sb.from('recurring_tasks').insert(rec);
    const keep = tasks.map((t) => t.id);
    if (keep.length) await sb.from('tasks').delete().eq('user_id', uid).not('client_id', 'in', `(${keep.map((k) => `"${k}"`).join(',')})`);
  }
  await sb.from('calendar_events').upsert(
    events.map((e) => ({ user_id: uid, client_id: e.id, title: e.title, type: e.type, date: e.date, start_time: e.start, end_time: e.end, subject_client_id: e.subjectId, recurrence: e.recurrence, done_dates: e.doneDates, notes: e.notes })),
    { onConflict: 'user_id,client_id' },
  );
  await sb.from('notes').upsert(
    notes.map((n) => ({ user_id: uid, client_id: n.id, title: n.title, body: n.body, subject_client_id: n.subjectId, updated_at: new Date(n.updatedAt).toISOString() })),
    { onConflict: 'user_id,client_id' },
  );
  for (const [table, ids] of [
    ['subjects', subjects.map((s) => s.id)],
    ['calendar_events', events.map((e) => e.id)],
    ['notes', notes.map((n) => n.id)],
  ] as const) {
    const q = sb.from(table).delete().eq('user_id', uid);
    await (ids.length ? q.not('client_id', 'in', `(${ids.map((k) => `"${k}"`).join(',')})`) : q);
  }
}

export async function pullPlanner() {
  const sb = supabase;
  const user = useAuth.getState().user;
  if (!sb || !user) return;
  const [s, t, st, r, e, n] = await Promise.all([
    sb.from('subjects').select('*'),
    sb.from('tasks').select('*').order('sort_order'),
    sb.from('subtasks').select('*').order('sort_order'),
    sb.from('recurring_tasks').select('*'),
    sb.from('calendar_events').select('*'),
    sb.from('notes').select('*'),
  ]);
  if (t.error) return;
  const subjects: Subject[] = (s.data ?? []).map((x) => ({ id: x.client_id, name: x.name, color: x.color }));
  const tasks: Task[] = (t.data ?? []).map((x) => ({
    id: x.client_id,
    title: x.title,
    description: x.description,
    due: x.due,
    priority: x.priority,
    subjectId: x.subject_client_id,
    estimateMin: x.estimate_min,
    subtasks: (st.data ?? []).filter((y) => y.task_id === x.id).map((y) => ({ id: y.id, title: y.title, done: y.done })),
    recurrence: (r.data ?? []).find((y) => y.task_id === x.id)?.recurrence ?? 'none',
    completedAt: x.completed_at ? new Date(x.completed_at).getTime() : null,
    archived: x.archived,
    order: x.sort_order,
    createdAt: new Date(x.created_at).getTime(),
  }));
  const events: CalEvent[] = (e.data ?? []).map((x) => ({
    id: x.client_id,
    title: x.title,
    type: x.type,
    date: x.date,
    start: x.start_time?.slice(0, 5) ?? null,
    end: x.end_time?.slice(0, 5) ?? null,
    subjectId: x.subject_client_id,
    recurrence: x.recurrence,
    doneDates: x.done_dates ?? [],
    notes: x.notes,
  }));
  const notes: Note[] = (n.data ?? []).map((x) => ({ id: x.client_id, title: x.title, body: x.body, subjectId: x.subject_client_id, updatedAt: new Date(x.updated_at).getTime() }));
  applying = true;
  usePlan.getState().importState({ tasks, subjects, events, notes });
  applying = false;
}

/** Starts background sync. Returns an unsubscribe function. */
export function startPlanSync() {
  return usePlan.subscribe(() => {
    if (applying || !useAuth.getState().user) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void pushPlanner().catch(() => undefined), 3000);
  });
}
