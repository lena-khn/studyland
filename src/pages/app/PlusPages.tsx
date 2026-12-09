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
import { CheckoutAction, PlanPicker, PlusStage, taxLine, useLocalPrices } from '@/features/plus/Paywall';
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

export function CompareTable({ current }: { current?: 'free' | 'plus' | null }) {
  const tag = (on: boolean) => (on ? <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wide text-muted">your plan</span> : null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-separate border-spacing-0 text-[14px]">
        <caption className="sr-only">Free and Plus, side by side</caption>
        <thead>
          <tr>
            <th scope="col" className="pb-2 text-left font-normal text-muted" />
            <th scope="col" className="w-[28%] pb-2 text-center font-display text-[1rem] font-bold">
              Free
              {tag(current === 'free')}
            </th>
            <th scope="col" className="w-[28%] rounded-t-tile bg-[color-mix(in_srgb,var(--sl-honey)_20%,var(--sl-card))] pb-2 pt-2 text-center font-display text-[1rem] font-bold">
              <span className="inline-flex items-center gap-1">
                <PlusStar size={15} title={null} /> Plus
              </span>
              {tag(current === 'plus')}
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

/** The full feature lists, grouped the way people think about their world. */
const FREE_LIST: Array<[string, string[]]> = [
  ['Focus', ['Unlimited focus sessions', 'Pomodoro, custom focus & break lengths', 'Timer sounds & notifications', '3 animated focus activities', 'Progress for the last 90 days', 'Daily planner, tasks & session history', 'Achievements']],
  ['Your land & house', ['Your own land, expanded with Study Points', 'Starter houses, paint & essential furniture', 'Standard wallpapers, floors & garden pieces']],
  ['Characters & companions', ['Avatar with essential hair, clothes & expressions', '10 companions to adopt, 5 of them free']],
  ['Together', ['Friends, invitations & messages (with safety settings)', 'Community, clubs & gifts', 'Host study rooms for up to 6 people', '13 study places, synced timer & group chat', 'Join any friend’s room, including Plus places', 'Town, day & night']],
];
const PLUS_LIST: Array<[string, string[]]> = [
  ['Focus', ['All 9 animated focus activities', 'Plus ambient sound collections & mixer presets', 'A full year of progress, best hours & subject insights']],
  ['Your land & house', ['The Atelier collection: bureau, velvet sofa, library bookcase…', 'Wisteria Garden: arbour, koi pond, lanterns', 'Plus house exteriors (Forest Lichen, Dusk Rose)']],
  ['Characters & companions', ['Plus hairstyles, outfits, hats, glasses & bags', 'Extra expressions', '4 Plus companion species: fox, llama, capybara, cloud', '6 Plus coats for any companion']],
  ['Together', ['9 Plus study places: Rainy Tokyo, Midnight Library, Winter Lodge…', 'Host rooms for up to 12 people', 'Invite Free friends into your Plus places']],
];

function FeatureList({ groups, plus }: { groups: Array<[string, string[]]>; plus?: boolean }) {
  return (
    <div className="grid gap-4">
      {groups.map(([g, items]) => (
        <div key={g}>
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">{g}</p>
          <ul className="grid gap-1.5">
            {items.map((t) => (
              <li key={t} className="flex gap-2 text-[14px] leading-snug">
                {plus ? <PlusStar size={15} title={null} className="mt-0.5" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} />}
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const FAQ: Array<[string, string]> = [
  ['Does studying ever need Plus?', 'No. Focus sessions, the timer, planner, Study Points, your land and house, Town, study rooms, friends, community, privacy, safety and accessibility are free, with no limits on studying.'],
  ['Does Plus help me rank higher or earn more?', 'No. Plus members earn Study Points, XP and achievements exactly like everyone else. Plus is about places, collections and looks, never about winning.'],
  ['How do Plus items work?', 'Plus opens the Plus collections. You still buy pieces with Study Points you earn by studying; Plus never sells points.'],
  ['Can my friends join my Plus place?', 'Yes. Anyone you invite into a Plus place can study there with you on the free plan.'],
  ['What happens if Plus ends?', 'Nothing you made disappears. Your houses, placed furniture, saved designs, outfits, companions and coats stay exactly as they are. You just can’t pick new Plus things, and focus activities and sounds go back to the free ones at your next session.'],
  ['How do I cancel?', 'Settings → Subscription → Cancel, or from Paddle’s billing portal. Plus stays until the end of the period you paid for and won’t renew. No questions, no hoops.'],
  ['Who handles payment and tax?', 'Paddle, our authorised reseller, processes payments, adds the right tax for where you live and sends your receipts. StudyLand never sees or stores your card details.'],
  ['Refunds?', 'If something isn’t right, contact us or Paddle. If a payment is refunded, Plus for that period ends; everything you made stays.'],
  ['Can teens subscribe?', 'A parent or guardian buys Plus from their own adult account. StudyLand never shows a checkout to younger players.'],
];

/** Pricing: comparison, plans, previews and FAQ. Used in the app (/app/plus) and on the website (/pricing). */
export function PlusPage({ publicSite = false }: { publicSite?: boolean }) {
  const [plan, setPlan] = useState<Paid>('plus-yearly');
  const [plans, setPlans] = useState(PLANS);
  const local = useLocalPrices();
  const ent = usePlus((s) => s.ent);
  const user = useAuth((s) => s.user);
  useEffect(() => {
    billing.plans().then(setPlans).catch(() => undefined);
  }, []);
  const items = useMemo(() => CATALOG.filter((i) => i.plus && i.placement !== 'none').slice(0, 8), []);
  const kind = useGame((s) => s.companion.kind);
  const current = user ? (ent.plus ? 'plus' : 'free') : null;
  const freePrice = new Intl.NumberFormat(undefined, { style: 'currency', currency: local['plus-monthly']?.currency ?? 'USD', minimumFractionDigits: 0 }).format(0);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 pb-10">
      <section className="sl-surface grid overflow-hidden !rounded-sheet md:grid-cols-[1.1fr_1fr]">
        <PlusStage className="min-h-[16rem] border-b-[length:var(--sl-line)] border-[var(--sl-outline)] md:min-h-[26rem] md:border-b-0 md:border-r-[length:var(--sl-line)]" />
        <div className="flex flex-col gap-4 p-6 md:p-8">
          <PlusWordmark />
          {publicSite ? (
            <h1 className="sl-display text-[2.3rem] md:text-[2.8rem]">
              Free to study. <span className="sl-mark">Plus</span> to grow your world.
            </h1>
          ) : (
            <h1 className="sl-display text-[2.3rem] md:text-[2.8rem]">
              More world, <span className="sl-mark">same calm</span>.
            </h1>
          )}
          <p className="text-muted">Plus is for the people who love building their little corner of StudyLand: more places to study with friends, collections for your home, a bigger wardrobe, more companions and a year of progress.</p>
          {ent.plus ? (
            <Notice tone="success" title="You have StudyLand Plus" action={<Link to="/app/settings/subscription"><Button size="sm" variant="secondary">manage subscription</Button></Link>}>
              {ent.cancelAtPeriodEnd ? `It ends on ${fmtDate(ent.periodEnd)} and won’t renew.` : `It renews on ${fmtDate(ent.nextBilledAt ?? ent.periodEnd)}.`}
            </Notice>
          ) : publicSite && !user ? (
            <>
              <PlanPicker value={plan} onChange={setPlan} plans={plans} local={local} />
              <Link to="/signup" state={{ next: '/app/plus' }}>
                <Button size="lg" className="w-full">start free, upgrade any time</Button>
              </Link>
              <p className="text-[12.5px] text-muted">{plans[plan].renewal} {taxLine(local)}</p>
            </>
          ) : (
            <>
              <PlanPicker value={plan} onChange={setPlan} plans={plans} local={local} />
              <CheckoutAction plan={plan} />
              <p className="text-[12.5px] text-muted">{plans[plan].renewal} {taxLine(local)}</p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="plans" className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="plans" className="font-display text-[1.5rem] font-bold">StudyLand Free</h2>
            {current === 'free' && <span className="sl-sticker px-2 py-0.5 text-[11px]">your plan</span>}
          </div>
          <p className="-mt-2 font-display text-[1.25rem] font-bold tabular-nums">
            {freePrice} <span className="font-sans text-[14px] font-normal text-muted">free forever, no card</span>
          </p>
          <FeatureList groups={FREE_LIST} />
        </Card>
        <Card className="flex flex-col gap-4 bg-[color-mix(in_srgb,var(--sl-honey)_14%,var(--sl-card))] p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <PlusWordmark className="text-[1.5rem]" />
            {current === 'plus' && <span className="sl-sticker px-2 py-0.5 text-[11px]">your plan</span>}
          </div>
          <p className="-mt-2 font-display text-[1.25rem] font-bold tabular-nums">
            {local['plus-monthly']?.total ?? formatPrice(plans['plus-monthly'].amount)}
            <span className="font-sans text-[14px] font-normal text-muted"> a month, or </span>
            {local['plus-yearly']?.total ?? formatPrice(plans['plus-yearly'].amount)}
            <span className="font-sans text-[14px] font-normal text-muted"> a year</span>
          </p>
          <p className="-mt-3 text-[13px] text-muted">Everything in Free, plus:</p>
          <FeatureList groups={PLUS_LIST} plus />
        </Card>
      </section>

      <section aria-labelledby="cmp" className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="sl-surface flex flex-col gap-3 self-start p-5">
          <p className="sl-eyebrow"><span className="sl-eyebrow-n">1</span> Free and Plus</p>
          <h2 id="cmp" className="sl-display text-[1.9rem]">Free is the whole game.</h2>
          <p className="text-muted">We built Free to be complete. Plus is the extra shelf of things to collect, never a toll on studying, and never an edge in rankings or rewards.</p>
        </div>
        <Card className="p-4 md:p-6">
          <CompareTable current={current} />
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
          <p className="sl-eyebrow"><span className="sl-eyebrow-n">4</span> Companions</p>
          <h2 className="sl-display text-[1.6rem]">New friends, and coats for them</h2>
          <ul className="grid grid-cols-4 gap-2">
            {(['fox', 'llama', 'capybara', 'cloud'] as const).map((k) => (
              <li key={k} className="sl-well flex flex-col items-center p-2 text-center">
                <CritterArt kind={k} mood="happy" size={56} />
                <span className="text-[12px] font-semibold capitalize">{k}</span>
              </li>
            ))}
            {COATS.slice(0, 4).map((c) => (
              <li key={c.id} className="sl-well flex flex-col items-center p-2 text-center">
                <CritterArt kind={kind} mood="idle" color={c.color} size={56} />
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
        <p className="text-[12.5px] text-muted">
          Subscription terms: Plus renews automatically at the price shown until you cancel. Cancelling stops the next renewal; Plus stays until the end of the paid period. Our order process is conducted by our online reseller Paddle.com, the Merchant of Record for all our orders.{' '}
          <Link to="/terms" className="underline underline-offset-2">Terms</Link> · <Link to="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
      </section>
    </div>
  );
}

/** /app/plus/checkout?plan= — the details, then Paddle's secure overlay. */
export function CheckoutPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const plan = (params.get('plan') === 'plus-monthly' ? 'plus-monthly' : 'plus-yearly') as Paid;
  const p = PLANS[plan];
  const local = useLocalPrices();
  const ent = usePlus((s) => s.ent);
  if (ent.plus) return <Navigate2 to="/app/settings/subscription" />;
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
            {local[plan]?.total ?? formatPrice(p.amount)} every {p.interval}
          </dd>
          <dt className="text-muted">Starts</dt>
          <dd>Today, once your payment is confirmed</dd>
          <dt className="text-muted">Renews</dt>
          <dd>Automatically every {p.interval} until you cancel</dd>
          <dt className="text-muted">Cancel</dt>
          <dd>Any time in Settings → Subscription. Plus stays until the end of the paid period.</dd>
        </dl>
        <p className="text-[12.5px] text-muted">{taxLine(local)}</p>
        <CheckoutAction plan={plan} />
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
  scheduled_cancel: 'Cancelled, active until the period ends',
  past_due: 'Payment needs attention',
  paused: 'Paused',
  canceled: 'Ended',
  expired: 'Ended',
  refunded: 'Refunded',
  checkout_pending: 'Confirming your payment',
  none: 'Free',
};

const BENEFITS = ['9 Plus study places, rooms for 12', 'Atelier & Wisteria Garden collections', 'Plus wardrobe, companions & coats', 'All 9 focus activities & Plus sounds', 'A year of progress & insights'];

/** /app/settings/subscription — Billing & subscription, honestly. Payment details live in Paddle's portal. */
export function SubscriptionPage() {
  const user = useAuth((s) => s.user);
  const refreshEnt = usePlus((s) => s.refresh);
  const live = usePlus((s) => s.ent);
  const [snap, setSnap] = useState<BillingSnapshot | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const local = useLocalPrices();
  const load = () => billing.snapshot().then(setSnap);
  useEffect(() => {
    load();
  }, [user]);
  // when the live mirror changes (webhook on another device, realtime), reload the details too
  useEffect(() => {
    if (snap) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.status, live.plus, live.periodEnd]);

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      await load();
      await refreshEnt();
      if (ok) setMsg({ tone: 'success', text: ok });
    } catch (e) {
      setMsg({ tone: 'danger', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };
  const openPortal = (which: 'overview' | 'payment') =>
    act(
      which,
      async () => {
        const r = await billing.portal();
        const url = which === 'payment' ? (r.paymentMethodUrl ?? r.url) : r.url;
        if (!url) throw new Error('The billing portal isn’t available right now.');
        window.open(url, '_blank', 'noopener,noreferrer');
      },
      '',
    );
  const openInvoice = (id: string) =>
    act(
      `inv:${id}`,
      async () => {
        const url = await billing.invoice(id);
        if (!url) throw new Error('That invoice isn’t ready yet.');
        window.open(url, '_blank', 'noopener,noreferrer');
      },
      '',
    );

  if (!billing.available())
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Billing & subscription" subtitle="StudyLand Plus" />
        <EmptyState title="Sign in to see your subscription" body="Plus belongs to your StudyLand account, so it follows you to every device." action={<Link to="/login"><Button>sign in</Button></Link>} />
      </div>
    );
  if (snap === undefined) return <div className="mx-auto max-w-2xl"><Skeleton className="h-64 w-full" /></div>;

  const e = snap?.entitlements;
  const sub = snap?.subscription ?? null;
  const status = e?.status ?? 'none';
  const plan = sub ? PLANS[sub.plan_id] : null;
  const interval = sub?.billing_interval ?? plan?.interval ?? null;
  const other: Paid = sub?.plan_id === 'plus-yearly' ? 'plus-monthly' : 'plus-yearly';
  const renews = e?.nextBilledAt ?? e?.periodEnd ?? null;
  const live2 = status === 'active' || status === 'trialing';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-10">
      <PageHeader title="Billing & subscription" subtitle="Your plan, billing history and choices." />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {e?.livemode === false && sub && <Notice tone="info" title="Sandbox">This subscription was made in Paddle’s test sandbox. No real money moved.</Notice>}

      <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
        <div className="h-28 w-full shrink-0 overflow-hidden rounded-tile md:w-48">
          <PlaceVignette place={e?.plus ? 'winter-lodge' : 'cafe'} />
        </div>
        <div className="flex-1">
          {e?.plus ? <PlusWordmark /> : <p className="font-display text-lg font-bold">StudyLand Free</p>}
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[14px]">
            <dt className="text-muted">Status</dt>
            <dd className="font-semibold">{STATUS_COPY[status] ?? status}</dd>
            {plan && e?.plus && (
              <>
                <dt className="text-muted">Plan</dt>
                <dd>
                  {plan.name} · {local[sub!.plan_id as Paid]?.total ?? formatPrice(plan.amount)} per {interval}
                </dd>
                <dt className="text-muted">Billing</dt>
                <dd>{interval === 'year' ? 'Yearly' : 'Monthly'}</dd>
              </>
            )}
            {e?.plus && !e.cancelAtPeriodEnd && renews && (
              <>
                <dt className="text-muted">Renews</dt>
                <dd>{fmtDate(renews)}</dd>
              </>
            )}
            {e?.plus && e.cancelAtPeriodEnd && (
              <>
                <dt className="text-muted">Ends</dt>
                <dd>
                  {fmtDate(e.scheduledChange?.effective_at ?? e.periodEnd)} <span className="text-muted">(won’t renew)</span>
                </dd>
              </>
            )}
          </dl>
          <p className="mt-2 text-[14px] text-muted">
            {status === 'none' && 'You’re on the free plan. Everything you need to study is included.'}
            {status === 'checkout_pending' && 'We’re confirming your payment with Paddle. Plus switches on by itself as soon as it’s confirmed.'}
            {(status === 'canceled' || status === 'expired') && <>Your Plus ended on <b>{fmtDate(sub?.current_period_end)}</b>. Your houses, Plus pieces, outfits, companions and rooms are all still yours; you can’t pick new Plus things until you rejoin.</>}
            {status === 'refunded' && 'That payment was refunded, so Plus for the period is off. Everything you made is still here.'}
            {status === 'paused' && <>Plus is paused{sub?.paused_at ? ` since ${fmtDate(sub.paused_at)}` : ''}. You won’t be charged while it’s paused. Resume to switch Plus back on.</>}
          </p>
          {status === 'past_due' && (
            <Notice tone="warn" className="mt-2" title="Your last payment didn’t go through">
              Plus stays on until {fmtDate(e?.graceUntil)} while Paddle retries. Update your payment method to keep it.
            </Notice>
          )}
        </div>
      </Card>

      {e?.plus && (
        <Card className="flex flex-col gap-2 p-5">
          <h2 className="font-display text-lg font-bold">Included in your Plus</h2>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {BENEFITS.map((b) => (
              <li key={b} className="flex items-center gap-2 text-[14px]">
                <PlusStar size={14} title={null} /> {b}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-display text-lg font-bold">Choices</h2>
        <div className="flex flex-wrap gap-2">
          {!e?.plus && status !== 'paused' && status !== 'past_due' && (
            <Link to="/app/plus">
              <Button>
                <PlusStar size={16} title={null} /> {sub ? 'rejoin plus' : 'upgrade to plus'}
              </Button>
            </Link>
          )}
          {status === 'paused' && (
            <Button loading={busy === 'resume'} onClick={() => act('resume', billing.resume, 'Welcome back. Plus is on again.')}>
              resume plus
            </Button>
          )}
          {status === 'past_due' && (
            <Button loading={busy === 'payment'} onClick={() => openPortal('payment')}>
              update payment method
            </Button>
          )}
          {live2 && (
            <Button variant="secondary" loading={busy === 'switch'} onClick={() => setConfirmSwitch(true)}>
              switch to {other === 'plus-yearly' ? 'yearly' : 'monthly'}
            </Button>
          )}
          {e?.plus && e.cancelAtPeriodEnd && (
            <Button loading={busy === 'resume'} onClick={() => act('resume', billing.resume, 'Plus will renew as before.')}>
              keep plus
            </Button>
          )}
          {e?.plus && !e.cancelAtPeriodEnd && status !== 'past_due' && (
            <Button variant="ghost" onClick={() => setConfirmCancel(true)}>
              cancel subscription
            </Button>
          )}
        </div>
        {snap?.hasCustomer && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Button variant="secondary" size="sm" loading={busy === 'payment'} onClick={() => openPortal('payment')}>
              <ExternalLink className="h-4 w-4" /> manage payment method
            </Button>
            <Button variant="secondary" size="sm" loading={busy === 'overview'} onClick={() => openPortal('overview')}>
              <ExternalLink className="h-4 w-4" /> paddle billing portal
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" loading={busy === 'restore'} onClick={() => act('restore', billing.restore, 'Checked with Paddle. Your subscription is up to date.')}>
            <RotateCcw className="h-4 w-4" /> restore purchases
          </Button>
          <p className="text-[12.5px] text-muted">Re-checks your subscription with Paddle, for example after paying on another device.</p>
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-display text-lg font-bold">Billing history</h2>
        {snap?.invoices.length ? (
          <ul className="divide-y divide-line">
            {snap.invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[14px]">
                <span className="w-32 text-muted">{fmtDate(i.created_at)}</span>
                <span className="flex-1">{i.period_start && i.period_end ? `${fmtDate(i.period_start)} – ${fmtDate(i.period_end)}` : 'StudyLand Plus'}</span>
                <span className="font-semibold tabular-nums">{formatPrice(i.amount_cents, i.currency)}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[12px]', i.status === 'completed' || i.status === 'paid' ? 'bg-accent-soft' : i.status === 'payment_failed' ? 'bg-[color-mix(in_srgb,var(--sl-pop-tomato)_18%,var(--sl-card))]' : 'bg-bg2')}>
                  {INVOICE_STATUS[i.status] ?? i.status}
                </span>
                {(i.status === 'completed' || i.status === 'paid' || i.status.includes('refunded')) && (
                  <button type="button" className="underline underline-offset-2 disabled:opacity-50" disabled={busy === `inv:${i.id}`} onClick={() => openInvoice(i.id)}>
                    invoice
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-muted">No payments yet.</p>
        )}
        <p className="text-[12px] text-muted">Payments are processed by Paddle.com, our Merchant of Record. Receipts are emailed by Paddle.</p>
      </Card>

      <Confirm
        open={confirmSwitch}
        onClose={() => setConfirmSwitch(false)}
        onConfirm={() => {
          setConfirmSwitch(false);
          act('switch', () => billing.switchPlan(other), `Switched to ${PLANS[other].name}.`);
        }}
        title={`Switch to ${other === 'plus-yearly' ? 'yearly' : 'monthly'}?`}
        confirmLabel="switch"
        body={
          <p className="text-[14px]">
            You’ll move to {PLANS[other].name} ({local[other]?.total ?? formatPrice(PLANS[other].amount)} per {PLANS[other].interval}). Paddle charges or credits the difference for the time left in this period straight away.
          </p>
        }
      />
      <Confirm
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          act('cancel', billing.cancel, `Cancelled. Plus stays until ${fmtDate(e?.periodEnd)} and won’t renew.`);
        }}
        title="Cancel StudyLand Plus?"
        confirmLabel="cancel subscription"
        body={
          <div className="flex flex-col gap-2 text-[14px]">
            <p>Plus stays on until <b>{fmtDate(e?.periodEnd)}</b>, and you won’t be charged again.</p>
            <p>After that you keep everything: your houses, every Plus piece you own and placed, your outfits, companions, rooms and coats. You just won’t be able to pick new Plus things.</p>
          </div>
        }
      />
    </div>
  );
}

const INVOICE_STATUS: Record<string, string> = {
  completed: 'paid',
  paid: 'paid',
  payment_failed: 'failed',
  refunded: 'refunded',
  partially_refunded: 'part refunded',
  past_due: 'overdue',
};
