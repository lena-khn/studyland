/**
 * Header after the Ponpon Mania reference: no bar, nothing boxed in. The logo
 * is the mascot's face in an ink disc (the same panda as the loader) with the
 * wordmark beside it; on the right, a couple of quiet lowercase links and one
 * black "start" pill. Text sits on a soft cream halo so it reads over day and
 * night scenes. The panda blinks now and then and grins on hover.
 *
 * The chapter rail on the right is the page's table of contents.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { PandaFace, type Face } from './PandaFace';

export const CHAPTERS = [
  ['top', 'Welcome'],
  ['land', 'Your little world'],
  ['study', 'Study and grow'],
  ['build', 'Build your home'],
  ['yours', 'Make it yours'],
  ['cafe', 'Study together'],
  ['town', 'A living town'],
  ['finale', 'Enter StudyLand'],
] as const;

const link = 'rounded-full px-3 py-1.5 font-display text-[1.05rem] font-semibold lowercase text-[#1d2a24] [text-shadow:0_0_10px_#fff8ec,0_0_4px_#fff8ec] transition-transform duration-300 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)] hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-[#1d2a24]';

export function LandingNav({ start }: { start: string }) {
  const [active, setActive] = useState('top');
  const [face, setFace] = useState<Face>('look');
  const [hover, setHover] = useState(false);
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
    const onScroll = () => {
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
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 pt-4 md:px-7 md:pt-5">
        <Link
          to="/"
          aria-label="StudyLand home"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          className="group pointer-events-auto flex items-center gap-2.5 rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#1d2a24]"
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#1d2a24] transition-transform duration-500 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)] group-hover:-rotate-12 group-hover:scale-110 md:h-14 md:w-14">
            <svg viewBox="-50 -50 100 100" className="h-10 w-10 md:h-12 md:w-12" aria-hidden>
              <g transform="translate(0 6)">
                <PandaFace face={hover ? 'grin' : face} />
              </g>
            </svg>
          </span>
          <span className="hidden font-display text-xl font-semibold tracking-tight text-[#1d2a24] [text-shadow:0_0_10px_#fff8ec,0_0_4px_#fff8ec] sm:inline">studyland</span>
        </Link>
        <nav className="pointer-events-auto flex items-center gap-1 md:gap-2" aria-label="Site">
          <a href="#land" className={cn(link, 'hidden sm:inline-block')}>
            chapters
          </a>
          <a href="#try-focus" className={cn(link, 'hidden md:inline-block')}>
            try a timer
          </a>
          <a href="#pricing" className={cn(link, 'hidden sm:inline-block')}>
            pricing
          </a>
          <Link to="/login" className={link}>
            log in
          </Link>
          <Link
            to={start}
            className="ml-1 rounded-full bg-[#1d2a24] px-5 py-2.5 font-display text-[1.05rem] font-semibold lowercase text-[#fff8ec] transition-transform duration-300 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)] hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d2a24]"
          >
            start
          </Link>
        </nav>
      </header>

      <nav aria-label="Chapters" className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <ol className="flex flex-col items-end gap-2.5 py-3 pr-1.5">
          {CHAPTERS.map(([id, label], i) => {
            const on = active === id;
            return (
              <li key={id}>
                <a href={`#${id}`} aria-current={on ? 'step' : undefined} className="group flex items-center gap-2 rounded-full focus-visible:outline-3 focus-visible:outline-[#22312a]">
                  <span className={cn('lw-paper whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-extrabold text-[#1f3a2a] transition-[opacity,transform] duration-300', on && announce ? 'opacity-100' : 'pointer-events-none translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
                    {i > 0 && i < CHAPTERS.length - 1 ? `${i}. ` : ''}
                    {label}
                  </span>
                  <span className={cn('block rounded-full transition-all duration-500 [transition-timing-function:cubic-bezier(.34,1.8,.5,1)]', on ? 'h-5 w-5 border-[2.5px] border-[#1d2a24] bg-[#46a83a] shadow-[2px_2px_0_#1d2a24]' : 'h-3 w-3 border-2 border-[#1d2a24] bg-[#fff8ec] group-hover:bg-[#ffd23f]')} />
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
