/**
 * StudyLand Plus pages: pricing & comparison, checkout review, payment
 * success / not completed, and Settings → Subscription (current plan, billing
 * history, change plan, cancel, resume, restore, expired state).
 *
 * Everything shown about a subscription comes from the server (my_billing);
 * these pages never decide that someone has Plus.
 */
import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Check, ExternalLink, Minus, RotateCcw } from 'lucide-react';
import { Button, Card, Confirm, EmptyState, Notice, PageHeader, Skeleton } from '@/components/ui';
import { CritterArt } from '@/assets/critters';
import { useGame } from '@/stores/game';
import { seesPlus, usePlus } from '@/stores/plus';
import { useAuth } from '@/stores/auth';
import { billing, type BillingSnapshot } from '@/services/billing';
import { featureOn } from '@/game/features';
import { track } from '@/services/analytics';
import { COMPARE, PURCHASE_RULES, formatPrice } from '@/game/plans';
import { CheckoutAction } from '@/features/plus/Paywall';
import { quote, taxLine, useLocalPrices, usePlans, type Paid } from '@/features/plus/prices';
import { TrialOffer, trialDay } from '@/features/plus/TrialOffer';
import { ExplorePlus, HouseCompare } from '@/features/plus/Explore';
import { Near } from '@/components/Near';
import { FeaturePreview } from '@/features/plus/previews';
import { TrialChip } from '@/features/plus/TrialChip';
import { tries, type FeatureId } from '@/game/access';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { COATS } from '@/features/plus/coats';
import { PlusStar, PlusWordmark } from '@/features/plus/PlusMark';
import { cn } from '@/lib/utils';
import { checkoutPath, rememberNext } from '@/lib/returnTo';
import { cloudEnabled } from '@/services/supabase';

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
            <Fragment key={r.label}>
            {(i === 0 || COMPARE[i - 1].group !== r.group) && (
              <tr>
                <th colSpan={3} scope="colgroup" className={cn('pb-1 text-left text-[12px] font-semibold uppercase tracking-wide text-muted', i ? 'pt-5' : 'pt-1')}>
                  {r.group === 'plus' ? 'What Plus adds' : 'In both plans'}
                </th>
              </tr>
            )}
            <tr>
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
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What can be tried on Free, and how often: read from the same registry the app enforces. */
const TRY_FREE: Array<{ feature: FeatureId; title: string; line: string }> = [
  { feature: 'focus-activities', title: 'Focus activities', line: 'Garden, paint or fish through a whole session.' },
  { feature: 'study-places', title: 'Plus study places', line: 'Host a session in rainy Tokyo or a winter lodge.' },
  { feature: 'companion-outings', title: 'Companion outings', line: 'Picnics, stargazing, snow days and the sea.' },
  { feature: 'custom-weather', title: 'Custom weather', line: 'Rain, snow, mist or shooting stars over your land.' },
  { feature: 'seasons', title: 'Seasons', line: 'One visit each to spring, summer, autumn and winter.' },
  { feature: 'exterior-previews', title: 'Plus exteriors', line: 'See them on your own house before anything else.' },
];
const ACTIVITY_WORD: Partial<Record<FeatureId, string>> = { seasons: '1 free visit each' };

function TryFree({ showLeft }: { showLeft: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
      {TRY_FREE.map((t) => (
        <li key={t.feature} className="sl-surface flex flex-col overflow-hidden !rounded-tile">
          <FeaturePreview feature={t.feature} className="aspect-[16/10] w-full" />
          <div className="flex flex-1 flex-col gap-1 px-3.5 py-3">
            <p className="font-display text-[1.05rem] font-bold leading-tight">{t.title}</p>
            <p className="text-[13px] leading-snug text-muted">{t.line}</p>
            <div className="mt-auto pt-1.5">
              {showLeft && t.feature !== 'seasons' ? <TrialChip feature={t.feature} /> : <span className="inline-flex rounded-full bg-[var(--sl-honey)] px-2.5 py-1 text-[12px] font-semibold leading-none text-[#1d2a24]">{ACTIVITY_WORD[t.feature] ?? tries(t.feature)}</span>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const FAQ: Array<[string, string]> = [
  ['Does studying ever need Plus?', 'No. The focus timer, planner, tasks, Study Points, joining friends’ study rooms, privacy, safety and accessibility are free, with no limit on how much you study.'],
  ['How do the free tries work?', 'They’re counted on your account, not your device, and you always see how many are left before you start. There’s no card and nothing turns into a subscription. A session you stop in its first five minutes doesn’t count.'],
  ['Does Plus help me earn more?', 'No. Study Points, hours studied and achievements work the same for everyone. You buy Plus pieces with points you earned by studying; Plus never sells points.'],
  ['What happens if Plus ends?', 'Nothing you made disappears. Your house with all its rooms and storeys, your land, furniture, companions, outfits and saved designs stay exactly as they are. The Free limits apply again to anything new.'],
  ['How do I cancel?', 'Settings → Subscription → Cancel, or from Paddle’s billing portal. Plus stays until the end of the period you paid for and won’t renew.'],
  ['Who handles payment and tax?', 'Paddle, our authorised reseller, processes payments, adds the right tax for where you live and sends your receipts. StudyLand never sees or stores your card details.'],
  ['Refunds?', 'If something isn’t right, contact us or Paddle. If a payment is refunded, Plus for that period ends; everything you made stays.'],
  ['Can teens subscribe?', 'A parent or guardian buys Plus from their own adult account. StudyLand never shows a checkout to younger players.'],
];

/**
 * One click to pay: `/app/plus?checkout=plus-yearly` opens the secure checkout by itself as
 * soon as an adult is signed in (this is where sign-up and onboarding return a buyer to).
 * Only once per visit, never for someone who already has Plus, never during loading.
 */
function useAutoCheckout(setPlan: (p: Paid) => void) {
  const [params, setParams] = useSearchParams();
  const want = params.get('checkout');
  const user = useAuth((s) => s.user);
  const age = useGame((s) => s.profile.ageGroup);
  const loaded = usePlus((s) => s.loaded);
  const start = usePlus((s) => s.startCheckout);
  useEffect(() => {
    if (want !== 'plus-monthly' && want !== 'plus-yearly') return;
    setPlan(want);
    if (!user || !loaded) return;
    const next = new URLSearchParams(params);
    next.delete('checkout');
    setParams(next, { replace: true });
    if (!cloudEnabled || !billing.checkoutReady() || !(PURCHASE_RULES.canCheckout as readonly string[]).includes(age ?? '')) return;
    // re-read this account's entitlements first: what's in memory may still be the guest's
    void usePlus
      .getState()
      .refresh()
      .then((ent) => {
        if (!ent.paid && ent.status !== 'paused' && ent.status !== 'past_due') void start(want);
      })
      .catch(() => undefined);
  }, [want, user, loaded, age, params, setParams, setPlan, start]);
}

/** Pricing: comparison, plans, previews and FAQ. Used in the app (/app/plus) and on the website (/pricing). */
export function PlusPage({ publicSite = false }: { publicSite?: boolean }) {
  return publicSite ? <PlusPageBody publicSite /> : <AdultsAndTeens><PlusPageBody /></AdultsAndTeens>;
}

const FREE_LIST = ['Unlimited studying', 'Your own cozy cottage', 'One adorable companion', 'Starter furniture and outfits', 'Study with friends', 'Your last 7 days of progress, and all-time totals', 'Free tries of most Plus features'];
const PLUS_LIST = ['Everything in Free', 'Three storeys and a full estate', 'All 14 companions, three out at once', 'Every furniture collection and house style', 'Host study sessions without a limit', 'Nine more places to study', 'Your own weather and seasons', 'Revision planner, reports and full history', ...(featureOn('sharedHomes') ? ['A shared home for you and three friends'] : [])];

function PlanList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2 text-[15px]">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <Check className="mt-1 h-4 w-4 shrink-0 text-[var(--sl-green-deep)]" strokeWidth={3.2} /> {t}
        </li>
      ))}
    </ul>
  );
}

function PlusPageBody({ publicSite = false }: { publicSite?: boolean }) {
  const [plan, setPlan] = useState<Paid>('plus-yearly');
  const { plans, ready } = usePlans();
  const local = useLocalPrices();
  const ent = usePlus((s) => s.ent);
  const user = useAuth((s) => s.user);
  useAutoCheckout(setPlan);
  useEffect(() => track('pricing-viewed', { screen: publicSite ? 'website' : 'app' }), [publicSite]);
  const current = user ? (ent.plus ? 'plus' : 'free') : null;
  const q = quote(plan, plans, local);
  const yearly = plan === 'plus-yearly';
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 pb-10">
      <section className="flex flex-col items-center gap-6">
        <div className="max-w-2xl text-center">
          {/* the app's sky goes dark at night; the website's page is always cream */}
          <h1 className={cn('text-[2.5rem] md:text-[3.4rem]', publicSite ? 'sl-display' : 'sl-world-title font-display font-bold leading-[1.02] tracking-tight')}>
            Your little world, {publicSite ? <span className="sl-mark">your way</span> : 'your way'}.
          </h1>
          <p className={cn('mx-auto mt-3 max-w-xl text-[1.05rem]', !publicSite && 'rounded-2xl bg-card px-4 py-2')}>Start free and grow at your own pace. Unlock even more ways to make StudyLand yours with Plus.</p>
        </div>
        {ent.paid && (
          <Notice tone="success" title="You have StudyLand Plus" action={<Link to="/app/settings/subscription"><Button size="sm" variant="secondary">manage subscription</Button></Link>}>
            {ent.cancelAtPeriodEnd ? `It ends on ${fmtDate(ent.periodEnd)} and won’t renew.` : `It renews on ${fmtDate(ent.nextBilledAt ?? ent.periodEnd)}.`}
          </Notice>
        )}
        {ent.status === 'trial' && ent.periodEnd && (
          <Notice tone="success" title="Your free Plus week is on">
            It ends by itself on {trialDay(ent.periodEnd)}. Nothing is charged unless you choose a plan below.
          </Notice>
        )}

        <div role="radiogroup" aria-label="Billing period" className="sl-surface flex gap-1 !rounded-full p-1">
          {(['plus-monthly', 'plus-yearly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={plan === p}
              onClick={() => setPlan(p)}
              className={cn('min-h-11 rounded-full px-5 font-display text-[1rem] font-bold transition-colors', plan === p ? 'bg-inkfill text-[var(--sl-card)]' : 'hover:bg-ink/5')}
            >
              {p === 'plus-monthly' ? 'Monthly' : `Yearly${q.save && ready ? ` · save ${q.save}%` : ''}`}
            </button>
          ))}
        </div>

        <div className="grid w-full max-w-4xl gap-5 md:grid-cols-2">
          <article className="sl-surface flex flex-col gap-5 !rounded-sheet p-6 md:p-7">
            <header>
              <h2 className="font-display text-[1.45rem] font-bold">StudyLand Free</h2>
              <p className="mt-2 font-display text-[2.7rem] font-bold leading-none">
                $0 <span className="text-[1rem] font-semibold text-muted">forever</span>
              </p>
              <p className="mt-2 text-[14px] text-muted">No credit card required.</p>
            </header>
            <PlanList items={FREE_LIST} />
            <div className="mt-auto">
              {current === 'free' ? (
                <p className="rounded-full bg-bg2 py-3 text-center font-semibold">Your plan</p>
              ) : user ? null : (
                <Link to="/onboarding">
                  <Button size="lg" variant="secondary" className="w-full">
                    Start for free
                  </Button>
                </Link>
              )}
            </div>
          </article>

          <article className="sl-surface flex flex-col gap-5 !rounded-sheet !bg-[color-mix(in_srgb,var(--sl-honey)_22%,var(--sl-card))] p-6 md:p-7">
            <header>
              <h2 className="flex items-center gap-2 font-display text-[1.45rem] font-bold">
                <PlusStar size={21} title={null} /> StudyLand Plus
              </h2>
              <p className="mt-2 font-display text-[2.7rem] font-bold leading-none tabular-nums" aria-live="polite">
                {ready ? q.monthly : <Skeleton className="inline-block h-10 w-28" />} <span className="text-[1rem] font-semibold text-muted">{yearly ? '/ month equivalent' : '/ month'}</span>
              </p>
              <p className="mt-2 text-[14px] font-semibold">{ready ? (yearly ? `${q.total} billed once a year.` : `${q.total} billed every month.`) : 'One moment…'}</p>
            </header>
            <PlanList items={PLUS_LIST} />
            <div className="mt-auto flex flex-col gap-2.5">
              {publicSite && !user ? (
                <>
                  <Link to="/signup" state={{ next: checkoutPath(plan) }} onClick={() => rememberNext(checkoutPath(plan))}>
                    <Button size="lg" className="w-full">
                      <PlusStar size={16} title={null} /> Get Plus {yearly ? 'yearly' : 'monthly'}
                    </Button>
                  </Link>
                  <p className="text-center text-[12.5px] text-muted">You’ll create a free account, then the secure checkout opens.</p>
                </>
              ) : (
                <CheckoutAction plan={plan} />
              )}
              <TrialOffer />
            </div>
          </article>
        </div>
        <p className="max-w-2xl rounded-2xl bg-card px-4 py-2 text-center text-[13px] text-muted">
          {plans[plan].renewal} {taxLine(local)} When Plus ends you keep everything you made and bought.
        </p>
      </section>

      <section aria-labelledby="cottages" className="flex flex-col gap-4">
        <div>
          <h2 id="cottages" className="sl-world-title font-display text-[1.9rem] font-bold">One cottage, two ways to grow.</h2>
          <p className="mt-2 w-fit rounded-2xl bg-card px-3 py-1 text-[14px] text-muted">Drag the handle. Both are built from real pieces, bought with Study Points.</p>
        </div>
        <div className="sl-surface overflow-hidden !rounded-sheet">
          <Near surface="" className="h-[21rem] md:h-[32rem]">
            <HouseCompare className="h-[21rem] md:h-[32rem]" />
          </Near>
        </div>
      </section>

      <section aria-labelledby="explore" className="flex flex-col gap-4">
        <h2 id="explore" className="sl-world-title font-display text-[1.9rem] font-bold">Have a look around.</h2>
        <Near className="h-[38rem] md:h-[31rem]">
          <ExplorePlus />
        </Near>
      </section>

      <section aria-labelledby="try" className="flex flex-col gap-4">
        <div>
          <h2 id="try" className="sl-world-title font-display text-[1.9rem] font-bold">Try it before you decide.</h2>
          <p className="mt-2 w-fit rounded-2xl bg-card px-3 py-1 text-[14px] text-muted">On every free account. No card, and nothing starts by itself.</p>
        </div>
        <Near className="h-[44rem] md:h-[36rem]">
          <TryFree showLeft={!!user && !ent.plus} />
        </Near>
      </section>

      <section aria-labelledby="cmp" className="flex flex-col gap-4">
        <h2 id="cmp" className="sl-world-title font-display text-[1.9rem] font-bold">Free and Plus, side by side.</h2>
        <Card className="p-4 md:p-6">
          <CompareTable current={current} />
        </Card>
      </section>

      <section aria-labelledby="faq" className="flex flex-col gap-3">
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
  return <AdultsAndTeens><CheckoutPageBody /></AdultsAndTeens>;
}

function CheckoutPageBody() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const plan = (params.get('plan') === 'plus-monthly' ? 'plus-monthly' : 'plus-yearly') as Paid;
  const { plans } = usePlans();
  const p = plans[plan];
  const local = useLocalPrices();
  const ent = usePlus((s) => s.ent);
  if (ent.paid) return <Navigate2 to="/app/settings/subscription" />;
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
            {quote(plan, plans, local).total} every {p.interval}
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

/** Under-13s never see plans or a checkout, even by typing the address. */
function AdultsAndTeens({ children }: { children: React.ReactNode }) {
  const age = useGame((s) => s.profile.ageGroup);
  return seesPlus(age) ? <>{children}</> : <Navigate2 to="/app" />;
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
  trial: 'Your free Plus week',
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
  return <AdultsAndTeens><SubscriptionPageBody /></AdultsAndTeens>;
}

function SubscriptionPageBody() {
  const user = useAuth((s) => s.user);
  const refreshEnt = usePlus((s) => s.refresh);
  const live = usePlus((s) => s.ent);
  const [snap, setSnap] = useState<BillingSnapshot | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const local = useLocalPrices();
  const { plans } = usePlans();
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
  const plan = sub ? plans[sub.plan_id] : null;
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
            {plan && e?.paid && (
              <>
                <dt className="text-muted">Plan</dt>
                <dd>
                  {plan.name} · {sub!.earlier_price || !local[sub!.plan_id as Paid] ? formatPrice(sub!.agreed_amount ?? plan.amount, sub!.agreed_currency ?? plan.currency) : local[sub!.plan_id as Paid]!.total} per {interval}
                  {sub!.earlier_price && <span className="block text-[12.5px] text-muted">The price you joined at. It stays until you choose a different plan.</span>}
                </dd>
                <dt className="text-muted">Billing</dt>
                <dd>{interval === 'year' ? 'Yearly' : 'Monthly'}</dd>
              </>
            )}
            {e?.paid && !e.cancelAtPeriodEnd && renews && (
              <>
                <dt className="text-muted">Renews</dt>
                <dd>{fmtDate(renews)}</dd>
              </>
            )}
            {status === 'trial' && e?.periodEnd && (
              <>
                <dt className="text-muted">Ends</dt>
                <dd>
                  {trialDay(e.periodEnd)} <span className="text-muted">(by itself, nothing is charged)</span>
                </dd>
              </>
            )}
            {e?.paid && e.cancelAtPeriodEnd && (
              <>
                <dt className="text-muted">Ends</dt>
                <dd>
                  {fmtDate(e.scheduledChange?.effective_at ?? e.periodEnd)} <span className="text-muted">(won’t renew)</span>
                </dd>
              </>
            )}
          </dl>
          <p className="mt-2 text-[14px] text-muted">
            {status === 'trial' && 'Everything in Plus is open. There’s no card on file and nothing to cancel. Whatever you make this week is yours to keep.'}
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
          {!e?.paid && status !== 'paused' && status !== 'past_due' && (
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
          {e?.paid && e.cancelAtPeriodEnd && (
            <Button loading={busy === 'resume'} onClick={() => act('resume', billing.resume, 'Plus will renew as before.')}>
              keep plus
            </Button>
          )}
          {e?.paid && !e.cancelAtPeriodEnd && status !== 'past_due' && (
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
          act('switch', () => billing.switchPlan(other), `Switched to ${plans[other].name}.`);
        }}
        title={`Switch to ${other === 'plus-yearly' ? 'yearly' : 'monthly'}?`}
        confirmLabel="switch"
        body={
          <p className="text-[14px]">
            You’ll move to {plans[other].name} at today’s price ({quote(other, plans, local).total} per {plans[other].interval}).{sub?.earlier_price && ' The price you joined at won’t be available again.'} Paddle charges or credits the difference for the time left in this period straight away.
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
