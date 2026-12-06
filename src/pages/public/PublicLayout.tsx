import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui';
import { useGame } from '@/stores/game';
import { cloudEnabled } from '@/services/supabase';
import { useAuth } from '@/stores/auth';

export function PublicNav() {
  const [open, setOpen] = useState(false);
  const onboarded = useGame((s) => s.profile.onboarded);
  const user = useAuth((s) => s.user);
  const links = [
    ['Features', '/#features'],
    ['How it works', '/#how'],
    ['Explore the town', '/#town'],
    ['FAQ', '/#faq'],
  ];
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className="mx-auto max-w-5xl rounded-[1.4rem] border-2 border-[#e4ebe2] bg-white/95 shadow-[0_10px_24px_-20px_rgba(40,70,60,0.6)] backdrop-blur">
      <div className="flex items-center gap-4 px-3 py-2 md:px-4">
        <Link to="/" aria-label="StudyLand home">
          <Logo />
        </Link>
        <nav className="mx-auto hidden gap-7 font-bold text-[#3b4a40] md:flex" aria-label="Site">
          {links.map(([l, h]) => (
            <a key={h} href={h} className="transition-colors hover:text-[#38a853]">
              {l}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {cloudEnabled && !user && (
            <Link to="/login" className="inline-flex h-10 items-center rounded-xl border-2 border-[#e4ebe2] bg-white px-5 font-display font-bold text-[#46a302] shadow-[0_3px_0_0_#e4ebe2] transition-transform active:translate-y-[3px] active:shadow-none">
              Sign in
            </Link>
          )}
          <Link to={onboarded ? '/app' : '/onboarding'} className="inline-flex h-10 items-center rounded-xl bg-[#58cc02] px-5 font-display font-bold text-white shadow-[0_3px_0_0_#46a302] transition-transform active:translate-y-[3px] active:shadow-none">
            {onboarded ? 'Open my house' : 'Get started'}
          </Link>
        </div>
        <button className="ml-auto grid h-10 w-10 place-items-center rounded-xl md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-2 border-t-2 border-[#e4ebe2] px-4 py-3 md:hidden" aria-label="Site">
          {links.map(([l, h]) => (
            <a key={h} href={h} className="font-bold" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          {cloudEnabled && !user && <Link to="/login" className="font-bold">Sign in</Link>}
          <Link to={onboarded ? '/app' : '/onboarding'}>
            <Button className="w-full justify-center">{onboarded ? 'Open my house' : 'Get started'}</Button>
          </Link>
        </nav>
      )}
      </div>
    </header>
  );
}

export function Footer() {
  const link = 'rounded-lg text-white/75 transition-colors hover:text-white';
  return (
    <footer className="bg-[#2e3a33] text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <span className="inline-block rounded-2xl bg-white px-3 py-2 text-[#2e3a33] ">
            <Logo />
          </span>
          <p className="mt-4 max-w-sm font-semibold text-white/70">Build your little world, one study session at a time. Study Points are virtual and have no monetary value.</p>
        </div>
        <nav className="flex flex-col gap-2 font-bold" aria-label="Product">
          <span className="font-display text-lg text-white">Explore</span>
          <a className={link} href="/#features">Features</a>
          <a className={link} href="/#how">How it works</a>
          <a className={link} href="/#faq">FAQ</a>
          <Link className={link} to="/about">About & contact</Link>
        </nav>
        <nav className="flex flex-col gap-2 font-bold" aria-label="Legal">
          <span className="font-display text-lg text-white">Legal</span>
          <Link className={link} to="/privacy">Privacy policy</Link>
          <Link className={link} to="/terms">Terms of service</Link>
          <Link className={link} to="/guidelines">Community guidelines</Link>
        </nav>
      </div>
      <p className="pb-8 text-center text-sm font-semibold text-white/50">© {new Date().getFullYear()} StudyLand. Original artwork, made with care.</p>
    </footer>
  );
}

export function PublicShell({ children, flush }: { children: ReactNode; flush?: boolean }) {
  return (
    <div className="sl-paper flex min-h-dvh flex-col">
      <PublicNav />
      <main id="main" className={flush ? 'flex-1' : 'flex-1 pb-16'}>{children}</main>
      <Footer />
    </div>
  );
}
