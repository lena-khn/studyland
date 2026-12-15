/**
 * "What are you studying?" — the subject for the next focus session, picked right
 * above Start instead of inside Session settings. Recent subjects come first, and
 * a new one can be added inline without visiting the Planner. Optional: "No subject"
 * is always one tap away, and nothing nags if it stays empty.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Check, ChevronUp, Plus, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { usePlan } from '@/stores/plan';
import { useTimer } from '@/stores/timer';
import { cleanText } from '@/lib/sanitize';
import { cn } from '@/lib/utils';

/** Subjects ordered by when you last focused on them, then the rest in Planner order. */
export function useRecentSubjects() {
  const subjects = usePlan((s) => s.subjects);
  const history = useTimer((s) => s.history);
  return useMemo(() => {
    const last = new Map<string, number>();
    for (const h of history) if (h.kind === 'focus' && h.subjectId) last.set(h.subjectId, Math.max(last.get(h.subjectId) ?? 0, h.endedAt));
    return [...subjects].sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0));
  }, [subjects, history]);
}

export function SubjectChip() {
  const subjectId = useTimer((s) => s.subjectId);
  const setMeta = useTimer((s) => s.setMeta);
  const addSubject = usePlan((s) => s.addSubject);
  const names = usePlan(useShallow((s) => s.subjects.map((x) => x.name.toLowerCase())));
  const subjects = useRecentSubjects();
  const current = subjects.find((s) => s.id === subjectId) ?? null;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // a subject deleted in the Planner quietly clears the choice
  useEffect(() => {
    if (subjectId && !current) setMeta({ subjectId: null });
  }, [subjectId, current, setMeta]);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => (subjects.length ? ref.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"],[role="radio"]') : input.current)?.focus(), 30);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', down);
    };
  }, [open, subjects.length]);

  const choose = (id: string | null) => {
    setMeta({ subjectId: id });
    setOpen(false);
  };
  const name = cleanText(draft, 40);
  const exists = !!name && names.includes(name.toLowerCase());
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name) return;
    const existing = subjects.find((s) => s.name.toLowerCase() === name.toLowerCase());
    choose(existing ? existing.id : addSubject(name).id);
    setDraft('');
  };

  return (
    <div ref={ref} className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn('sl-sticker h-10 max-w-[min(80vw,22rem)] gap-2 px-3.5 text-sm transition-transform hover:-translate-y-0.5', !current && 'text-ink/70')}
      >
        {current ? <span className="h-3 w-3 shrink-0 rounded-full ring-[1.5px] ring-[var(--sl-outline)]" style={{ background: current.color }} aria-hidden /> : <BookOpen size={16} aria-hidden />}
        <span className="truncate">{current ? current.name : 'What are you studying?'}</span>
        <ChevronUp size={15} className={cn('shrink-0 text-muted transition-transform', !open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose a subject" className="anim-rise sl-surface absolute bottom-[calc(100%+10px)] left-1/2 z-40 w-[min(22rem,calc(100vw-1.5rem))] -translate-x-1/2 p-3 text-left">
          {subjects.length > 0 && (
            <div role="radiogroup" aria-label="Subjects" className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto pb-3">
              {subjects.map((s) => {
                const on = s.id === subjectId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => choose(s.id)}
                    className={cn('flex h-9 max-w-full items-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors', on ? 'bg-inkfill text-on-ink' : 'bg-ink/[0.05] text-ink hover:bg-ink/[0.09]')}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                    <span className="truncate">{s.name}</span>
                    {on && <Check size={14} aria-hidden />}
                  </button>
                );
              })}
            </div>
          )}
          <form onSubmit={add} className="flex items-center gap-2">
            <input
              ref={input}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={40}
              placeholder={subjects.length ? 'Add another subject' : 'Add your first subject, e.g. Biology'}
              aria-label="New subject"
              className="h-10 min-w-0 flex-1 rounded-full bg-ink/[0.05] px-4 text-sm font-medium outline-none ring-[var(--sl-outline)] placeholder:text-muted focus-visible:ring-2"
            />
            <button type="submit" disabled={!name} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-inkfill text-on-ink transition-opacity disabled:opacity-35" aria-label={exists ? `Choose ${name}` : `Add ${name || 'subject'}`}>
              <Plus size={18} />
            </button>
          </form>
          {current && (
            <button type="button" onClick={() => choose(null)} className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
              <X size={13} /> No subject this time
            </button>
          )}
        </div>
      )}
    </div>
  );
}
