/**
 * StudyLand Plus pages: pricing & comparison, checkout review, payment
 * success / not completed, and Settings → Subscription (current plan, billing
 * history, change plan, cancel, resume, restore, expired state).
 *
 * Everything shown about a subscription comes from the server (my_billing);
 * these pages never decide that someone has Plus.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Check, ExternalLink, Minus, RotateCcw } from 'lucide-react';
import { Button, Card, Confirm, EmptyState, Notice, PageHeader, Skeleton } from '@/components/ui';
import { CritterArt } from '@/assets/critters';
import { useGame } from '@/stores/game';
import { usePlus } from '@/stores/plus';
import { useAuth } from '@/stores/auth';
import { billing, type BillingSnapshot } from '@/services/billing';
import { COMPARE, PLANS, formatPrice, type PlanId } from '@/game/plans';
import { CheckoutAction, PlanPicker, PlusStage } from '@/features/plus/Paywall';
import { PlusStar, PlusWordmark } from '@/features/plus/PlusMark';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { PLUS_PLACES } from '@/features/studyroom/themes';
import { ItemThumb } from '@/assets/registry';
import { CATALOG } from '@/engine/catalog';
import { COATS } from '@/features/plus/coats';
import { cn } from '@/lib/utils';

type Paid = Exclude<PlanId, 'free'>;
const fmtDate = (ms: number | string | null | undefined) => (ms ? format(new Date(ms), 'd MMMM yyyy') : '—');

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check className="mx-auto h-4 w-4" strokeWidth={3} aria-label="Included" />;
  if (v === false) return <Minus className="mx-auto h-4 w-4 text-muted" aria-label="Not included" />;
  return <span>{v}</span>;
}

export function CompareTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-separate border-spacing-0 text-[14px]">
        <caption className="sr-only">Free and Plus, side by side</caption>
        <thead>
          <tr>
            <th scope="col" className="pb-2 text-left font-normal text-muted" />
            <th scope="col" className="w-[28%] pb-2 text-center font-display text-[1rem] font-bold">
              Free
            </th>
            <th scope="col" className="w-[28%] rounded-t-tile bg-[color-mix(in_srgb,var(--sl-honey)_20%,var(--sl-card))] pb-2 pt-2 text-center font-display text-[1rem] font-bold">
              <span className="inline-flex items-center gap-1">
                <PlusStar size={15} title={null} /> Plus
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map((r, i) => (
            <tr key={r.label}>
              <th scope="row" className={cn('py-2.5 pr-3 text-left font-semibold', i && 'border-t border-line')}>
                {r.label}
              </th>
              <td className={cn('py-2.5 text-center text-muted', i && 'border-t border-line')}>
                <Cell v={r.free} />
              </td>
              <td className={cn('bg-[color-mix(in_srgb,var(--sl-honey)_20%,var(--sl-card))] py-2.5 text-center font-semibold', i && 'border-t border-line', i === COMPARE.length - 1 && 'rounded-b-tile')}>
                <Cell v={r.plus} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const FAQ: Array<[string, string]> = [
  ['Does studying ever need Plus?', 'No. Focus sessions, the planner, Study Points, your land and house, Town, study rooms, community and achievements are free, without limits on studying.'],
  ['How do Plus items work?', 'Plus opens the Plus collections in the shop. You still buy pieces with Study Points you earn by studying.'],
  ['Can my friends join my Plus place?', 'Yes. Anyone you invite into a Plus place can study there with you on the free plan.'],
  ['What happens if Plus ends?', 'Nothing you made disappears. Plus pieces stay in your house and inventory, rooms keep their place and your companion keeps its coat. You just can’t pick new Plus things until you rejoin.'],
  ['How do I cancel?', 'Settings → Subscription → Cancel. Plus stays until the end of the period you paid for and won’t renew. No questions, no hoops.'],
  ['Can teens subscribe?', 'A parent or guardian buys Plus from their own adult account. StudyLand never shows a checkout to younger players.'],
];

/** /app/plus — pricing, comparison and FAQ. */
export function PlusPage() {
  const [plan, setPlan] = useState<Paid>('plus-yearly');
  const [plans, setPlans] = useState(PLANS);
  const ent = usePlus((s) => s.ent);
  useEffect(() => {
    billing.plans().then(setPlans).catch(() => undefined);
  }, []);
  const items = useMemo(() => CATALOG.filter((i) => i.plus && i.placement !== 'none').slice(0, 8), []);
  const kind = useGame((s) => s.companion.kind);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 pb-10">
      <section className="sl-surface grid overflow-hidden !rounded-sheet md:grid-cols-[1.1fr_1fr]">
        <PlusStage className="min-h-[16rem] border-b-[length:var(--sl-line)] border-[var(--sl-outline)] md:min-h-[26rem] md:border-b-0 md:border-r-[length:var(--sl-line)]" />
        <div className="flex flex-col gap-4 p-6 md:p-8">
          <PlusWordmark />
          <h1 className="sl-display text-[2.3rem] md:text-[2.8rem]">
            More world, <span className="sl-mark">same calm</span>.
          </h1>
          <p className="text-muted">Plus is for the people who love building their little corner of StudyLand: more places to study with friends, collections for your home, coats for your companion and a year of progress.</p>
          {ent.plus ? (
            <Notice tone="success" title="You have StudyLand Plus" action={<Link to="/app/settings/subscription"><Button size="sm" variant="secondary">manage</Button></Link>}>
              {ent.cancelAtPeriodEnd ? `It ends on ${fmtDate(ent.periodEnd)} and won’t renew.` : `It renews on ${fmtDate(ent.periodEnd)}.`}
            </Notice>
          ) : (
            <>
              <PlanPicker value={plan} onChange={setPlan} plans={plans} />
              <CheckoutAction plan={plan} />
              <p className="text-[12.5px] text-muted">{plans[plan].renewal} Prices in USD; tax may be added at checkout.</p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="cmp" className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="sl-surface flex flex-col gap-3 self-start p-5">
          <p className="sl-eyebrow"><span className="sl-eyebrow-n">1</span> Free and Plus</p>
          <h2 id="cmp" className="sl-display text-[1.9rem]">Free is the whole game.</h2>
          <p className="text-muted">We built Free to be complete. Plus is the extra shelf of things to collect, never a toll on studying.</p>
        </div>
        <Card className="p-4 md:p-6">
          <CompareTable />
        </Card>
      </section>

      <section aria-labelledby="places" className="flex flex-col gap-4">
        <p className="sl-eyebrow sl-caption self-start"><span className="sl-eyebrow-n">2</span> Plus places</p>
        <h2 id="places" className="sl-world-title font-display text-[1.9rem] font-bold">Nine more places to study together.</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {PLUS_PLACES.map((p) => (
            <li key={p.id} className="sl-surface overflow-hidden !rounded-tile">
              <div className="aspect-[16/10]">
                <PlaceVignette place={p.id} />
              </div>
              <div className="px-3 py-2">
                <p className="font-display font-bold leading-tight">{p.name}</p>
                <p className="text-[12.5px] text-muted">{p.blurb}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="coll" className="grid gap-6 md:grid-cols-2">
        <Card className="flex flex-col gap-3 p-5">
          <p className="sl-eyebrow"><span className="sl-eyebrow-n">3</span> Atelier & Wisteria Garden</p>
          <h2 id="coll" className="sl-display text-[1.6rem]">Collections for your home</h2>
          <ul className="grid grid-cols-4 gap-2">
            {items.map((i) => (
              <li key={i.id} className="sl-well grid aspect-square place-items-center p-1" title={i.name}>
                <ItemThumb itemId={i.id} size={72} />
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <p className="sl-eyebrow"><span className="sl-eyebrow-n">4</span> Companion coats</p>
          <h2 className="sl-display text-[1.6rem]">Six coats for your friend</h2>
          <ul className="grid grid-cols-3 gap-2">
            {COATS.map((c) => (
              <li key={c.id} className="sl-well flex flex-col items-center p-2 text-center">
                <CritterArt kind={kind} mood="idle" color={c.color} size={64} />
                <span className="text-[12px] font-semibold">{c.name}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <p className="sl-eyebrow sl-caption self-start"><span className="sl-eyebrow-n">5</span> Plain answers</p>
        <h2 id="faq" className="sl-world-title font-display text-[1.9rem] font-bold">Billing, without the small print.</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <details key={q} className="sl-surface group p-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">{q}</summary>
              <p className="mt-2 text-[14px] text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

/** /app/plus/checkout?plan= — the review step before the secure payment page. */
export function CheckoutPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const plan = (params.get('plan') === 'plus-monthly' ? 'plus-monthly' : 'plus-yearly') as Paid;
  const p = PLANS[plan];
  const age = useGame((s) => s.profile.ageGroup);
  const user = useAuth((s) => s.user);
  const ent = usePlus((s) => s.ent);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (ent.plus) return <Navigate2 to="/app/settings/subscription" />;
  const allowed = !!user && age === 'adult' && billing.available();
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await billing.checkout(plan);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 pb-10">
      <button type="button" onClick={() => nav(-1)} className="sl-label flex items-center gap-1 self-start text-sm text-muted hover:text-text">
        <ArrowLeft className="h-4 w-4" /> back
      </button>
      <Card className="flex flex-col gap-4 p-6">
        <PlusWordmark />
        <h1 className="sl-display text-[2rem]">Check the details</h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
          <dt className="text-muted">Plan</dt>
          <dd className="font-semibold">{p.name}</dd>
          <dt className="text-muted">Price</dt>
          <dd className="font-semibold tabular-nums">
            {formatPrice(p.amount)} every {p.interval} <span className="font-normal text-muted">(USD, plus tax where it applies)</span>
          </dd>
          <dt className="text-muted">Starts</dt>
          <dd>Today, once payment goes through</dd>
          <dt className="text-muted">Renews</dt>
          <dd>Automatically every {p.interval} until you cancel</dd>
          <dt className="text-muted">Cancel</dt>
          <dd>Any time in Settings → Subscription. Plus stays until the end of the paid period. No partial refunds for the current period unless the law where you live says otherwise.</dd>
        </dl>
        {allowed ? (
          <>
            <label className="flex items-start gap-2.5 text-[14px]">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--sl-ink)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                I’m 18 or older, this is my own payment method, and I agree to the{' '}
                <Link to="/terms" className="underline underline-offset-2">
                  Terms
                </Link>{' '}
                including automatic renewal.
              </span>
            </label>
            {err && <Notice tone="danger">{err}</Notice>}
            <Button size="lg" onClick={go} disabled={!agree} loading={busy}>
              continue to secure payment
            </Button>
            <p className="text-[12px] text-muted">You’ll finish on our payment provider’s secure page. StudyLand never sees or stores your card number.</p>
          </>
        ) : (
          <Notice tone="info" title={age === 'adult' ? 'Sign in to continue' : 'Ask a parent or guardian'}>
            {age === 'adult' ? 'Plus is linked to your StudyLand account so it works on every device.' : 'Plus is bought by an adult from their own account. Everything you need to study stays free.'}
          </Notice>
        )}
      </Card>
    </div>
  );
}

function Navigate2({ to }: { to: string }) {
  const nav = useNavigate();
  useEffect(() => nav(to, { replace: true }), [nav, to]);
  return null;
}

/** /app/plus/success — waits for the provider's confirmation (the webhook) before celebrating. */
export function PaymentSuccessPage() {
  const refresh = usePlus((s) => s.refresh);
  const plus = usePlus((s) => s.ent.plus);
  const kind = useGame((s) => s.companion.kind);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (plus || tries > 15) return;
    const t = window.setTimeout(() => refresh().then(() => setTries((n) => n + 1)), tries ? 2000 : 300);
    return () => window.clearTimeout(t);
  }, [plus, tries, refresh]);
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-8 text-center">
      <CritterArt kind={kind} mood={plus ? 'cheer' : 'wave'} color={plus ? COATS[0].color : undefined} size={150} />
      {plus ? (
        <>
          <h1 className="sl-display text-[2.4rem]">
            Welcome to <span className="sl-mark">Plus</span>.
          </h1>
          <p className="max-w-md text-muted">Your payment went through. Plus places, the Atelier and Wisteria collections and companion coats are ready whenever you are.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/app/community"><Button>open a plus place</Button></Link>
            <Link to="/app/shop"><Button variant="secondary">see the collections</Button></Link>
            <Link to="/app/companions"><Button variant="ghost">try a coat</Button></Link>
          </div>
        </>
      ) : tries > 15 ? (
        <>
          <h1 className="sl-display text-[2rem]">Payment received, still setting up</h1>
          <p className="max-w-md text-muted">Your payment provider hasn’t confirmed it to us yet. This usually takes a moment. You can refresh from Settings → Subscription, and we’ll email your receipt.</p>
          <Link to="/app/settings/subscription"><Button>go to subscription</Button></Link>
        </>
      ) : (
        <>
          <h1 className="sl-display text-[2rem]">Setting up your Plus…</h1>
          <p className="text-muted">Waiting for the payment provider to confirm.</p>
          <Skeleton className="h-3 w-48" />
        </>
      )}
    </div>
  );
}

/** /app/plus/canceled and /app/plus/failed — nothing was charged / the payment didn't go through. */
export function PaymentNotCompletedPage({ failed = false }: { failed?: boolean }) {
  return (
    <div className="mx-auto max-w-xl py-8">
      <EmptyState
        art={<CritterArt kind={useGame.getState().companion.kind} mood="idle" size={130} />}
        title={failed ? 'The payment didn’t go through' : 'No problem: nothing was charged'}
        body={failed ? 'Your bank or card declined it. Nothing changed in StudyLand; you can try a different card or come back later.' : 'You left checkout before paying, so there’s no charge and no subscription. Everything you had is still here.'}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/app/plus"><Button variant="secondary">back to plans</Button></Link>
            <Link to="/app"><Button variant="ghost">back to my land</Button></Link>
          </div>
        }
      />
    </div>
  );
}

const STATUS_COPY: Record<string, string> = {
  active: 'Active',
  trialing: 'Trial',
  past_due: 'Payment needs attention',
  canceled: 'Ended',
  incomplete: 'Waiting for payment',
  incomplete_expired: 'Checkout expired',
  unpaid: 'Unpaid',
  paused: 'Paused',
  none: 'Free',
};

/** /app/settings/subscription — the whole subscription, honestly. */
export function SubscriptionPage() {
  const user = useAuth((s) => s.user);
  const refreshEnt = usePlus((s) => s.refresh);
  const [snap, setSnap] = useState<BillingSnapshot | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const load = () => billing.snapshot().then(setSnap);
  useEffect(() => {
    load();
  }, [user]);

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      await load();
      await refreshEnt();
      setMsg({ tone: 'success', text: ok });
    } catch (e) {
      setMsg({ tone: 'danger', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  if (!billing.available())
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Subscription" subtitle="StudyLand Plus" />
        <EmptyState title="Sign in to see your subscription" body="Plus belongs to your StudyLand account, so it follows you to every device." action={<Link to="/login"><Button>sign in</Button></Link>} />
      </div>
    );
  if (snap === undefined) return <div className="mx-auto max-w-2xl"><Skeleton className="h-64 w-full" /></div>;

  const e = snap?.entitlements;
  const sub = snap?.subscription ?? null;
  const plan = sub ? PLANS[sub.plan_id] : null;
  const other: Paid = sub?.plan_id === 'plus-yearly' ? 'plus-monthly' : 'plus-yearly';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-10">
      <PageHeader title="Subscription" subtitle="Your plan, billing history and choices." />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {e?.livemode === false && sub && <Notice tone="info" title="Test mode">This subscription was made with test payments. No real money moved.</Notice>}

      <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
        <div className="h-28 w-full shrink-0 overflow-hidden rounded-tile md:w-48">
          <PlaceVignette place={e?.plus ? 'winter-lodge' : 'cafe'} />
        </div>
        <div className="flex-1">
          {e?.plus ? <PlusWordmark /> : <p className="font-display text-lg font-bold">StudyLand Free</p>}
          <p className="mt-1 text-[15px]">
            {!sub && 'You’re on the free plan. Everything you need to study is included.'}
            {sub && e?.plus && !e.cancelAtPeriodEnd && <>{plan?.name} · {formatPrice(plan?.amount ?? 0)} per {plan?.interval}. Renews on <b>{fmtDate(e.periodEnd)}</b>.</>}
            {sub && e?.plus && e.cancelAtPeriodEnd && <>Cancelled. Plus stays until <b>{fmtDate(e.periodEnd)}</b>, then you’ll be on Free. Nothing you made will be removed.</>}
            {sub && !e?.plus && <>Your Plus ended on <b>{fmtDate(sub.current_period_end)}</b>. Your houses, Plus pieces, rooms and coats are all still yours; you can’t pick new Plus things until you rejoin.</>}
          </p>
          <p className="mt-1 text-[13px] text-muted">Status: {STATUS_COPY[sub?.status ?? 'none'] ?? sub?.status}</p>
          {sub?.status === 'past_due' && (
            <Notice tone="warn" className="mt-2" title="Your last payment didn’t go through">
              Plus stays on for a few days while the payment provider retries. Update your card to keep it.
            </Notice>
          )}
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-display text-lg font-bold">Choices</h2>
        <div className="flex flex-wrap gap-2">
          {!e?.plus && <Link to="/app/plus"><Button>{sub ? 'rejoin plus' : 'see plus'}</Button></Link>}
          {e?.plus && !e.cancelAtPeriodEnd && (
            <Button variant="secondary" loading={busy === 'switch'} onClick={() => act('switch', () => billing.switchPlan(other), `Switched to ${PLANS[other].name}. The provider adjusts the price for the time left.`)}>
              switch to {other === 'plus-yearly' ? 'yearly' : 'monthly'}
            </Button>
          )}
          {e?.plus && !e.cancelAtPeriodEnd && (
            <Button variant="ghost" onClick={() => setConfirmCancel(true)}>
              cancel plus
            </Button>
          )}
          {e?.plus && e.cancelAtPeriodEnd && (
            <Button loading={busy === 'resume'} onClick={() => act('resume', billing.resume, 'Plus will renew as before.')}>
              keep plus
            </Button>
          )}
          {snap?.hasCustomer && (
            <Button variant="secondary" loading={busy === 'portal'} onClick={() => act('portal', billing.portal, '')}>
              <ExternalLink className="h-4 w-4" /> payment method & receipts
            </Button>
          )}
          <Button variant="ghost" loading={busy === 'restore'} onClick={() => act('restore', billing.restore, 'Checked with the payment provider. Your subscription is up to date.')}>
            <RotateCcw className="h-4 w-4" /> restore purchases
          </Button>
        </div>
        <p className="text-[12.5px] text-muted">“Restore purchases” re-checks your subscription with the payment provider, for example after paying on another device.</p>
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-display text-lg font-bold">Billing history</h2>
        {snap?.invoices.length ? (
          <ul className="divide-y divide-line">
            {snap.invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[14px]">
                <span className="w-32 text-muted">{fmtDate(i.created_at)}</span>
                <span className="flex-1">{i.period_start && i.period_end ? `${fmtDate(i.period_start)} – ${fmtDate(i.period_end)}` : 'StudyLand Plus'}</span>
                <span className="tabular-nums font-semibold">{formatPrice(i.amount_cents, i.currency)}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[12px]', i.status === 'paid' ? 'bg-accent-soft' : i.status === 'failed' ? 'bg-[color-mix(in_srgb,var(--sl-pop-tomato)_18%,var(--sl-card))]' : 'bg-bg2')}>{i.status}</span>
                {i.hosted_url && /^https:\/\//.test(i.hosted_url) && (
                  <a href={i.hosted_url} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
                    receipt
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-muted">No payments yet.</p>
        )}
      </Card>

      <Confirm
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          act('cancel', billing.cancel, `Cancelled. Plus stays until ${fmtDate(e?.periodEnd)} and won’t renew.`);
        }}
        title="Cancel StudyLand Plus?"
        confirmLabel="cancel plus"
        body={
          <div className="flex flex-col gap-2 text-[14px]">
            <p>Plus stays on until <b>{fmtDate(e?.periodEnd)}</b>, and you won’t be charged again.</p>
            <p>After that you keep everything: your house, every Plus piece you own and placed, your rooms and your companion’s coat. You just won’t be able to pick new Plus things.</p>
          </div>
        }
      />
    </div>
  );
}
