/**
 * A small, cute footer: a grassy edge, the panda and llama saying bye, one
 * line, and the few links people actually need. Replaces the dark site
 * footer on the landing page only.
 */
import { Link } from 'react-router-dom';
import { Llama, Panda } from '@/world/mascots';
import { Flower } from './art';

const LINKS: Array<[string, string]> = [
  ['about', '/about'],
  ['privacy', '/privacy'],
  ['terms', '/terms'],
  ['guidelines', '/guidelines'],
];

export function LandingFooter() {
  return (
    <footer className="relative z-[9] bg-[#fff6ee]">
      <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="lw-ink block h-14 w-full -translate-y-full absolute inset-x-0 top-px" aria-hidden>
        <path d="M0 90 V44 C 160 10, 300 20, 460 46 C 640 74, 820 6, 1010 30 C 1180 50, 1320 62, 1440 40 V90 Z" fill="#fff6ee" />
      </svg>
      <div className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-10 pt-6 text-center">
        <svg viewBox="-150 -120 300 128" className="lw-ink h-28 w-auto overflow-visible" aria-hidden>
          <g transform="translate(-70 0) scale(0.36)"><Panda mood="wave" bush={false} sparks={false} /></g>
          <g transform="translate(70 0) scale(-0.3 0.3)"><Llama mood="happy" sparks={false} /></g>
          <Flower x={-6} y={0} s={1.1} kind="daisy" color="#ff9cc2" />
          <Flower x={14} y={2} s={0.9} kind="puff" color="#ffc93c" />
        </svg>
        <p className="mt-3 font-display text-2xl font-semibold text-[#1d2a24]">See you in StudyLand.</p>
        <nav aria-label="Footer" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 font-bold text-[#1d2a24]/70">
          {LINKS.map(([l, h]) => (
            <Link key={h} to={h} className="rounded underline-offset-4 transition-colors hover:text-[#1d2a24] hover:underline focus-visible:outline-2 focus-visible:outline-[#1d2a24]">
              {l}
            </Link>
          ))}
        </nav>
        <p className="mt-5 text-xs font-semibold text-[#1d2a24]/55">
          © {new Date().getFullYear()} StudyLand · Study Points are virtual and have no monetary value.
        </p>
      </div>
    </footer>
  );
}
