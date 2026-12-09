import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, format, startOfDay, startOfMonth, startOfWeek, subDays } from 'date-fns';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useGame } from '@/stores/game';
import { Button, Card, EmptyState, PageHeader, SectionTitle, Tabs } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { useSettings } from '@/stores/settings';
import { GrowingPlant, SproutRow } from '@/features/stats/GrowingPlant';
import { PointCoin, XpLeaf } from '@/components/brand';
import { cn, dayKey, downloadBlob, formatMinutes, weekKey } from '@/lib/utils';
import { HouseScene, type SceneHandle } from '@/engine/HouseScene';
import { renderCard } from '@/lib/exportImage';
import { getItem } from '@/engine/catalog';
import { InsightsTab } from '@/features/stats/Insights';
import { PlusLockInline, PlusStar } from '@/features/plus/PlusMark';
import { useHasPlus } from '@/stores/plus';

type Range = 7 | 30 | 90;

/* Chart palette — the Statistics section is "garden green", with sky as the one supporting hue. */
const C = {
  bar: 'var(--sl-green)',
  barEdge: 'var(--sl-green-edge)',
  line: 'var(--sl-sky-strong)',
  grid: 'color-mix(in srgb, var(--sl-border) 70%, transparent)',
  tick: { fontSize: 12, fill: 'var(--sl-muted)', fontWeight: 700 },
};
const HEAT = ['color-mix(in srgb, var(--sl-text) 7%, transparent)', 'var(--sl-mint)', '#9ddc7f', 'var(--sl-green)', 'var(--sl-green-edge)'];
const tooltipStyle = { background: 'var(--sl-card)', border: 'none', borderRadius: 16, color: 'var(--sl-text)', boxShadow: 'var(--sl-shadow-lift)', fontWeight: 700, padding: '8px 12px' };

export default function StatsPage() {
  const hasPlus = useHasPlus();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'focus' | 'insights' | 'points'>(params.get('tab') === 'points' ? 'points' : params.get('tab') === 'insights' ? 'insights' : 'focus');
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader mascot={{ who: 'llama', prop: 'chart' }}
        className="mb-0"
        art={<NavIcon name="stats" size={40} />}
        title="Progress"
        subtitle="Private to you. Rest days are welcome."
        actions={<Tabs label="Progress section" value={tab} onChange={setTab} tabs={[{ id: 'focus', label: 'Focus & tasks' }, { id: 'insights', label: <span className="inline-flex items-center gap-1">Insights {hasPlus ? <PlusStar size={13} /> : <PlusLockInline />}</span> }, { id: 'points', label: 'Points history' }]} className="bg-card shadow-soft" />}
      />
      {tab === 'focus' ? <FocusStats /> : tab === 'insights' ? <InsightsTab /> : <PointsHistory />}
    </div>
  );
}

function FocusStats() {
  const history = useTimer((s) => s.history);
  const tasks = usePlan((s) => s.tasks);
  const subjects = usePlan((s) => s.subjects);
  const [range, setRange] = useState<Range>(7);
  const goal = useSettings((s) => s.dailyGoalMin);
  const focus = useMemo(() => history.filter((h) => h.kind === 'focus'), [history]);
  const breaks = useMemo(() => history.filter((h) => h.kind === 'break'), [history]);

  const sumMin = (from: number) => focus.filter((h) => h.endedAt >= from).reduce((a, h) => a + h.durationMs / 60000, 0);
  const now = new Date();
  const totals = {
    today: sumMin(startOfDay(now).getTime()),
    week: sumMin(startOfWeek(now, { weekStartsOn: 1 }).getTime()),
    month: sumMin(startOfMonth(now).getTime()),
    all: focus.reduce((a, h) => a + h.durationMs / 60000, 0),
  };

  const daily = useMemo(() => {
    const map = new Map<string, number>();
    focus.forEach((h) => map.set(dayKey(h.endedAt), (map.get(dayKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
    return Array.from({ length: range }).map((_, i) => {
      const d = subDays(now, range - 1 - i);
      return { day: format(d, range > 30 ? 'MMM d' : 'EEE d'), minutes: Math.round(map.get(dayKey(d)) ?? 0) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, range]);

  const weekly = useMemo(() => {
    const map = new Map<string, number>();
    focus.forEach((h) => map.set(weekKey(h.endedAt), (map.get(weekKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
    return Array.from({ length: 12 }).map((_, i) => {
      const w = startOfWeek(subDays(now, (11 - i) * 7), { weekStartsOn: 1 });
      return { week: format(w, 'MMM d'), hours: Math.round(((map.get(weekKey(w)) ?? 0) / 60) * 10) / 10 };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const bySubject = useMemo(() => {
    const from = subDays(now, range).getTime();
    const map = new Map<string, number>();
    focus.filter((h) => h.endedAt >= from).forEach((h) => map.set(h.subjectId ?? 'none', (map.get(h.subjectId ?? 'none') ?? 0) + h.durationMs / 60000));
    return Array.from(map.entries()).map(([id, m]) => {
      const s = subjects.find((x) => x.id === id);
      return { name: s?.name ?? 'No subject', value: Math.round(m), color: s?.color ?? '#e7ddd2' };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, subjects, range]);

  const lastWeek = useMemo(() => {
    const map = new Map<string, number>();
    focus.forEach((h) => map.set(dayKey(h.endedAt), (map.get(dayKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
    return Array.from({ length: 7 }).map((_, i) => {
      const d = subDays(now, 6 - i);
      return { label: format(d, 'EEE'), minutes: Math.round(map.get(dayKey(d)) ?? 0) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const heat = useMemo(() => {
    const map = new Map<string, number>();
    focus.forEach((h) => map.set(dayKey(h.endedAt), (map.get(dayKey(h.endedAt)) ?? 0) + h.durationMs / 60000));
    const start = startOfWeek(subDays(now, 7 * 15), { weekStartsOn: 1 });
    return Array.from({ length: 16 }).map((_, w) => Array.from({ length: 7 }).map((__, d) => {
      const date = addDays(start, w * 7 + d);
      return { k: dayKey(date), m: map.get(dayKey(date)) ?? 0, future: date > now };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  if (focus.length === 0 && tasks.every((t) => !t.completedAt))
    return <EmptyState art={<GrowingPlant value={0} size={84} />} title="Your garden starts with one seed" body="Complete a focus session or a task and your charts will bloom here. Ready to grow something wonderful?" />;

  const doneTasks = tasks.filter((t) => t.completedAt).length;
  const todayPct = goal > 0 ? totals.today / goal : 0;

  return (
    <>
      {/* One focal point (today's plant and minutes), three supporting numbers, the rest as a quiet footnote.
          Replaces eight equally-weighted tiles. */}
      <section className="sl-surface relative grid items-center gap-x-8 gap-y-5 rounded-sheet p-6 md:grid-cols-[auto_1fr] lg:grid-cols-[auto_1fr_minmax(16rem,1.1fr)] md:p-7" aria-label="Your progress at a glance">
        <div className="justify-self-center max-md:absolute max-md:right-5 max-md:top-3 max-md:[&>svg]:h-24 max-md:[&>svg]:w-24">
          <GrowingPlant value={todayPct} size={128} />
        </div>
        <div className="min-w-0">
          <p className="text-label font-bold uppercase tracking-wide text-muted">Today</p>
          <p className="font-display text-hero font-semibold tabular-nums">{formatMinutes(totals.today)}</p>
          <p className="mt-1 text-small text-muted max-md:pr-24">
            {goal > 0 ? `of ${formatMinutes(goal)} · ` : ''}
            {todayPct >= 1 ? 'In full bloom — wonderful!' : totals.today > 0 ? 'A little progress is still progress.' : 'A calm day so far.'}
          </p>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
            {([
              ['This week', formatMinutes(totals.week)],
              ['All time', formatMinutes(totals.all)],
              ['Sessions', String(focus.length)],
            ] as const).map(([k, v], i) => (
              <div key={k} className={cn(i > 0 && 'border-l border-line pl-6')}>
                <dt className="text-label font-bold text-muted">{k}</dt>
                <dd className="font-display text-title font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-card bg-bg2 px-4 pb-2 pt-3 md:col-span-2 lg:col-span-1">
          <p className="mb-1 text-label font-bold text-muted">Your week in sprouts</p>
          <SproutRow days={lastWeek} />
        </div>
        <p className="text-label font-semibold text-muted md:col-span-2 lg:col-span-3">
          {formatMinutes(totals.month)} this month · {doneTasks} task{doneTasks === 1 ? '' : 's'} done · {breaks.length} break{breaks.length === 1 ? '' : 's'} taken · {focus.length ? `${formatMinutes(totals.all / focus.length)} average session` : 'no sessions yet'}
        </p>
      </section>
      <Card>
        <SectionTitle action={<Tabs label="Date range" value={String(range) as '7' | '30' | '90'} onChange={(v) => setRange(Number(v) as Range)} tabs={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '90', label: '90 days' }]} />}>Daily focus (minutes)</SectionTitle>
        <div className="h-64 rounded-card bg-bg2/60 p-2 pt-4">
          <ResponsiveContainer>
            <BarChart data={daily} barCategoryGap={range > 30 ? '15%' : '28%'}>
              <CartesianGrid stroke={C.grid} strokeDasharray="2 6" vertical={false} />
              <XAxis dataKey="day" tick={C.tick} tickLine={false} axisLine={false} interval={range > 30 ? 13 : range > 7 ? 4 : 0} />
              <YAxis tick={C.tick} tickLine={false} axisLine={false} width={34} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'color-mix(in srgb, var(--sl-mint) 45%, transparent)', radius: 10 } as object} />
              <Bar dataKey="minutes" fill={C.bar} stroke={C.barEdge} strokeWidth={1.2} radius={[10, 10, 4, 4]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <SectionTitle>Weekly trend (hours)</SectionTitle>
          <div className="h-56 rounded-card bg-bg2/60 p-2 pt-4">
            <ResponsiveContainer>
              <LineChart data={weekly}>
                <CartesianGrid stroke={C.grid} strokeDasharray="2 6" vertical={false} />
                <XAxis dataKey="week" tick={C.tick} tickLine={false} axisLine={false} interval={2} />
                <YAxis tick={C.tick} tickLine={false} axisLine={false} width={30} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--sl-sky)', strokeWidth: 2 }} />
                <Line type="monotone" dataKey="hours" stroke={C.line} strokeWidth={4} strokeLinecap="round" dot={{ r: 4, fill: 'var(--sl-card)', stroke: C.line, strokeWidth: 2.5 }} activeDot={{ r: 6, fill: 'var(--sl-sky)', stroke: C.line, strokeWidth: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <SectionTitle>Subjects (last {range} days)</SectionTitle>
          {bySubject.length === 0 ? (
            <p className="rounded-card bg-bg2 p-4 text-sm text-muted">No focus sessions in this range — a restful stretch.</p>
          ) : (
            <div className="flex items-center gap-4">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={bySubject} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={4} cornerRadius={8}>
                      {bySubject.map((s) => (
                        <Cell key={s.name} fill={s.color} stroke="var(--sl-card)" strokeWidth={3} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex min-w-0 flex-col gap-1.5 text-sm">
                {bySubject.map((s) => (
                  <li key={s.name} className="flex items-center gap-2 rounded-xl bg-bg2 px-2.5 py-1">
                    <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: s.color }} />
                    <span className="font-bold">{s.name}</span>
                    <span className="text-muted">{formatMinutes(s.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
      <Card>
        <SectionTitle>Study calendar</SectionTitle>
        <div className="sl-scroll flex gap-1.5 overflow-x-auto rounded-card bg-bg2/60 p-3" role="grid" aria-label="Focus minutes per day, last 16 weeks">
          {heat.map((week, i) => (
            <div key={i} className="flex flex-col gap-1.5" role="row">
              {week.map((d) => (
                <div
                  key={d.k}
                  role="gridcell"
                  title={`${d.k}: ${formatMinutes(d.m)}`}
                  aria-label={`${d.k}: ${Math.round(d.m)} minutes`}
                  className="h-[18px] w-[18px] rounded-[6px] transition-transform hover:scale-125"
                  style={{ background: d.future ? 'transparent' : d.m === 0 ? HEAT[0] : d.m < 30 ? HEAT[1] : d.m < 60 ? HEAT[2] : d.m < 120 ? HEAT[3] : HEAT[4] }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
          <span>Rest</span>
          {HEAT.map((c) => (
            <span key={c} aria-hidden className="h-3.5 w-3.5 rounded-[5px]" style={{ background: c }} />
          ))}
          <span>Lots</span>
          <span className="ml-1">· Every bit counts, and empty days are rest days.</span>
        </div>
      </Card>
      <Wrapped />
      <Card>
        <SectionTitle>Break history</SectionTitle>
        {breaks.length === 0 ? (
          <p className="rounded-card bg-bg2 p-4 text-sm text-muted">No breaks logged yet. Time for a cozy little break soon — your brain will thank you!</p>
        ) : (
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {breaks.slice(0, 12).map((b) => (
              <li key={b.id} className="flex justify-between gap-2 rounded-2xl bg-sky/40 px-3 py-2 font-semibold">
                <span>{b.mode === 'long' ? 'Long break' : 'Short break'}</span>
                <span className="text-muted">
                  {formatMinutes(b.durationMs / 60000)} · {format(b.endedAt, 'MMM d, HH:mm')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Wrapped() {
  const history = useTimer((s) => s.history);
  const tasks = usePlan((s) => s.tasks);
  const subjects = usePlan((s) => s.subjects);
  const wallet = useGame((s) => s.wallet);
  const house = useGame((s) => s.house);
  const name = useGame((s) => s.profile.displayName);
  const ref = useRef<SceneHandle>(null);
  const [busy, setBusy] = useState(false);
  const make = async (period: 'week' | 'month') => {
    setBusy(true);
    try {
      const from = period === 'week' ? startOfWeek(new Date(), { weekStartsOn: 1 }).getTime() : startOfMonth(new Date()).getTime();
      const f = history.filter((h) => h.kind === 'focus' && h.endedAt >= from);
      const mins = f.reduce((a, h) => a + h.durationMs / 60000, 0);
      const tdone = tasks.filter((t) => (t.completedAt ?? 0) >= from).length;
      const subjMap = new Map<string, number>();
      f.forEach((h) => h.subjectId && subjMap.set(h.subjectId, (subjMap.get(h.subjectId) ?? 0) + h.durationMs));
      const fav = [...subjMap.entries()].sort((a, b) => b[1] - a[1])[0];
      const bought = wallet.txns.filter((t) => t.kind === 'purchase' && t.at >= from);
      const lastBuy = bought[0]?.label ?? null;
      const blob = await renderCard([ref.current!.svg!], {
        title: period === 'week' ? 'My StudyLand week' : `My StudyLand ${format(new Date(), 'MMMM')}`,
        subtitle: 'A little summary of real progress',
        name,
        lines: [
          `Focus sessions: ${f.length}`,
          `Time focused: ${formatMinutes(mins)}`,
          `Tasks completed: ${tdone}`,
          `Favorite subject: ${fav ? subjects.find((s) => s.id === fav[0])?.name ?? '—' : '—'}`,
          `New things for my home: ${bought.length}`,
          lastBuy ? `Latest: ${lastBuy.slice(0, 26)}` : `House pieces: ${Object.keys(house.floors).length} tiles`,
        ],
        height: 940,
      });
      downloadBlob(blob, `studyland-${period}-wrapped.png`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="bg-[color-mix(in_srgb,var(--sl-mint)_35%,var(--sl-card))]">
      <SectionTitle icon={<NavIcon name="showcase" size={26} />}>Study Wrapped</SectionTitle>
      <p className="mb-3 text-sm text-muted">Create a shareable summary card of your week or month. It includes your house and only the numbers listed — nothing else.</p>
      <div className="hidden">
        <HouseScene ref={ref} house={house} view="exterior" interactive={false} width={600} height={400} />
      </div>
      <div className="flex gap-2">
        <Button onClick={() => make('week')} disabled={busy}>
          <Download size={16} /> This week
        </Button>
        <Button variant="secondary" onClick={() => make('month')} disabled={busy}>
          <Download size={16} /> This month
        </Button>
      </div>
    </Card>
  );
}

function PointsHistory() {
  const wallet = useGame((s) => s.wallet);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-4 p-5 transition-transform duration-200 hover:-translate-y-1">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-tile bg-butter"><PointCoin size={40} className="anim-bob" /></span>
          <div>
            <p className="text-sm font-bold text-muted">Study Points (spendable)</p>
            <p className="font-display text-[1.8rem] font-semibold leading-tight">{wallet.points}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5 transition-transform duration-200 hover:-translate-y-1">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-tile bg-mint"><XpLeaf size={40} className="anim-sway" /></span>
          <div>
            <p className="text-sm font-bold text-muted">Experience (permanent)</p>
            <p className="font-display text-[1.8rem] font-semibold leading-tight">{wallet.xp}</p>
          </div>
        </Card>
      </div>
      <Card>
        <SectionTitle>Transaction history</SectionTitle>
        {wallet.txns.length === 0 ? (
          <EmptyState art={<GrowingPlant value={0.15} size={70} />} title="No points yet" body="Finish a focus session or a task and your first Study Points will sprout here." />
        ) : (
          <ul className="flex flex-col gap-1">
            {wallet.txns.slice(0, 200).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition-colors odd:bg-bg2/70 hover:bg-mint/50">
                <span className="min-w-0 flex-1 truncate">{t.label.replace(/^Construction materials$/, 'Construction materials') || getItem(t.key)?.name}</span>
                <span className="shrink-0 text-xs text-muted">{format(t.at, 'MMM d, HH:mm')}</span>
                {t.xp > 0 && <span className="shrink-0 font-bold text-leaf">+{t.xp} XP</span>}
                <span className={`w-16 shrink-0 text-right font-extrabold ${t.points < 0 ? 'text-muted' : 'text-ink'}`}>
                  {t.points > 0 ? '+' : ''}
                  {t.points}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">Study Points are virtual, have no monetary value and cannot be bought, sold or withdrawn.</p>
      </Card>
    </>
  );
}
