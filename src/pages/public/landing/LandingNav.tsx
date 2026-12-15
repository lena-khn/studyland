/**
 * Header after the Ponpon Mania reference: no bar, nothing boxed in. The logo
 * is the mascot's face in an ink disc (the same panda as the loader) with the
 * wordmark beside it; on the right, a couple of quiet  links and one
 * black "start" pill. Text sits on a soft cream halo so it reads over day and
 * night scenes. The panda blinks now and then and grins on hover.
 *
 * The chapter rail on the right is the page's table of contents.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { LogoMark, type Face } from '@/components/brand';

export const CHAPTERS = [
  ['top', 'Welcome'],
  ['land', 'Your space'],
  ['study', 'Study and grow'],
  ['build', 'Build your home'],
  ['yours', 'Make it yours'],
  ['cafe', 'Study together'],
  ['town', 'With your friends'],
  ['finale', 'Enter StudyLand'],
] as const;

const link = 'rounded-control px-3 py-1.5 text-[0.9375rem] font-medium text-[#303832] [text-shadow:0_0_10px_#faf8f2,0_0_4px_#faf8f2] transition-colors hover:bg-[#303832]/[0.06] focus-visible:outline-2 focus-visible:outline-[#385447]';

export function LandingNav({ start }: { start: string }) {
  const [active, setActive] = useState('top');
  const [face, setFace] = useState<Face>('look');
  const [hover, setHover] = useState(false);
  const [away, setAway] = useState(false);
  // the active chapter's name is announced on arrival, then tucks away so it
  // never sits on top of the illustration
  const [announce, setAnnounce] = useState(false);
  useEffect(() => {
    if (active === 'top') return setAnnounce(false);
    setAnnounce(true);
    const t = window.setTimeout(() => setAnnounce(false), 1900);
    return () => window.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      // the header steps aside while you read down the page and comes back the moment you scroll up
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) {
        setAway(y > last && y > window.innerHeight * 0.6);
        last = y;
      }
      const mid = window.innerHeight * 0.5;
      let cur = 'top';
      for (const [id] of CHAPTERS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= mid) cur = id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // the logo panda blinks every few seconds
  useEffect(() => {
    const t = window.setInterval(() => {
      setFace('blink');
      window.setTimeout(() => setFace('look'), 140);
    }, 3800);
    return () => window.clearInterval(t);
  }, []);

  return (
    <>
      <header className={cn('pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 pt-4 transition-transform duration-300 focus-within:translate-y-0 md:px-7 md:pt-5', away && '-translate-y-[120%]')}>
        <Link
          to="/"
          aria-label="StudyLand home"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          className="group pointer-events-auto flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#385447]"
        >
          <LogoMark size={40} face={hover ? 'grin' : face} className="h-10 w-10 transition-transform duration-300 group-hover:scale-105 md:h-11 md:w-11" />
          <span className="hidden font-display text-lg font-semibold tracking-tight text-[#303832] [text-shadow:0_0_10px_#faf8f2,0_0_4px_#faf8f2] sm:inline">studyland</span>
        </Link>
        <nav className="pointer-events-auto flex items-center gap-1 md:gap-2" aria-label="Site">
          <a href="#demo" className={cn(link, 'hidden sm:inline-block')}>
            How it works
          </a>
          <a href="#companions" className={cn(link, 'hidden md:inline-block')}>
            Companions
          </a>
          <a href="#pricing" className={cn(link, 'hidden sm:inline-block')}>
            Pricing
          </a>
          <Link to="/login" className={link}>
            Log in
          </Link>
          <Link
            to={start}
            className="ml-1 rounded-full bg-[#1d2a24] px-5 py-2.5 font-display text-[1.05rem] font-semibold text-[#fff8ec] transition-transform duration-300 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)] hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d2a24]"
          >
            Get started
          </Link>
        </nav>
      </header>

      <nav aria-label="Chapters" className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <ol className="flex flex-col items-end gap-2.5 py-3 pr-1.5">
          {CHAPTERS.map(([id, label], i) => {
            const on = active === id;
            return (
              <li key={id}>
                <a href={`#${id}`} aria-current={on ? 'step' : undefined} className="group flex items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-[#385447]">
                  <span className={cn('lw-paper whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium text-[#303832] transition-[opacity,transform] duration-300', on && announce ? 'opacity-100' : 'pointer-events-none translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
                    {i > 0 && i < CHAPTERS.length - 1 ? `${i}. ` : ''}
                    {label}
                  </span>
                  <span className={cn('block rounded-full transition-all duration-300 ease-out', on ? 'h-3.5 w-3.5 bg-[#385447]' : 'h-2.5 w-2.5 bg-[#303832]/20 group-hover:bg-[#303832]/45')} />
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
