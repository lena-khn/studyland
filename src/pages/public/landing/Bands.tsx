/**
 * The paper sections between the illustrated chapters: how it works, how it grows, who keeps you
 * company, and the questions people ask. Same cream page, no scroll choreography, so they're quick to
 * read and work the same for everyone.
 */
import { lazy, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { CritterArt, type CritterKind } from '@/assets/critters';
import { COMPANIONS } from '@/assets/characters';
import { PERSONALITY } from '@/game/companions';
import { isPlus } from '@/game/plans';
import { freeLimit } from '@/game/access';
import { Near } from '@/components/Near';
import { SPRING } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ScrollTrigger } from './motion';
import { useLanding } from './stage';

const PlayDemo = lazy(() => import('./WorldDemo').then((m) => ({ default: m.PlayDemo })));
const Growth = lazy(() => import('./WorldDemo').then((m) => ({ default: m.Growth })));

/** The real section is in place: let the scroll-driven chapters below measure the page again. */
function Settled() {
  useEffect(() => {
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 60);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}

function Band({ id, title, lede, children, className }: { id: string; title: ReactNode; lede?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={cn('relative z-[5] scroll-mt-4 bg-[#fff6ee] px-5 py-16 md:py-24', className)}>
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 max-w-2xl">
          <h2 id={`${id}-h`} className="lw-title-ink lw-h2">
            {title}
          </h2>
          {lede && <p className="lw-lede mt-4">{lede}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function HowItWorks({ start }: { start: string }) {
  return (
    <Band id="demo" title={<>Fifteen seconds, <span className="sl-mark">start to finish</span>.</>} lede="Focus, earn Study Points, choose something, put it in your home. Try it with a sample session." className="pb-8 md:pb-12">
      <Near surface="lw-paper rounded-[2rem]" className="h-[40rem] lg:h-[29rem]">
        <PlayDemo start={start} />
        <Settled />
      </Near>
    </Band>
  );
}

export function WatchItGrow() {
  return (
    <Band id="grow" title="Watch your world grow." lede="An example of three months of steady studying. There’s no streak to keep and nothing wilts if you take a week off." className="pt-8 md:pt-12">
      <Near surface="lw-paper rounded-[2rem]" className="h-[34rem]">
        <Growth />
        <Settled />
      </Near>
    </Band>
  );
}

export function MeetCompanions() {
  const { reduced } = useLanding();
  const [kind, setKind] = useState<CritterKind>('cat');
  const [hello, setHello] = useState(0);
  const c = COMPANIONS.find((x) => x.kind === kind)!;
  const p = PERSONALITY[kind];
  const [short, species] = c.name.split(' the ');
  return (
    <Band id="companions" title="Meet your companions." lede="They study when you study and nap when you don’t. They’re never sad with you.">
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col items-center gap-4 text-center text-[#1d2a24]">
          <button type="button" onClick={() => setHello((n) => n + 1)} aria-label={`Say hello to ${short}`} className="relative grid h-64 w-64 place-items-center rounded-full sm:h-72 sm:w-72" style={{ background: `color-mix(in srgb, ${c.color} 38%, #fff8ec)` }}>
            <motion.span key={`${kind}${hello}`} initial={reduced ? false : { scale: 0.8, y: 16 }} animate={{ scale: 1, y: 0 }} transition={SPRING.bouncy} className="grid h-[82%] place-items-center">
              <CritterArt kind={kind} mood={hello % 2 ? 'cheer' : p.habits[0] === 'sleep' ? 'happy' : p.habits[0]} size={240} className="h-full w-auto" />
            </motion.span>
          </button>
          <div aria-live="polite">
            <h3 className="font-display text-[1.9rem] font-bold leading-tight">
              {short} <span className="text-[1.1rem] font-semibold text-[#4b5a52]">the {species.toLowerCase()}</span>
            </h3>
            <p className="text-[1.05rem]">
              {p.traits}. Loves {p.loves}.
            </p>
            <p className="mt-1 text-sm text-[#4b5a52]">{isPlus('companion', kind) ? 'Joins you with Plus' : 'A free first companion'}</p>
          </div>
        </div>
        <ul className="grid grid-cols-4 gap-2.5 sm:grid-cols-5" aria-label="Companions">
          {COMPANIONS.map((x) => (
            <li key={x.kind}>
              <button type="button" aria-pressed={kind === x.kind} aria-label={x.name} onClick={() => (setKind(x.kind), setHello(0))} className={cn('grid aspect-square w-full place-items-center rounded-2xl border-[2.5px] p-1.5 transition-transform hover:-translate-y-1', kind === x.kind ? 'border-[#1d2a24] bg-[#ffd23f] shadow-[2px_3px_0_#1d2a24]' : 'border-transparent bg-[#f7ead9]')}>
                <CritterArt kind={x.kind} mood="idle" size={72} className="h-auto w-full" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

const FAQ: Array<[string, string]> = [
  ['Is studying really free?', 'Yes. The focus timer, Pomodoro, stopwatch, planner, tasks and Study Points are free with no limit, and you don’t need a card to start.'],
  ['How do I earn rewards?', 'One Study Point for each focused minute, from 10 minutes up to 50 a session, with a daily limit so there’s no reason to overdo it. You spend them on your house, garden and companions.'],
  ['What happens if I miss a few days?', 'Nothing. No streak breaks, no plants wilt and your companion is happy to see you. Rest is part of studying.'],
  ['Can I study with friends?', `Yes. Join any friend’s study room as often as you like, and host ${freeLimit('host-sessions')} sessions a week on Free. The timer runs the same for everyone, even if someone drops out and comes back.`],
  ['What does Plus add?', 'More to build, more companions and more places to study. It never gives extra points or a better ranking, and everything you make is yours if you stop.'],
  ['How do I cancel?', 'In Settings, under Subscription, any time. Plus stays until the end of the period you paid for and won’t renew.'],
  ['Who can see me?', 'Nobody until you say so. Your profile and home start private, there are no cameras or voice, and you can block or report anyone.'],
  ['Is it okay for younger students?', 'Yes. Under-13s get the timer, the house and companions, with community features and all purchases switched off.'],
];

export function Questions() {
  return (
    <Band id="faq" title="Good questions." className="pb-28">
      <div className="grid items-start gap-x-10 md:grid-cols-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group border-b-2 border-[#1d2a24]/15 py-4 text-[#1d2a24]">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-display text-[1.15rem] font-bold [&::-webkit-details-marker]:hidden">
              {q}
              <svg viewBox="0 0 20 20" width={18} height={18} className="shrink-0 transition-transform duration-300 group-open:rotate-45" aria-hidden>
                <path d="M10 3v14M3 10h14" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
              </svg>
            </summary>
            <p className="max-w-prose pb-2 text-[1rem] leading-relaxed text-[#3b4a42]">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-6 text-[#3b4a42]">
        More in the <Link to="/pricing" className="font-semibold underline underline-offset-2">pricing details</Link> and the <Link to="/privacy" className="font-semibold underline underline-offset-2">privacy policy</Link>.
      </p>
    </Band>
  );
}
