/**
 * The public site's chrome, shared by the landing page and every other public
 * page (legal, pricing, visit), so moving between them never feels like a
 * different website.
 *
 * Header (after the landing's Ponpon Mania-style nav): no boxed bar, the panda
 * logo + lowercase wordmark on the left, a few quiet lowercase links and one
 * ink "start" pill on the right. The panda blinks now and then and grins on
 * hover. Footer: a grassy edge, the panda and llama waving, one line, and the
 * links people actually need.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Logo, type Face } from '@/components/brand';
import { Llama, Panda } from '@/world/mascots';
import { Flower } from '@/pages/public/landing/art';
import { cloudEnabled } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { cn } from '@/lib/utils';

/** One spring for every hover lift on the site (the landing's nav curve). */
const SPRING = 'transition-transform duration-300 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)]';

export const siteLink = cn(
  'rounded-full px-3 py-1.5 font-display text-[1.05rem] font-semibold lowercase text-[#1d2a24] hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-[#1d2a24]',
  SPRING,
);
export const sitePill = cn(
  'rounded-full bg-[#1d2a24] px-5 py-2.5 font-display text-[1.05rem] font-semibold lowercase text-[#fff8ec] hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d2a24]',
  SPRING,
);

/** The panda blinks every few seconds; `hover` makes it grin. */
export function useLogoFace(hover: boolean): Face {
  const [face, setFace] = useState<Face>('look');
  useEffect(() => {
    const t = window.setInterval(() => {
      setFace('blink');
      window.setTimeout(() => setFace('look'), 140);
    }, 3800);
    return () => window.clearInterval(t);
  }, []);
  return hover ? 'grin' : face;
}

/** Where "start" goes: straight into the app once you have a land. */
export function useStartPath() {
  const onboarded = useGame((s) => s.profile.onboarded);
  return onboarded ? '/app' : '/onboarding';
}

export function SiteLogoLink({ className }: { className?: string }) {
  const [hover, setHover] = useState(false);
  const face = useLogoFace(hover);
  return (
    <Link
      to="/"
      aria-label="StudyLand home"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={cn('sl-light group pointer-events-auto rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#1d2a24]', className)}
    >
      <Logo size="lg" face={face} markClassName="transition-transform duration-500 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)] group-hover:-rotate-12 group-hover:scale-110" wordClassName="hidden sm:inline" />
    </Link>
  );
}

export function SiteHeader() {
  const user = useAuth((s) => s.user);
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = useStartPath();
  const { pathname } = useLocation();
  const here = (to: string) => (pathname === to ? 'page' : undefined);
  return (
    <header className="relative z-30 mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-4 md:px-7 md:pt-5">
      <SiteLogoLink />
      <nav className="flex items-center gap-1 md:gap-2" aria-label="Site">
        <Link to="/" className={cn(siteLink, 'hidden sm:inline-block')}>
          home
        </Link>
        <Link to="/pricing" aria-current={here('/pricing')} className={cn(siteLink, 'hidden sm:inline-block aria-[current=page]:underline aria-[current=page]:decoration-[#ffd23f] aria-[current=page]:decoration-[3px] aria-[current=page]:underline-offset-4')}>
          pricing
        </Link>
        {cloudEnabled && !user && (
          <Link to="/login" className={siteLink}>
            log in
          </Link>
        )}
        <Link to={start} className={cn(sitePill, 'ml-1')}>
          {onboarded ? 'my land' : 'start'}
        </Link>
      </nav>
    </header>
  );
}

export const FOOTER_LINKS: Array<[string, string]> = [
  ['about', '/about'],
  ['contact', '/about#contact'],
  ['pricing', '/pricing'],
  ['privacy', '/privacy'],
  ['terms', '/terms'],
  ['subscription', '/subscription'],
  ['refunds', '/refunds'],
  ['guidelines', '/guidelines'],
];

/**
 * `ink` picks the illustration line pass: the landing draws with its own
 * `lw-ink` (inside .sl-landing), every other page with the global `sl-inked`.
 */
export function SiteFooter({ ink = 'sl-inked', className }: { ink?: 'sl-inked' | 'lw-ink'; className?: string }) {
  return (
    <footer className={cn('relative z-[9] mt-14 bg-[#fff6ee]', className)}>
      <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className={cn(ink, 'absolute inset-x-0 top-px block h-14 w-full -translate-y-full')} aria-hidden>
        <path d="M0 90 V44 C 160 10, 300 20, 460 46 C 640 74, 820 6, 1010 30 C 1180 50, 1320 62, 1440 40 V90 Z" fill="#fff6ee" />
      </svg>
      <div className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-10 pt-6 text-center">
        <svg viewBox="-150 -120 300 128" className={cn(ink, 'h-28 w-auto overflow-visible')} aria-hidden>
          <g transform="translate(-70 0) scale(0.36)"><Panda mood="wave" bush={false} sparks={false} /></g>
          <g transform="translate(70 0) scale(-0.3 0.3)"><Llama mood="happy" sparks={false} /></g>
          <Flower x={-6} y={0} s={1.1} kind="daisy" color="#ff9cc2" />
          <Flower x={14} y={2} s={0.9} kind="puff" color="#ffc93c" />
        </svg>
        <p className="mt-3 font-display text-2xl font-semibold text-[#1d2a24]">See you in StudyLand.</p>
        <nav aria-label="Footer" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 font-bold text-[#1d2a24]/70">
          {FOOTER_LINKS.map(([l, h]) => (
            <Link key={h} to={h} className="rounded underline-offset-4 transition-colors hover:text-[#1d2a24] hover:underline focus-visible:outline-2 focus-visible:outline-[#1d2a24]">
              {l}
            </Link>
          ))}
        </nav>
        <p className="mt-5 text-xs font-semibold text-[#1d2a24]/60">
          © {new Date().getFullYear()} StudyLand · Study Points are virtual and have no monetary value.
        </p>
      </div>
    </footer>
  );
}

/** Every public page that isn't the landing: same header, paper and footer. */
export function SiteShell({ children, flush }: { children: ReactNode; flush?: boolean }) {
  return (
    <div className="sl-light flex min-h-dvh flex-col bg-[#f6efe3] text-[#1d2a24]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-[#fff8ec] focus:p-3">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className={flush ? 'flex-1' : 'flex-1 pb-10'}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
