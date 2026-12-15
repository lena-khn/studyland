/**
 * The StudyLand Plus invitation. Not a pricing modal: a small illustrated
 * window into what Plus adds to *your* world, with the price told plainly.
 *
 * Rules (product): it opens only when someone picks a Plus thing or asks for
 * Plus; it never opens during focus; the close button is always the first
 * thing a keyboard reaches; no countdowns, no "was" prices, no pre-ticked
 * boxes. Children never see it; teens see it without a checkout.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { CritterArt } from '@/assets/critters';
import { ItemThumb } from '@/assets/registry';
import { Button } from '@/components/ui';
import { useGame } from '@/stores/game';
import { usePlus, type PaywallContext } from '@/stores/plus';
import { useAuth } from '@/stores/auth';
import { cloudEnabled } from '@/services/supabase';
import { billing, type LocalPrices } from '@/services/billing';
import { PLANS, PLUS_HIGHLIGHTS } from '@/game/plans';
import { quote, taxLine, useLocalPrices, usePlans, type Paid } from './prices';
import { KIND_COPY, rememberDismissed, wasDismissed } from './paywallCopy';
import { TrialOffer } from './TrialOffer';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { PLUS_PLACES } from '@/features/studyroom/themes';
import { COATS } from './coats';
import { LockGlyph, PlusStar, PlusWordmark } from './PlusMark';
import { useReducedMotion, SPRING } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { checkoutPath, rememberNext } from '@/lib/returnTo';
import { FeaturePreview, LIMIT_COPY, hasPreview } from './previews';
import { rule, type FeatureId } from '@/game/access';
import { useAllowance } from '@/stores/plus';

const SHOWCASE = ['tokyo-rain', 'winter-lodge', 'sakura-garden', 'midnight-library'];

/** Plan choice shared by the paywall and the pricing page. */
export function PlanPicker({ value, onChange, plans = PLANS, local = {} }: { value: Paid; onChange: (p: Paid) => void; plans?: typeof PLANS; local?: LocalPrices }) {
  const y = quote('plus-yearly', plans, local);
  const m = quote('plus-monthly', plans, local);
  const opts: Array<{ id: Paid; title: string; price: string; note: string }> = [
    { id: 'plus-yearly', title: 'Yearly', price: `${y.total} / year`, note: `about ${y.monthly} a month${y.save ? ` · ${y.save}% less than paying monthly` : ''}` },
    { id: 'plus-monthly', title: 'Monthly', price: `${m.total} / month`, note: 'cancel any month' },
  ];
  return (
    <div role="radiogroup" aria-label="Billing period" className="grid gap-2">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex items-center gap-3 rounded-tile px-3.5 py-2.5 text-left transition',
            value === o.id ? 'bg-[color-mix(in_srgb,var(--sl-honey)_28%,var(--sl-card))] shadow-[0_0_0_2px_var(--sl-outline),var(--sl-drop-sm)]' : 'bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_35%,transparent)] hover:shadow-[0_0_0_1.5px_var(--sl-outline)]',
          )}
        >
          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full ring-2 ring-[var(--sl-outline)]', value === o.id && 'bg-inkfill')}>{value === o.id && <span className="h-2 w-2 rounded-full bg-card" />}</span>
          <span className="flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[1.05rem] font-bold">{o.title}</span>
              <span className="font-display font-bold tabular-nums">{o.price}</span>
            </span>
            <span className="block text-[12.5px] text-muted">{o.note}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** The illustrated stage: a Plus place through a window, a coated companion and two Plus pieces. */
export function PlusStage({ focus, className }: { focus?: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const kind = useGame((s) => s.companion.kind);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced || focus) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % SHOWCASE.length), 5200);
    return () => window.clearInterval(t);
  }, [reduced, focus]);
  const place = SHOWCASE[i];
  const name = PLUS_PLACES.find((p) => p.id === place)?.name;
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <AnimatePresence initial={false}>
        <motion.div key={focus ? 'focus' : place} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 1.1, ease: [0.2, 0.8, 0.3, 1] }}>
          {focus ?? <PlaceVignette place={place} />}
        </motion.div>
      </AnimatePresence>
      {!focus && (
        <>
          {/* a companion in a Plus coat, and two pieces from the Atelier */}
          <motion.div className="absolute bottom-[3%] left-[5%] w-[22%]" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING.bouncy, delay: 0.25 }}>
            <CritterArt kind={kind} mood="happy" color={COATS[i % COATS.length].color} size={120} className="h-auto w-full drop-shadow-[2px_3px_0_rgba(29,42,36,.18)]" />
          </motion.div>
          <div className="pointer-events-none absolute bottom-[2%] right-[3%] flex w-[34%] items-end">
            <ItemThumb itemId="plus-glass-lamp" size={70} className="-mr-3 h-auto w-1/2" />
            <ItemThumb itemId="plus-reading-chair" size={90} className="h-auto w-[62%]" />
          </div>
          <span className="sl-sticker absolute left-3 top-3 rotate-[-2deg] px-2.5 py-0.5 text-[11px]">
            <PlusStar size={13} title={null} /> {name}
          </span>
        </>
      )}
    </div>
  );
}

function Ticks({ items }: { items: readonly string[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-[0.95rem] leading-snug">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--sl-honey)] ring-[1.5px] ring-[var(--sl-outline)]">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

/** What happened, and what stays free. */
function LimitNote({ feature }: { feature: FeatureId }) {
  const c = LIMIT_COPY[feature]!;
  const a = useAllowance(feature);
  const day = rule(feature).period === 'week' && a.resetsAt ? new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(a.resetsAt) : null;
  return (
    <div className="-mt-1 grid gap-1 text-[0.95rem]">
      <p className="font-semibold">{c.used}</p>
      <p className="text-muted">
        {c.free}
        {day && ` Next refill: ${day}.`}
      </p>
    </div>
  );
}

/** Signed out: trials are free, but they need somewhere to be counted. No card, no subscription. */
function AccountNeeded({ feature, title, onClose, returnTo }: { feature: FeatureId; title?: string; onClose: () => void; returnTo?: string }) {
  const nav = useNavigate();
  const r = rule(feature);
  const go = (to: '/signup' | '/login') => {
    const next = returnTo ?? '/app';
    onClose();
    rememberNext(next);
    nav(to, { state: { next } });
  };
  const n = r.free ?? 0;
  const free = r.period === 'total' || !n ? null : r.perKey ? 'Each one has a free visit.' : `You get ${n} free ${n === 1 ? 'go' : 'goes'}${r.period === 'week' ? ' every week' : ''}.`;
  return (
    <>
      <h2 id="pw-title" className="sl-display text-[1.9rem] sm:text-[2.2rem]">
        {title ?? LIMIT_COPY[feature]?.title ?? r.name}
      </h2>
      <p className="text-[0.98rem]">
        {free} To keep count, {free ? 'they’re' : 'it’s'} saved to a free account, along with your house and your points.
      </p>
      <p className="text-[0.95rem] text-muted">No card, and nothing starts by itself. When the free ones are used up, they’re simply used up.</p>
      <div className="flex flex-col gap-2">
        <Button size="lg" className="w-full" onClick={() => go('/signup')}>
          create a free account
        </Button>
        <Button variant="secondary" className="w-full" onClick={() => go('/login')}>
          I already have one
        </Button>
        <button type="button" onClick={onClose} className="sl-label py-1 text-sm text-muted hover:text-text">
          not now
        </button>
      </div>
    </>
  );
}

function Highlights() {
  return (
    <ul className="grid gap-2.5">
      {PLUS_HIGHLIGHTS.map((h) => (
        <li key={h.id} className="flex gap-2.5">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--sl-honey)] ring-[1.5px] ring-[var(--sl-outline)]">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          <span>
            <span className="block text-[0.95rem] font-semibold leading-tight">{h.title}</span>
            <span className="block text-[13px] leading-snug text-muted">{h.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Who may do what at checkout, as one line of honest copy + the action. */
export function CheckoutAction({ plan, compact }: { plan: Paid; compact?: boolean }) {
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const age = useGame((s) => s.profile.ageGroup);
  const ent = usePlus((s) => s.ent);
  const close = usePlus((s) => s.close);
  const start = usePlus((s) => s.startCheckout);
  const phase = usePlus((s) => s.flow.phase);
  // the card-free week has Plus but no subscription: it can still be turned into one
  if (ent.paid)
    return (
      <Button onClick={() => (close(), nav('/app/settings/subscription'))} variant="secondary" className="w-full">
        manage subscription
      </Button>
    );
  if (ent.status === 'paused' || ent.status === 'past_due')
    return (
      <Button onClick={() => (close(), nav('/app/settings/subscription'))} className="w-full">
        {ent.status === 'paused' ? 'resume your plus' : 'update your payment'}
      </Button>
    );
  if (age === 'teen' || age === 'child')
    return (
      <p className="rounded-tile bg-[color-mix(in_srgb,var(--sl-sky)_40%,var(--sl-card))] p-3 text-[13.5px] leading-snug">
        Plus is bought by a parent or guardian from their own adult account. Show them this page, or keep enjoying everything that’s free: studying never needs Plus.
      </p>
    );
  if (!cloudEnabled || !billing.checkoutReady())
    return <p className="rounded-tile bg-bg2 p-3 text-[13.5px] text-muted">Payments aren’t switched on for this copy of StudyLand yet. You can preview everything here.</p>;
  if (!user)
    return (
      <Button onClick={() => (close(), rememberNext(checkoutPath(plan)), nav('/signup', { state: { next: checkoutPath(plan) } }))} className="w-full" size={compact ? 'md' : 'lg'}>
        <PlusStar size={16} title={null} /> get plus · {plan === 'plus-yearly' ? 'yearly' : 'monthly'}
      </Button>
    );
  const busy = phase === 'opening' || phase === 'paying' || phase === 'verifying';
  return (
    <div className="flex flex-col gap-1.5">
      <Button onClick={() => start(plan)} loading={busy} className="w-full" size={compact ? 'md' : 'lg'}>
        <PlusStar size={16} title={null} /> upgrade to plus · {plan === 'plus-yearly' ? 'yearly' : 'monthly'}
      </Button>
      <p className="text-center text-[11.5px] leading-snug text-muted">
        By continuing you confirm you’re 18 or older and agree to the{' '}
        <Link to="/terms" onClick={close} className="underline underline-offset-2">
          Terms
        </Link>
        , including automatic renewal. Payment is handled securely by Paddle, our reseller.
      </p>
    </div>
  );
}

/** The global paywall, mounted once in the app layout. */
export function Paywall() {
  const ctx = usePlus((s) => s.paywall);
  const close = usePlus((s) => s.close);
  // the sheet keeps the context it opened with: while it animates out, the store's paywall is already null
  return createPortal(<AnimatePresence>{ctx && <PaywallSheet key="pw" ctx={ctx} onClose={close} />}</AnimatePresence>, document.body);
}

function PaywallSheet({ ctx, onClose }: { ctx: PaywallContext; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [plan, setPlan] = useState<Paid>('plus-yearly');
  const { plans } = usePlans();
  const local = useLocalPrices();
  const [again] = useState(() => wasDismissed(ctx));
  const dismiss = useCallback(() => {
    rememberDismissed(ctx);
    onClose();
  }, [ctx, onClose]);
  const limit = ctx.kind === 'limit' && ctx.feature ? { id: ctx.feature, copy: LIMIT_COPY[ctx.feature] } : null;
  const copy = ctx.kind !== 'general' && ctx.kind !== 'limit' && ctx.title ? KIND_COPY[ctx.kind] : null;
  const called = (t: string) => t.replace('{name}', ctx.title ?? '');
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dismiss();
    window.addEventListener('keydown', k);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = o;
    };
  }, [dismiss]);
  const renewal = useMemo(() => plans[plan].renewal, [plan, plans]);
  return (
    <motion.div className="fixed inset-0 z-[80] grid place-items-end sm:place-items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-[#1d2a24]/45" onClick={dismiss} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pw-title"
        className="relative grid max-h-[94dvh] w-full max-w-[60rem] overflow-hidden rounded-t-sheet bg-card shadow-[0_0_0_var(--sl-line)_var(--sl-outline),var(--sl-drop)] sm:rounded-sheet md:grid-cols-[1.05fr_1fr]"
        initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0, rotate: -0.6 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        exit={reduced ? { opacity: 0 } : { y: 24, opacity: 0 }}
        transition={SPRING.soft}
      >
        <button type="button" onClick={dismiss} autoFocus className="sl-ctl absolute right-3 top-3 z-10 grid place-items-center" aria-label="Close, not now">
          <X className="h-5 w-5" />
        </button>
        {/* the window into Plus */}
        <div className="relative min-h-[13rem] border-b-[length:var(--sl-line)] border-[var(--sl-outline)] md:min-h-0 md:border-b-0 md:border-r-[length:var(--sl-line)]">
          <PlusStage
            className="absolute inset-0"
            focus={
              ctx.kind === 'environment' && ctx.id ? (
                <PlaceVignette place={ctx.id} />
              ) : limit && !ctx.preview && hasPreview(limit.id) ? (
                <FeaturePreview feature={limit.id} className="h-full w-full" />
              ) : ctx.kind === 'item' && ctx.id?.startsWith('permit-') ? (
                <FeaturePreview feature="storeys" className="h-full w-full" />
              ) : ctx.preview ? (
                <div className="relative grid h-full w-full place-items-center overflow-hidden p-6">
                  {/* the chosen thing, in a warm room: a soft spotlight over a Plus place */}
                  <div className="absolute inset-0 opacity-45">
                    <PlaceVignette place="bookstore" />
                  </div>
                  <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_58%,color-mix(in_srgb,var(--sl-card)_92%,transparent)_0%,color-mix(in_srgb,var(--sl-card)_70%,transparent)_55%,transparent_100%)]" />
                  <motion.div className="relative" initial={reduced ? false : { y: 14, scale: 0.94, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ ...SPRING.bouncy, delay: 0.1 }}>
                    {ctx.preview}
                  </motion.div>
                  <span className="sl-sticker absolute left-3 top-3 rotate-[-2deg] px-2.5 py-0.5 text-[11px]">
                    <PlusStar size={13} title={null} /> preview <LockGlyph size={11} />
                  </span>
                </div>
              ) : undefined
            }
          />
        </div>
        {/* the words */}
        <div className="sl-scroll flex flex-col gap-4 overflow-y-auto p-5 sm:p-7">
          {ctx.need === 'account' && limit ? (
            <AccountNeeded feature={limit.id} title={ctx.title} onClose={onClose} returnTo={ctx.returnTo} />
          ) : (
          <>
          <PlusWordmark className="text-[0.95rem]" />
          <h2 id="pw-title" className="sl-display text-[1.9rem] sm:text-[2.2rem]">
            {limit ? (
              limit.copy?.title ?? rule(limit.id).name
            ) : copy ? (
              called(copy.title)
            ) : (
              <>
                Let your little world grow <span className="sl-mark">a bit bigger</span>.
              </>
            )}
          </h2>
          {limit?.copy ? <LimitNote feature={limit.id} /> : copy ? <p className="-mt-1 text-[0.95rem] text-muted">{called(copy.body)}</p> : <p className="-mt-1 text-[0.95rem] text-muted">Studying stays free, always. Plus is the rest of the world: more to build, more company, more places to go.</p>}
          {again ? null : limit?.copy ? <Ticks items={limit.copy.plus} /> : copy ? <Ticks items={copy.plus} /> : <Highlights />}
          <TrialOffer onStarted={onClose} />
          <PlanPicker value={plan} onChange={setPlan} plans={plans} local={local} />
          <div className="flex flex-col gap-2">
            <CheckoutAction plan={plan} />
            <button type="button" onClick={dismiss} className="sl-label min-h-11 py-1 text-sm hover:underline">
              {copy ? copy.stay : limit ? 'Carry on with Free' : 'Not now'}
            </button>
          </div>
          <p className="text-[12px] leading-snug text-muted">
            {renewal} {taxLine(local)} When Plus ends you keep everything you made and bought.{' '}
            <Link to="/app/plus" onClick={onClose} className="underline underline-offset-2">
              Compare plans
            </Link>{' '}
            ·{' '}
            <Link to="/app/settings/subscription" onClick={onClose} className="underline underline-offset-2">
              Restore or manage
            </Link>{' '}
            ·{' '}
            <Link to="/terms" onClick={onClose} className="underline underline-offset-2">
              Terms
            </Link>
          </p>
          </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
