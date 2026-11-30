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
    <header className="sticky top-0 z-40 border-b-2 border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link to="/" aria-label="StudyLand home">
          <Logo />
        </Link>
        <nav className="ml-6 hidden gap-5 font-bold text-muted md:flex" aria-label="Site">
          {links.map(([l, h]) => (
            <a key={h} href={h} className="hover:text-ink">
              {l}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {cloudEnabled && !user && (
            <Link to="/login">
              <Button variant="ghost">Sign in</Button>
            </Link>
          )}
          <Link to={onboarded ? '/app' : '/onboarding'}>
            <Button>{onboarded ? 'Open my house' : 'Start studying'}</Button>
          </Link>
        </div>
        <button className="ml-auto md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-2 border-t-2 border-line px-4 py-3 md:hidden" aria-label="Site">
          {links.map(([l, h]) => (
            <a key={h} href={h} className="font-bold" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          {cloudEnabled && !user && <Link to="/login" className="font-bold">Sign in</Link>}
          <Link to={onboarded ? '/app' : '/onboarding'}>
            <Button className="w-full justify-center">{onboarded ? 'Open my house' : 'Start studying'}</Button>
          </Link>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t-2 border-line bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Logo />
          <p className="mt-2 max-w-sm text-sm text-muted">Build your little world, one study session at a time. Study Points are virtual and have no monetary value.</p>
        </div>
        <nav className="flex flex-col gap-1 text-sm font-bold" aria-label="Product">
          <a href="/#features">Features</a>
          <a href="/#how">How it works</a>
          <a href="/#faq">FAQ</a>
          <Link to="/about">About & contact</Link>
        </nav>
        <nav className="flex flex-col gap-1 text-sm font-bold" aria-label="Legal">
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of service</Link>
          <Link to="/guidelines">Community guidelines</Link>
        </nav>
      </div>
      <p className="pb-8 text-center text-xs text-muted">© {new Date().getFullYear()} StudyLand. Original artwork, made with care.</p>
    </footer>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="sl-paper min-h-dvh">
      <PublicNav />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
