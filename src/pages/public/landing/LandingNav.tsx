/**
 * Floating nav + chapter rail.
 *
 * The nav is a small pill so the world stays full-bleed. The rail on the right
 * is the page's table of contents (Ponpon's chapter list, reimagined as a
 * little trail of stepping stones): it shows where you are and jumps to any
 * chapter. Both stay readable over day and night scenes.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogoMark } from '@/components/brand';
import { cn } from '@/lib/utils';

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

export function LandingNav({ start }: { start: string }) {
  const [active, setActive] = useState('top');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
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

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 md:px-5 md:pt-4">
        <div className={cn('lw-paper pointer-events-auto mx-auto flex max-w-6xl items-center gap-3 rounded-full py-1 pl-2 pr-1.5 transition-transform duration-500', scrolled && 'md:max-w-4xl')}>
          <Link to="/" aria-label="StudyLand home" className="flex items-center gap-1.5 rounded-full pr-2 focus-visible:outline-3 focus-visible:outline-[#22312a]">
            <LogoMark size={36} />
            <span className="font-display text-xl font-semibold tracking-tight text-[#1f3a2a]">
              Study<span className="text-[#2f8f2a]">Land</span>
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-1.5" aria-label="Account">
            <Link to="/login" className="rounded-full px-4 py-2 font-display font-semibold text-[#1f3a2a] transition-colors hover:bg-[#1f3a2a]/[0.06] focus-visible:outline-3 focus-visible:outline-[#22312a]">
              Log In
            </Link>
            <Link to={start} className="rounded-full border-[2.5px] border-[#1d2a24] bg-[#46a83a] px-4 py-1.5 font-display font-semibold text-white shadow-[2px_3px_0_#1d2a24] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#22312a] sm:px-5">
              Start
            </Link>
          </nav>
        </div>
      </header>

      <nav aria-label="Chapters" className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <ol className="flex flex-col items-end gap-2.5 py-3 pr-1.5">
          {CHAPTERS.map(([id, label], i) => {
            const on = active === id;
            return (
              <li key={id}>
                <a href={`#${id}`} aria-current={on ? 'step' : undefined} className="group flex items-center gap-2 rounded-full focus-visible:outline-3 focus-visible:outline-[#22312a]">
                  <span className={cn('lw-paper whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-extrabold text-[#1f3a2a] transition-[opacity,transform] duration-300', on ? 'opacity-100' : 'pointer-events-none translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100')}>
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
