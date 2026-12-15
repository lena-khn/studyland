/**
 * Progress → Subjects: where your focus time went, per subject, over a range you
 * pick on this card (the last 7 days; everything with Plus, the same limits as the rest
 * of Progress). A ranked list reads faster than a pie: time, share,
 * counted sessions (10+ min) and when you last studied each subject.
 */
import { useMemo, useState } from 'react';
import { formatDistanceToNowStrict, subDays } from 'date-fns';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { openLimit, useHasPlus } from '@/stores/plus';
import { PlusLockInline } from '@/features/plus/PlusMark';
import { isCountedSession } from '@/game/economy';
import { LIMITS } from '@/game/plans';
import { Card, SectionTitle, Tabs } from '@/components/ui';
import { formatMinutes } from '@/lib/utils';

type Days = '7' | '30' | '90' | '365';

export interface SubjectRow {
  id: string;
  name: string;
  color: string;
  minutes: number;
  sessions: number;
  last: number;
}

/** Pure grouping, exported for tests. Short sessions add minutes but don't count as sessions. */
export function groupBySubject(
  history: Array<{ kind: string; durationMs: number; endedAt: number; subjectId?: string | null }>,
  subjects: Array<{ id: string; name: string; color: string }>,
  from: number,
): SubjectRow[] {
  const rows = new Map<string, SubjectRow>();
  for (const h of history) {
    if (h.kind !== 'focus' || h.endedAt < from) continue;
    const s = subjects.find((x) => x.id === h.subjectId);
    const id = s ? s.id : 'none';
    const row = rows.get(id) ?? { id, name: s?.name ?? 'No subject', color: s?.color ?? '#e7ddd2', minutes: 0, sessions: 0, last: 0 };
    row.minutes += h.durationMs / 60000;
    if (isCountedSession(h)) row.sessions += 1;
    row.last = Math.max(row.last, h.endedAt);
    rows.set(id, row);
  }
  // biggest first; "No subject" always last so named subjects lead
  // under a minute in total says nothing yet (a session stopped after a few seconds)
  return [...rows.values()].filter((r) => r.minutes >= 1).sort((a, b) => (a.id === 'none' ? 1 : b.id === 'none' ? -1 : b.minutes - a.minutes));
}

export function SubjectBreakdown() {
  const history = useTimer((s) => s.history);
  const subjects = usePlan((s) => s.subjects);
  const hasPlus = useHasPlus();
  const [days, setDays] = useState<Days>(hasPlus ? '30' : '7');
  const span = Math.min(Number(days), hasPlus ? Infinity : LIMITS.free.statsDays);
  const lock = (label: string) => (hasPlus ? label : <span className="inline-flex items-center gap-1">{label} <PlusLockInline /></span>);
  const rows = useMemo(() => groupBySubject(history, subjects, subDays(new Date(), span).getTime()), [history, subjects, span]);
  const total = rows.reduce((a, r) => a + r.minutes, 0);
  const top = Math.max(1, ...rows.map((r) => r.minutes));
  const tabs = [
    { id: '7' as const, label: '7 days' },
    { id: '30' as const, label: lock('30 days') },
    { id: '90' as const, label: lock('90 days') },
    { id: '365' as const, label: lock('Year') },
  ];

  return (
    <Card>
      <SectionTitle action={<Tabs label="Subjects range" value={hasPlus ? days : '7'} onChange={(d) => (hasPlus || d === '7' ? setDays(d) : openLimit('progress-history', { title: 'Your full history' }))} tabs={tabs} />}>Subjects</SectionTitle>
      {rows.length === 0 ? (
        <p className="rounded-card bg-bg2 p-4 text-sm text-muted">No focus sessions in this range. A restful stretch.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">
            {formatMinutes(total)} of focus in the last {span} days{subjects.length === 0 ? '. Pick a subject on the Focus screen to see where your time goes.' : '.'}
          </p>
          <ul className="flex flex-col gap-2.5">
            {rows.map((r) => {
              const share = total > 0 ? Math.round((r.minutes / total) * 100) : 0;
              return (
                <li key={r.id} className="rounded-xl bg-bg2 px-3 py-2.5">
                  <div className="flex items-baseline gap-2 text-sm">
                    <span className="h-3 w-3 shrink-0 self-center rounded-full ring-2 ring-white" style={{ background: r.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
                    <span className="font-semibold tabular-nums">{formatMinutes(r.minutes)}</span>
                    <span className="w-10 text-right text-xs tabular-nums text-muted">{share}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/[0.06]" aria-hidden>
                    <div className="h-full rounded-full" style={{ width: `${Math.max(3, (r.minutes / top) * 100)}%`, background: r.color }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {r.sessions} session{r.sessions === 1 ? '' : 's'} · last studied {formatDistanceToNowStrict(new Date(r.last), { addSuffix: true })}
                  </p>
                </li>
              );
            })}
          </ul>
          {!hasPlus && <p className="mt-3 text-xs text-muted">Free shows the last {LIMITS.free.statsDays} days. Plus shows all of it. Nothing is deleted either way.</p>}
        </>
      )}
    </Card>
  );
}
