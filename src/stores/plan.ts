import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { addDays, addWeeks, format, isWeekend, parseISO } from 'date-fns';
import { idbStorage } from '@/lib/idbStorage';
import { uid } from '@/lib/utils';

export type Priority = 1 | 2 | 3; // 1 high, 2 medium, 3 low
export type Recurrence = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}
export interface Task {
  id: string;
  title: string;
  description: string;
  due: string | null; // yyyy-MM-dd
  priority: Priority;
  subjectId: string | null;
  estimateMin: number | null;
  subtasks: Subtask[];
  recurrence: Recurrence;
  completedAt: number | null;
  archived: boolean;
  order: number;
  createdAt: number;
}
export interface Subject {
  id: string;
  name: string;
  color: string;
}
export type EventType = 'exam' | 'assignment' | 'personal' | 'study';
export interface CalEvent {
  id: string;
  title: string;
  type: EventType;
  date: string;
  start: string | null;
  end: string | null;
  subjectId: string | null;
  recurrence: 'none' | 'daily' | 'weekly';
  doneDates: string[];
  notes: string;
}
export interface Note {
  id: string;
  title: string;
  body: string;
  subjectId: string | null;
  updatedAt: number;
}

export const SUBJECT_COLORS = ['#f5b9cc', '#b9d8b5', '#d8c9f1', '#ffe5a3', '#bfdff0', '#ffd8c2', '#e7c6a5'];

interface PlanState {
  tasks: Task[];
  subjects: Subject[];
  events: CalEvent[];
  notes: Note[];
  addTask: (t: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, p: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  completeTask: (id: string) => { task: Task; next: Task | null } | null;
  reopenTask: (id: string) => void;
  reorder: (ids: string[]) => void;
  archiveCompleted: () => void;
  addSubject: (name: string, color?: string) => Subject;
  updateSubject: (id: string, p: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addEvent: (e: Partial<CalEvent> & { title: string; date: string; type: EventType }) => CalEvent;
  updateEvent: (id: string, p: Partial<CalEvent>) => void;
  deleteEvent: (id: string) => void;
  toggleEventDone: (id: string, date: string) => void;
  saveNote: (n: Partial<Note> & { id?: string }) => Note;
  deleteNote: (id: string) => void;
  importState: (s: Partial<Pick<PlanState, 'tasks' | 'subjects' | 'events' | 'notes'>>) => void;
}

export function nextDue(due: string | null, r: Recurrence): string | null {
  const base = due ? parseISO(due) : new Date();
  if (r === 'daily') return format(addDays(base, 1), 'yyyy-MM-dd');
  if (r === 'weekly') return format(addWeeks(base, 1), 'yyyy-MM-dd');
  if (r === 'weekdays') {
    let d = addDays(base, 1);
    while (isWeekend(d)) d = addDays(d, 1);
    return format(d, 'yyyy-MM-dd');
  }
  return null;
}

export const usePlan = create<PlanState>()(
  persist(
    (set, get) => ({
      tasks: [],
      subjects: [],
      events: [],
      notes: [],
      addTask: (t) => {
        const task: Task = {
          id: uid('task'),
          description: '',
          due: null,
          priority: 2,
          subjectId: null,
          estimateMin: null,
          subtasks: [],
          recurrence: 'none',
          completedAt: null,
          archived: false,
          order: Math.min(0, ...get().tasks.map((x) => x.order)) - 1,
          createdAt: Date.now(),
          ...t,
          title: t.title.trim().slice(0, 200),
        };
        set({ tasks: [task, ...get().tasks] });
        return task;
      },
      updateTask: (id, p) => set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) }),
      deleteTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      completeTask: (id) => {
        const t = get().tasks.find((x) => x.id === id);
        if (!t || t.completedAt) return null;
        const done = { ...t, completedAt: Date.now() };
        let next: Task | null = null;
        if (t.recurrence !== 'none') {
          next = { ...t, id: uid('task'), due: nextDue(t.due, t.recurrence), completedAt: null, subtasks: t.subtasks.map((s) => ({ ...s, done: false })), createdAt: Date.now() };
        }
        set({ tasks: [...(next ? [next] : []), ...get().tasks.map((x) => (x.id === id ? done : x))] });
        return { task: done, next };
      },
      reopenTask: (id) => set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, completedAt: null, archived: false } : t)) }),
      reorder: (ids) => {
        const pos = new Map(ids.map((id, i) => [id, i]));
        set({ tasks: get().tasks.map((t) => (pos.has(t.id) ? { ...t, order: pos.get(t.id)! } : t)) });
      },
      archiveCompleted: () => set({ tasks: get().tasks.map((t) => (t.completedAt ? { ...t, archived: true } : t)) }),
      addSubject: (name, color) => {
        const s: Subject = { id: uid('sub'), name: name.trim().slice(0, 40), color: color ?? SUBJECT_COLORS[get().subjects.length % SUBJECT_COLORS.length] };
        set({ subjects: [...get().subjects, s] });
        return s;
      },
      updateSubject: (id, p) => set({ subjects: get().subjects.map((s) => (s.id === id ? { ...s, ...p } : s)) }),
      deleteSubject: (id) =>
        set({
          subjects: get().subjects.filter((s) => s.id !== id),
          tasks: get().tasks.map((t) => (t.subjectId === id ? { ...t, subjectId: null } : t)),
          events: get().events.map((e) => (e.subjectId === id ? { ...e, subjectId: null } : e)),
        }),
      addEvent: (e) => {
        const ev: CalEvent = { id: uid('ev'), start: null, end: null, subjectId: null, recurrence: 'none', doneDates: [], notes: '', ...e, title: e.title.trim().slice(0, 120) };
        set({ events: [...get().events, ev] });
        return ev;
      },
      updateEvent: (id, p) => set({ events: get().events.map((e) => (e.id === id ? { ...e, ...p } : e)) }),
      deleteEvent: (id) => set({ events: get().events.filter((e) => e.id !== id) }),
      toggleEventDone: (id, date) =>
        set({
          events: get().events.map((e) =>
            e.id === id ? { ...e, doneDates: e.doneDates.includes(date) ? e.doneDates.filter((d) => d !== date) : [...e.doneDates, date] } : e,
          ),
        }),
      saveNote: (n) => {
        const existing = n.id ? get().notes.find((x) => x.id === n.id) : undefined;
        const note: Note = { id: existing?.id ?? uid('note'), title: '', body: '', subjectId: null, ...existing, ...n, updatedAt: Date.now() } as Note;
        set({ notes: existing ? get().notes.map((x) => (x.id === note.id ? note : x)) : [note, ...get().notes] });
        return note;
      },
      deleteNote: (id) => set({ notes: get().notes.filter((n) => n.id !== id) }),
      importState: (s) => set(s),
    }),
    { name: 'sl-plan', storage: createJSONStorage(() => idbStorage), version: 1 },
  ),
);

/** Does a (possibly recurring) event occur on a given day? */
export function occursOn(e: CalEvent, day: string) {
  if (e.date === day) return true;
  if (e.recurrence === 'none' || day < e.date) return false;
  if (e.recurrence === 'daily') return true;
  return parseISO(e.date).getDay() === parseISO(day).getDay();
}
