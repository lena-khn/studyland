/**
 * Pricing on the landing page: Free and StudyLand Plus side by side, told
 * plainly. Prices come from `usePlans` (what checkout really sells). No countdowns, no "was" prices, no fake scarcity.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { freeLimit } from '@/game/access';
import { quote, usePlans } from '@/features/plus/prices';
import { PlusStar } from '@/features/plus/PlusMark';
import { checkoutPath, rememberNext } from '@/lib/returnTo';
import { useAuth } from '@/stores/auth';
import { cloudEnabled } from '@/services/supabase';

const FREE = [
  'Unlimited focus sessions, planner and tasks',
  `A cottage with up to ${freeLimit('house-rooms')} rooms and a starter collection`,
  'One companion, yours for good',
  `Join any friend’s study room, host ${freeLimit('host-sessions')} a week`,
  'Free tries of Plus activities, places, weather and more',
];
const PLUS = [
  'Three storeys, unlimited rooms and a full estate',
  'Every furniture, garden and exterior collection',
  'All 14 companions, their coats and outings',
  'Weather and seasons over your land',
  '9 more study places, and unlimited hosting',
  'The whole wardrobe, every sound, your full history',
];

function List({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5 text-[15px]">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line bg-[#e7f3df]">
            <Check className="h-3 w-3" strokeWidth={3.2} />
          </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

export function ChapterPricing({ start }: { start: string }) {
  const [yearly, setYearly] = useState(true);
  const { plans, ready } = usePlans();
  const q = quote(yearly ? 'plus-yearly' : 'plus-monthly', plans);
  const save = ready ? q.save : 0;
  const user = useAuth((s) => s.user);
  const buy = checkoutPath(yearly ? 'plus-yearly' : 'plus-monthly');
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="relative z-[5] bg-[#fff6ee] px-5 pb-28 pt-6">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl text-center [&_.lw-eyebrow]:justify-center">
          <p className="lw-eyebrow"><span className="lw-eyebrow-n" aria-hidden>✦</span><span className="lw-eyebrow-t">pricing</span></p>
          <h2 id="pricing-h" className="lw-title-ink lw-h2">
            Simple pricing, <span className="sl-mark">built around focus</span>.
          </h2>
          <p className="lw-lede mx-auto mt-4 text-[#3b4a42]">Start free and study at your own pace. Plus adds more places to study, more to build and deeper insights.</p>
        </div>

        <div className="mt-8 flex justify-center">
          <div role="radiogroup" aria-label="Billing period" className="lw-paper flex gap-1 rounded-full p-1">
            {[
              [true, `yearly${save ? ` · save ${save}%` : ''}`],
              [false, 'monthly'],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={yearly === v}
                onClick={() => setYearly(v as boolean)}
                className={`rounded-full px-4 py-1.5 font-display text-[0.95rem] font-bold transition ${yearly === v ? 'bg-[#303832] text-[#fff8ec]' : 'text-ink hover:bg-[#303832]/5'}`}
              >
                {label as string}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <article className="lw-paper flex flex-col gap-5 rounded-[2rem] p-7">
            <div>
              <h3 className="font-display text-[1.5rem] font-bold">StudyLand</h3>
              <p className="mt-1 font-display text-[2.6rem] font-bold leading-none">
                $0
                <span className="ml-1 text-[1rem] font-semibold text-[#5b6a62]">forever</span>
              </p>
              <p className="mt-2 text-[14px] text-[#5b6a62]">No card, and no limits on studying.</p>
            </div>
            <List items={FREE} />
            <Link to={start} className="lw-btn lw-btn-ghost mt-auto h-14 justify-center">
              start for free
            </Link>
          </article>

          <article className="lw-paper relative flex flex-col gap-5 rounded-[2rem] bg-[color-mix(in_srgb,#f3d889_16%,#fff8ec)] p-7">
            <div>
              <h3 className="flex items-center gap-2 font-display text-[1.5rem] font-bold">
                <PlusStar size={22} title={null} /> StudyLand Plus
              </h3>
              <p className="mt-1 font-display text-[2.6rem] font-bold leading-none tabular-nums">
                {ready ? q.monthly : '…'}
                <span className="ml-1 text-[1rem] font-semibold text-[#5b6a62]">{yearly ? '/ month equivalent' : '/ month'}</span>
              </p>
              <p className="mt-2 text-[14px] text-[#5b6a62]">{!ready ? 'One moment…' : yearly ? `${q.total} billed once a year. Cancel any time.` : 'Billed monthly. Cancel any month.'}</p>
            </div>
            <List items={PLUS} />
            {/* Plus needs an account: signed-out buyers make one first, then checkout opens by itself */}
            {cloudEnabled ? (
              <Link to={user ? buy : '/signup'} state={user ? undefined : { next: buy }} onClick={() => !user && rememberNext(buy)} className="lw-btn lw-btn-primary mt-auto h-14 justify-center">
                get plus · {yearly ? 'yearly' : 'monthly'}
              </Link>
            ) : (
              <Link to={start} className="lw-btn lw-btn-primary mt-auto h-14 justify-center">
                start, add plus anytime
              </Link>
            )}
          </article>
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-relaxed text-[#5b6a62]">
          Prices in USD; your local currency and any tax are shown at checkout. Plus renews automatically until you cancel, and you can cancel any time in Settings. When Plus ends you keep everything you made. Plus is bought by an adult; younger players can enjoy everything free.{' '}
          <Link to="/pricing" className="underline underline-offset-2">
            Look around Plus and compare every feature
          </Link>
        </p>
      </div>
    </section>
  );
}
