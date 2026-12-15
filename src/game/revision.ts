/**
 * The revision planner: spreads topics over the days left before an exam.
 *
 * - every topic is met once before any is met twice, then comes back spaced out
 * - never more than the person's own daily limit, never on their rest days
 * - the day before the exam is one light look over everything; the exam day is empty
 * Pure and deterministic, so a plan can be re-made around what is already done.
 */
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export interface RevisionInput {
  /** yyyy-MM-dd */
  exam: string;
  /** first day to plan (usually today) */
  from: string;
  topics: string[];
  /** sessions on a study day, 1–3 */
  perDay: number;
  /** weekdays with no study, 0 = Sunday */
  rest: number[];
  /** how many sessions each topic has already had (when re-planning) */
  done?: Record<string, number>;
}
export type RevisionStep = 'Learn' | 'Practise' | 'Review' | 'Light look over';
export interface RevisionSession {
  date: string;
  topic: string;
  step: RevisionStep;
}

const STEPS = ['Learn', 'Practise', 'Review'] as const;
const day = (d: Date) => format(d, 'yyyy-MM-dd');

export function studyDays({ exam, from, rest }: Pick<RevisionInput, 'exam' | 'from' | 'rest'>): string[] {
  const n = differenceInCalendarDays(parseISO(exam), parseISO(from));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = addDays(parseISO(from), i);
    if (!rest.includes(d.getDay())) out.push(day(d));
  }
  return out;
}

export function planRevision(input: RevisionInput): RevisionSession[] {
  const topics = [...new Set(input.topics.map((t) => t.trim()).filter(Boolean))];
  const days = studyDays(input);
  if (!topics.length || !days.length) return [];
  const eve = day(addDays(parseISO(input.exam), -1));
  const last = days.length > 1 && days[days.length - 1] === eve;
  const work = last ? days.slice(0, -1) : days;
  const perDay = Math.max(1, Math.min(3, Math.floor(input.perDay)));

  // round by round: Learn all, then Practise all, then Review all, skipping what's been done
  const queue: Array<{ topic: string; step: RevisionStep }> = [];
  STEPS.forEach((step, round) => topics.forEach((topic) => (input.done?.[topic] ?? 0) <= round && queue.push({ topic, step })));

  const slots = work.length * perDay;
  const picked = queue.slice(0, slots);
  // fewer sessions than room: space them evenly instead of finishing early and forgetting
  const gap = slots / Math.max(1, picked.length);
  const out: RevisionSession[] = picked.map((q, i) => ({ ...q, date: work[Math.floor(Math.floor(i * gap) / perDay)] }));
  if (last) out.push({ date: eve, topic: topics.join(', '), step: 'Light look over' });
  return out;
}

/** Topics the days left can't fit even once, so the person can decide instead of finding out late. */
export function uncovered(input: RevisionInput): string[] {
  const seen = new Set(planRevision(input).filter((s) => s.step !== 'Light look over').map((s) => s.topic));
  return [...new Set(input.topics.map((t) => t.trim()).filter(Boolean))].filter((t) => !seen.has(t) && !(input.done?.[t] ?? 0));
}

/* Sessions live in the planner as ordinary study events; the id says which exam they belong to, so it survives sync. */
export const revisionId = (examId: string, n: string) => `rev~${examId}~${n}`;
export const revisionOf = (eventId: string) => (eventId.startsWith('rev~') ? eventId.split('~')[1] : null);
export const revisionTitle = (s: RevisionSession) => (s.step === 'Light look over' ? 'Light look over everything' : `${s.step}: ${s.topic}`);
export const topicOf = (title: string) => /^(?:Learn|Practise|Review): (.+)$/.exec(title)?.[1] ?? null;
