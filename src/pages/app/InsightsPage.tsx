/** Product numbers for admins: totals only, from analytics_report() (migration 0030). */
import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { Card, EmptyState, Notice, PageHeader, Select, Skeleton } from '@/components/ui';
import { formatPrice } from '@/game/plans';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/stores/auth';

interface Report {
  days: number;
  enabled: boolean;
  active: { day: number; week: number; month: number };
  retention: Array<{ day: number; joined: number; back: number }>;
  signups: number;
  sessions: number;
  sessions_per_person: number | null;
  trials: number;
  trials_to_paid: number;
  paying: number;
  mrr_cents: number;
  new_paying: number;
  ended: number;
  funnel: Record<string, number>;
  interest: Array<{ feature: string; opened: number; tried: number }>;
}
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : 'no data yet');
const STEPS: Array<[string, string]> = [
  ['landing-viewed', 'Saw the landing page'], ['demo-finished', 'Finished the demo'], ['onboarding-finished', 'Finished onboarding'], ['session-started', 'Started a session'], ['session-finished', 'Finished a session'],
  ['pricing-viewed', 'Opened pricing'], ['upgrade-opened', 'Opened an upgrade screen'], ['trial-started', 'Started the free week'], ['checkout-started', 'Started checkout'],
];

export default function InsightsPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader art={<BarChart3 size={36} className="text-leaf" />} title="Insights" subtitle="How StudyLand is doing. Totals only, never individual people." />
      <CloudGate feature="Insights">
        <Inner />
      </CloudGate>
    </div>
  );
}

function Inner() {
  const role = useAuth((s) => s.role);
  const [days, setDays] = useState(30);
  const [r, setR] = useState<Report | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (role !== 'admin' || !supabase) return;
    let live = true;
    supabase.rpc('analytics_report', { p_days: days }).then(({ data, error }) => {
      if (!live) return;
      setErr(error ? 'The report couldn’t be loaded.' : null);
      if (data) setR(data as Report);
    });
    return () => {
      live = false;
    };
  }, [role, days]);
  if (role !== 'admin') return <EmptyState title="Admins only" body="This page shows StudyLand’s own numbers." />;
  if (err) return <EmptyState title="No report" body={err} />;
  if (!r) return <Skeleton className="h-80 w-full" />;
  const top = Math.max(1, ...STEPS.map(([k]) => r.funnel[k] ?? 0));
  const row = (label: string, value: string | number, note?: string) => (
    <div key={label} className="flex items-baseline justify-between gap-4 py-2">
      <dt>
        {label}
        {note && <span className="block text-xs text-muted">{note}</span>}
      </dt>
      <dd className="font-display text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
  return (
    <>
      <label className="flex w-fit items-center gap-3 rounded-full bg-card py-1 pl-4 pr-1 font-semibold">
        Period
        <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-40">
          {[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </Select>
      </label>
      {!r.enabled && <Notice tone="info" title="Event tracking is off">Sessions, retention and revenue below are real. The journey and interest lists stay empty until tracking is switched on, which needs a line in the privacy policy first.</Notice>}
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Card>
          <h2 className="text-lg">Studying</h2>
          <dl className="divide-y divide-line/60">
            {row('Active today', r.active.day)}
            {row('Active this week', r.active.week)}
            {row('Active this month', r.active.month)}
            {row('Finished sessions', r.sessions.toLocaleString())}
            {row('Sessions per person', r.sessions_per_person ?? 'no data yet')}
            {r.retention.map((x) => row(`Back on day ${x.day}`, pct(x.back, x.joined), `${x.back} of ${x.joined} people old enough to count`))}
          </dl>
        </Card>
        <Card>
          <h2 className="text-lg">Plus</h2>
          <dl className="divide-y divide-line/60">
            {row('Paying members', r.paying)}
            {row('Monthly recurring revenue', formatPrice(r.mrr_cents), 'USD subscriptions, yearly ones spread over twelve months, before fees and tax')}
            {row('New accounts', r.signups)}
            {row('Started paying', r.new_paying, `${pct(r.new_paying, r.signups)} of new accounts`)}
            {row('Free weeks started', r.trials, `${pct(r.trials_to_paid, r.trials)} went on to pay`)}
            {row('Subscriptions ended', r.ended)}
          </dl>
        </Card>
      </div>
      {r.enabled && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Card>
            <h2 className="mb-2 text-lg">The journey</h2>
            <ul className="flex flex-col gap-2.5">
              {STEPS.map(([k, label]) => (
                <li key={k}>
                  <div className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums">{r.funnel[k] ?? 0}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-ink/10"><div className="h-full rounded-full bg-[var(--sl-green-deep)]" style={{ width: `${((r.funnel[k] ?? 0) / top) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="mb-2 text-lg">What people look at in Plus</h2>
            {r.interest.length ? (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted"><th className="py-1 font-semibold">Feature</th><th className="text-right font-semibold">Opened</th><th className="text-right font-semibold">Tried</th></tr></thead>
                <tbody>{r.interest.map((i) => <tr key={i.feature} className="border-t border-line/60"><td className="py-1.5">{i.feature}</td><td className="text-right tabular-nums">{i.opened}</td><td className="text-right tabular-nums">{i.tried}</td></tr>)}</tbody>
              </table>
            ) : <p className="text-muted">Nothing yet.</p>}
          </Card>
        </div>
      )}
    </>
  );
}
