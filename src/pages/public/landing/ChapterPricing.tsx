/**
 * Pricing on the landing page: Free and StudyLand Plus side by side, told
 * plainly. Prices come from src/game/plans.ts (the same config the app and
 * the database use). No countdowns, no "was" prices, no fake scarcity.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { PLANS, formatPrice, perMonth, yearlySavingPct } from '@/game/plans';
import { PlusStar } from '@/features/plus/PlusMark';

const FREE = [
  'Unlimited focus sessions and planner',
  'Your own land, house and garden',
  'Town, friends and study rooms (host up to 6)',
  'Community, achievements and Study Points',
  'Progress for the last 90 days',
];
const PLUS = [
  'Everything in Free',
  '9 more study places, and friends join free',
  'Atelier and Wisteria Garden collections',
  'Plus wardrobe, companions, coats and sounds',
  'All 9 animated focus activities',
  'A year of progress and insights',
  'Host study rooms for up to 12 people',
];

function List({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5 text-[15px]">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-[#1d2a24] bg-[#e7f3df]">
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
  const plan = yearly ? PLANS['plus-yearly'] : PLANS['plus-monthly'];
  const save = yearlySavingPct();
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="relative z-[5] bg-[#fff6ee] px-5 pb-28 pt-6">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl text-center [&_.lw-eyebrow]:justify-center">
          <p className="lw-eyebrow"><span className="lw-eyebrow-n" aria-hidden>✦</span><span className="lw-eyebrow-t">pricing</span></p>
          <h2 id="pricing-h" className="lw-title-ink lw-h2">
            Free to study. <span className="sl-mark">Plus</span> if you love it.
          </h2>
          <p className="lw-lede mx-auto mt-4 text-[#3b4a42]">Everything you need to study is free, forever. Plus adds places, collections and keepsakes, and helps us keep StudyLand growing.</p>
        </div>

        <div className="mt-8 flex justify-center">
          <div role="radiogroup" aria-label="Billing period" className="lw-paper flex gap-1 rounded-full p-1">
            {[
              [true, `yearly${save ? ` · ${save}% less` : ''}`],
              [false, 'monthly'],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={yearly === v}
                onClick={() => setYearly(v as boolean)}
                className={`rounded-full px-4 py-1.5 font-display text-[0.95rem] font-bold transition ${yearly === v ? 'bg-[#1d2a24] text-[#fff8ec]' : 'text-[#1d2a24] hover:bg-[#1d2a24]/5'}`}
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
              <p className="mt-2 text-[14px] text-[#5b6a62]">No card, no trial, no limits on studying.</p>
            </div>
            <List items={FREE} />
            <Link to={start} className="lw-btn lw-btn-ghost mt-auto h-14 justify-center">
              start for free
            </Link>
          </article>

          <article className="lw-paper relative flex flex-col gap-5 rounded-[2rem] bg-[color-mix(in_srgb,#ffd23f_16%,#fff8ec)] p-7">
            <div>
              <h3 className="flex items-center gap-2 font-display text-[1.5rem] font-bold">
                <PlusStar size={22} title={null} /> StudyLand Plus
              </h3>
              <p className="mt-1 font-display text-[2.6rem] font-bold leading-none tabular-nums">
                {formatPrice(plan.amount)}
                <span className="ml-1 text-[1rem] font-semibold text-[#5b6a62]">/ {plan.interval}</span>
              </p>
              <p className="mt-2 text-[14px] text-[#5b6a62]">{yearly ? `About ${formatPrice(perMonth(plan))} a month, billed once a year.` : 'Billed monthly. Cancel any month.'}</p>
            </div>
            <List items={PLUS} />
            {/* Plus is added from inside the app (it needs an account), so this starts the world first */}
            <Link to={start} className="lw-btn lw-btn-primary mt-auto h-14 justify-center">
              start, add plus anytime
            </Link>
          </article>
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-relaxed text-[#5b6a62]">
          Prices in USD; your local currency and any tax are shown at checkout. Plus renews automatically until you cancel, and you can cancel any time in Settings. When Plus ends you keep everything you made. Plus is bought by an adult; younger players can enjoy everything free.{' '}
          <Link to="/pricing" className="underline underline-offset-2">
            See every feature, side by side
          </Link>
        </p>
      </div>
    </section>
  );
}
