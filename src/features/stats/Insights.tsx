/**
 * Progress → Focus report: when you focus best, how your week
 * tends to go, how long your sessions really are, and a full year as a garden.
 * All of it is computed on the device from your own history; nothing is sent
 * anywhere.
 *
 * On Free you can make one report. It covers everything up to that day and stays readable for good;
 * with Plus it is always up to date. Before that, the tab shows one honest headline from the person's
 * own data and a short description of the rest. No blurred fake charts.
 */
import { useMemo, useState } from 'react';
import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { openLimit, startUse, useAllowance, useHasPlus, useOpened } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { Button, Card, EmptyState } from '@/components/ui';
import { PlusStar } from '@/features/plus/PlusMark';
import { GrowingPlant } from '@/features/stats/GrowingPlant';
import { dayKey, formatMinutes } from '@/lib/utils';
import { cn } from '@/lib/utils';

const tick = { fontSize: 12, fill: 'var(--sl-muted)', fontWeight: 700 };
const tip = { background: 'var(--sl-card)', border: 'none', borderRadius: 16, color: 'var(--sl-text)', boxShadow: 'var(--sl-shadow-lift)', fontWeight: 700, padding: '8px 12px' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HEAT = ['color-mix(in srgb, var(--sl-text) 7%, transparent)', 'var(--sl-mint)', '#9ddc7f', 'var(--sl-green)', 'var(--sl-green-edge)'];
const hourLabel = (h: number) => format(new Date(2026, 0, 1, h), 'ha').toLowerCase();

/** `until`: a kept report only counts sessions from before it was made. */
export function useInsights(until: number | null = null) {
  const history = useTimer((s) => s.history);
  const subjects = usePlan((s) => s.subjects);
  return useMemo(() => {
    const focus = history.filter((h) => h.kind === 'focus' && (until === null || h.endedAt <= until));
    const hours = Array.from({ length: 24 }, (_, h) => ({ h, label: hourLabel(h), minutes: 0 }));
    const weekdays = DAYS.map((d) => ({ d, minutes: 0, days: new Set<string>() }));
    const lengths = [
      { label: '< 15m', n: 0 },
      { label: '15–25m', n: 0 },
      { label: '25–45m', n: 0 },
      { label: '45m+', n: 0 },
    ];
    const byDay = new Map<string, number>();
    for (const s of focus) {
      const m = s.durationMs / 60000;
      // spread a session across the hours it covered
      let t = s.startedAt;
      while (t < s.endedAt) {
        const d = new Date(t);
        const next = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime();
        hours[d.getHours()].minutes += (Math.min(next, s.endedAt) - t) / 60000;
        t = next;
      }
      const wd = (new Date(s.endedAt).getDay() + 6) % 7;
      weekdays[wd].minutes += m;
      weekdays[wd].days.add(dayKey(s.endedAt));
      lengths[m < 15 ? 0 : m < 25 ? 1 : m < 45 ? 2 : 3].n++;
      byDay.set(dayKey(s.endedAt), (byDay.get(dayKey(s.endedAt)) ?? 0) + m);
    }
    const best = [...hours].sort((a, b) => b.minutes - a.minutes)[0];
    const wk = weekdays.map((w) => ({ d: w.d, avg: Math.round(w.minutes / Math.max(1, w.days.size)) }));
    const bestDay = [...wk].sort((a, b) => b.avg - a.avg)[0];
    const avg = focus.length ? focus.reduce((a, s) => a + s.durationMs, 0) / focus.length / 60000 : 0;
    const now = until === null ? new Date() : new Date(until);
    const start = startOfWeek(subDays(now, 7 * 52), { weekStartsOn: 1 });
    const year = Array.from({ length: 53 }).map((_, w) =>
      Array.from({ length: 7 }).map((__, d) => {
        const date = addDays(start, w * 7 + d);
        return { k: dayKey(date), m: byDay.get(dayKey(date)) ?? 0, future: date > now, date };
      }),
    );
    const activeDays = Array.from(byDay.values()).filter((m) => m > 0).length;
    // subject share over the last 12 weeks vs the 12 before
    const cut = subDays(now, 84).getTime();
    const prev = subDays(now, 168).getTime();
    const subj = new Map<string, { now: number; before: number }>();
    for (const s of focus) {
      const k = s.subjectId ?? 'none';
      const e = subj.get(k) ?? { now: 0, before: 0 };
      if (s.endedAt >= cut) e.now += s.durationMs / 60000;
      else if (s.endedAt >= prev) e.before += s.durationMs / 60000;
      subj.set(k, e);
    }
    const trends = Array.from(subj.entries())
      .map(([id, v]) => ({ id, name: subjects.find((x) => x.id === id)?.name ?? 'No subject', color: subjects.find((x) => x.id === id)?.color ?? '#e7ddd2', ...v }))
      .filter((t) => t.now + t.before > 0)
      .sort((a, b) => b.now - a.now)
      .slice(0, 6);
    return { count: focus.length, hours: hours.map((x) => ({ ...x, minutes: Math.round(x.minutes) })), weekdays: wk, lengths, best, bestDay, avg, year, activeDays, trends };
  }, [history, subjects, until]);
}

export function InsightsTab() {
  const plus = useHasPlus();
  const made = useOpened('focus-report', 'report');
  const { left } = useAllowance('focus-report');
  const [busy, setBusy] = useState(false);
  const kept = !plus && made !== null ? made : null;
  const ins = useInsights(kept);
  if (ins.count < 3)
    return <EmptyState art={<GrowingPlant value={0.2} size={84} />} title="Insights need a few sessions" body="After three or four focus sessions, this is where you’ll see when you focus best." />;

  const headline = (
    <section className="sl-surface flex flex-wrap items-center gap-5 rounded-sheet p-6">
      <GrowingPlant value={0.8} size={96} />
      <div className="min-w-[14rem] flex-1">
        <p className="text-label font-bold uppercase tracking-wide text-muted">Your best focus hour</p>
        <p className="sl-display text-[2.2rem]">
          around <span className="sl-mark">{ins.best.label}</span>
        </p>
        <p className="mt-1 text-muted">
          Your sessions average {formatMinutes(Math.round(ins.avg))}. {ins.bestDay.avg > 0 ? `${ins.bestDay.d}s tend to be your steadiest days.` : ''}
        </p>
      </div>
    </section>
  );

  if (!plus && kept === null)
    return (
      <div className="flex flex-col gap-4">
        {headline}
        <Card className="flex flex-wrap items-center gap-4 p-5">
          <PlusStar size={26} title={null} />
          <div className="min-w-[14rem] flex-1">
            <p className="font-display text-lg font-bold">Your full focus report</p>
            <p className="text-sm text-muted">Hour-by-hour focus, your week’s rhythm, session lengths, subject trends over 12 weeks and a full year as a garden. Make one for free and keep it; with Plus it’s always up to date.</p>
            <TrialChip feature="focus-report" className="mt-2" />
          </div>
          <Button
            loading={busy}
            onClick={async () => {
              if (left === 0) return openLimit('focus-report');
              setBusy(true);
              await startUse('focus-report', { ref: 'report' });
              setBusy(false);
            }}
          >
            Make my report
          </Button>
        </Card>
      </div>
    );

  const max = Math.max(1, ...ins.year.flat().map((c) => c.m));
  return (
    <div className="flex flex-col gap-4">
      {headline}
      {kept !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-tile bg-card px-4 py-3 text-sm shadow-[var(--sl-surface-ring)]">
          <span>
            Your report from <b>{format(kept, 'd MMMM yyyy')}</b>. It’s yours to keep.
          </span>
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => openLimit('focus-report')}>
            Keep it up to date with Plus
          </button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Focus by hour</h3>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={ins.hours} margin={{ left: -18, right: 4 }}>
                <XAxis dataKey="label" tick={tick} interval={3} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} width={44} />
                <Tooltip contentStyle={tip} formatter={(v) => [`${v} min`, 'Focus']} cursor={{ fill: 'color-mix(in srgb, var(--sl-text) 5%, transparent)' }} />
                <Bar dataKey="minutes" radius={[6, 6, 2, 2]}>
                  {ins.hours.map((h) => (
                    <Cell key={h.h} fill={h.h === ins.best.h ? 'var(--sl-green-edge)' : 'var(--sl-green)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Your week’s rhythm</h3>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={ins.weekdays} margin={{ left: -18, right: 4 }}>
                <XAxis dataKey="d" tick={tick} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} width={44} />
                <Tooltip contentStyle={tip} formatter={(v) => [`${v} min on a studying day`, 'Average']} cursor={{ fill: 'color-mix(in srgb, var(--sl-text) 5%, transparent)' }} />
                <Bar dataKey="avg" fill="var(--sl-sky-strong)" radius={[6, 6, 2, 2]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-bold">How long your sessions are</h3>
          <ul className="flex flex-col gap-2">
            {ins.lengths.map((l) => {
              const pct = ins.count ? l.n / ins.count : 0;
              return (
                <li key={l.label} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-3 text-sm">
                  <span className="font-semibold">{l.label}</span>
                  <span className="h-3 overflow-hidden rounded-full bg-bg2">
                    <span className="block h-full rounded-full bg-[var(--sl-green)]" style={{ width: `${Math.round(pct * 100)}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-muted">{Math.round(pct * 100)}%</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">Longer isn’t better. Most people focus well in 25–45 minute blocks with real breaks.</p>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Subjects, last 12 weeks</h3>
          {ins.trends.length ? (
            <ul className="flex flex-col gap-2">
              {ins.trends.map((t) => {
                const diff = t.before ? Math.round(((t.now - t.before) / t.before) * 100) : null;
                return (
                  <li key={t.id} className="flex items-center gap-3 text-sm">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: t.color }} />
                    <span className="flex-1 truncate font-semibold">{t.name}</span>
                    <span className="tabular-nums">{formatMinutes(Math.round(t.now))}</span>
                    <span className={cn('w-16 text-right text-xs tabular-nums text-muted')}>{diff === null ? 'new' : `${diff > 0 ? '+' : ''}${diff}%`}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">Tag sessions with a subject to see trends.</p>
          )}
        </Card>
      </div>
      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold">Your year as a garden</h3>
          <p className="text-sm text-muted">{ins.activeDays} days with focus · rest days are part of it</p>
        </div>
        <div className="sl-scroll overflow-x-auto pb-1">
          <div className="flex gap-[3px]" role="img" aria-label={`A year of focus: ${ins.activeDays} days with focus sessions`}>
            {ins.year.map((week, i) => (
              <div key={i} className="flex flex-col gap-[3px]">
                {week.map((c) => (
                  <span
                    key={c.k}
                    title={c.future ? '' : `${format(c.date, 'd MMM')}: ${formatMinutes(Math.round(c.m))}`}
                    className="h-3 w-3 rounded-[3px]"
                    style={{ background: c.future ? 'transparent' : HEAT[c.m <= 0 ? 0 : Math.min(4, 1 + Math.floor((c.m / max) * 3.999))] }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
