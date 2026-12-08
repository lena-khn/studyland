import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { BookOpen, ChevronsLeft, ChevronsRight, Moon, Sun, WifiOff } from 'lucide-react';
import { Logo, PointCoin, XpLeaf } from '@/components/brand';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { levelProgress } from '@/game/config';
import { Avatar } from '@/assets/characters';
import { cn, formatDuration } from '@/lib/utils';
import { elapsed, remaining } from '@/game/timer';
import { useNow, useOnline, usePrefersReducedMotion } from '@/lib/hooks';
import { Modal } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import type { LandTheme } from '@/components/GardenBackdrop';
import { WorldScene, zoneIndex, type SkyPhase, type ZoneId } from '@/world/WorldScene';
import { PeekingPanda } from '@/world/PeekingPanda';
import { FloatingTimer } from '@/features/focus/FloatingTimer';
import { CommunityPresenceBeacon } from '@/features/social/presence';
import { SKY_FOR, useDayPhase } from '@/world/daynight';

/**
 * Navigation follows Hick's Law: five places you visit (primary), a quiet shelf of
 * things you check now and then (secondary), and Settings at the foot. Build lives
 * inside My Land; Study Rooms and Messages live inside Community.
 */
export const NAV: Array<{ to: string; label: string; icon: NavIconName; end?: boolean; group: 'primary' | 'secondary' | 'settings'; tint: string; match?: string[] }> = [
  { to: '/app', label: 'My Land', icon: 'home', end: true, group: 'primary', tint: '#c9ebcb', match: ['/app/build', '/app/upgrades', '/app/companions', '/app/avatar'] },
  { to: '/app/focus', label: 'Focus', icon: 'focus', group: 'primary', tint: '#ffe08a' },
  { to: '/app/town', label: 'Town', icon: 'town', group: 'primary', tint: '#b3e3f6' },
  { to: '/app/community', label: 'Together', icon: 'community', group: 'primary', tint: '#f9bdd1', match: ['/app/study'] },
  { to: '/app/shop', label: 'Shop', icon: 'shop', group: 'primary', tint: '#ffd5b8' },
  { to: '/app/planner', label: 'Planner', icon: 'planner', group: 'secondary', tint: '#c9ebcb' },
  { to: '/app/stats', label: 'Progress', icon: 'stats', group: 'secondary', tint: '#b3e3f6' },
  { to: '/app/achievements', label: 'Badges', icon: 'achievements', group: 'secondary', tint: '#ffe08a' },
  { to: '/app/inventory', label: 'Storage', icon: 'inventory', group: 'secondary', tint: '#ffd5b8' },
  { to: '/app/settings', label: 'Settings', icon: 'settings', group: 'settings', tint: '#dcd1f6' },
];
const MOBILE = ['/app', '/app/focus', '/app/town', '/app/community'];
const isNavActive = (n: (typeof NAV)[number], path: string) => (n.end ? path === n.to || path === `${n.to}/` : path.startsWith(n.to)) || !!n.match?.some((m) => path.startsWith(m));

/** Each page lives in a fitting corner of the world; navigating pans the camera there. */
const THEME_ZONE: Record<LandTheme, ZoneId> = { meadow: 'meadow', blossom: 'garden', forest: 'forest', riverside: 'riverside', countryside: 'orchard' };
const ROUTE_ZONE: Array<[prefix: string, zone: ZoneId]> = [
  ['/app/build', 'plot'],
  ['/app/upgrades', 'plot'],
  ['/app/town', 'village'],
  ['/app/showcase', 'village'],
  ['/app/community', 'village'],
  ['/app/friends', 'village'],
  ['/app/study', 'village'],
  ['/app/shop', 'village'],
  ['/app/inventory', 'village'],
  ['/app/planner', 'garden'],
  ['/app/stats', 'garden'],
  ['/app/achievements', 'orchard'],
  ['/app/companions', 'forest'],
  ['/app/avatar', 'forest'],
  ['/app/profile', 'riverside'],
  ['/app/settings', 'riverside'],
  ['/app/notifications', 'riverside'],
  ['/app/moderation', 'riverside'],
];
function routeZone(path: string, theme: LandTheme): ZoneId {
  return ROUTE_ZONE.find(([p]) => path.startsWith(p))?.[1] ?? THEME_ZONE[theme] ?? 'meadow';
}

/** The illustrated world behind every app page (Focus uses a calm cream room instead). */
function AppWorld({ path, theme }: { path: string; theme: LandTheme }) {
  const reducedSetting = useSettings((s) => s.reducedMotion);
  const reduced = usePrefersReducedMotion(reducedSetting);
  const phase: SkyPhase = SKY_FOR[useDayPhase('local')];
  if (path.startsWith('/app/focus'))
    // The Focus room: deliberately empty. Warm cream by day; at night the lamp is the only light.
    return phase === 'night' ? (
      <div className="fixed inset-0 bg-[#221f30]" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(48%_46%_at_50%_44%,rgba(255,196,120,.16)_0%,rgba(255,196,120,0)_70%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[22vh] bg-[linear-gradient(180deg,rgba(20,18,30,0)_0%,#1a1726_100%)]" />
      </div>
    ) : (
      <div className="fixed inset-0 bg-[#fbf5ea] dark:bg-bg" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_42%,#fffaf0_0%,rgba(255,250,240,0)_70%)] dark:hidden" />
        <div className="absolute inset-x-0 bottom-0 h-[22vh] bg-[linear-gradient(180deg,rgba(243,234,217,0)_0%,#f3ead9_100%)] dark:hidden" />
      </div>
    );
  return (
    <WorldScene
      zone={zoneIndex(routeZone(path, theme))}
      phase={phase}
      land={0.52}
      reduced={reduced}
      speed={1.4}
      className="fixed inset-0"
      stage={
        <div className="pointer-events-none absolute -bottom-[3vh] -right-[2vw] hidden aspect-[300/290] w-[min(22vw,34vh)] md:block">
          <PeekingPanda shy reduced={reduced} />
        </div>
      }
    />
  );
}

function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [more, setMore] = useState(false);
  const loc = useLocation();
  // The Focus room stays distraction-free: the sidebar shrinks to a slim rail there.
  const tablet = useMedia('(max-width: 1100px)');
  // Focus is the calm exception: no sidebar, no HUD, no bottom bar — just the room.
  // focus and live study rooms are immersive: no sidebar or bottom navigation
  const focusRoute = loc.pathname.startsWith('/app/focus') || loc.pathname.startsWith('/app/study/');
  // Build is an immersive mode with its own back button: the sidebar steps aside so the land gets the room.
  const buildRoute = loc.pathname.startsWith('/app/build');
  const narrow = collapsed || tablet;
  const online = useOnline();
  const theme = useGame((s) => (s.profile.landTheme ?? 'meadow') as LandTheme);
  const reduceMotion = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const fullBleed = loc.pathname === '/app' || loc.pathname === '/app/' || loc.pathname.startsWith('/app/build') || loc.pathname.startsWith('/app/town');

  return (
    // Every `motion` animation in the app honours both the OS setting and StudyLand's own Reduce motion toggle.
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
    <div className="relative flex min-h-dvh">
      {/* The illustrated world sits behind every screen; panels float on top of it. */}
      <AppWorld path={loc.pathname} theme={theme} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-card focus:p-3">
        Skip to content
      </a>

      <aside className={cn('sticky top-0 z-20 hidden h-dvh shrink-0 p-3', !focusRoute && !buildRoute && 'md:block', narrow ? 'w-[88px]' : 'w-[13.5rem]')} aria-label="Main navigation">
        <div className="sl-surface flex h-full flex-col rounded-sheet p-2">
          <Link to="/app" className={cn('mb-1 flex items-center rounded-2xl py-1.5', narrow ? 'justify-center' : 'px-2')} aria-label="StudyLand home">
            <Logo compact={narrow} />
          </Link>
          <nav className="sl-scroll sl-noscrollbar flex flex-1 flex-col overflow-y-auto pt-2">
            {/* Primary places: big, friendly, the only things that shout. */}
            <div className="flex flex-col gap-1">
              {NAV.filter((n) => n.group === 'primary').map((n) => {
                const on = isNavActive(n, loc.pathname);
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    title={narrow ? n.label : undefined}
                    aria-label={narrow ? n.label : undefined}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center gap-3 rounded-control px-1.5 py-1.5 font-display text-lead font-semibold transition-colors duration-150',
                      on ? 'text-accent-ink dark:text-ink' : 'text-ink/75 hover:bg-ink/[0.04] hover:text-ink',
                      narrow && 'justify-center px-0',
                    )}
                  >
                    {on && <motion.span layoutId="sl-nav-pill" aria-hidden className="absolute inset-0 rounded-control bg-accent-soft dark:bg-mint" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                    <span
                      className={cn('relative grid h-10 w-10 shrink-0 place-items-center rounded-control transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110 group-active:scale-95', on && 'bg-white shadow-[0_2px_6px_-3px_rgba(40,70,50,.45)] dark:bg-card')}
                      style={on ? undefined : { background: `color-mix(in srgb, ${n.tint} 45%, transparent)` }}
                    >
                      <NavIcon name={n.icon} size={28} />
                    </span>
                    {!narrow && <span className="relative truncate">{n.label}</span>}
                  </Link>
                );
              })}
            </div>
            {/* Secondary: smaller, quieter, no icon tiles — they don't compete with the five places above. */}
            <div className={cn('mt-4 flex flex-col border-t border-line pt-3', narrow && 'items-center')}>
              {NAV.filter((n) => n.group === 'secondary').map((n) => {
                const on = isNavActive(n, loc.pathname);
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    title={narrow ? n.label : undefined}
                    aria-label={narrow ? n.label : undefined}
                    aria-current={on ? 'page' : undefined}
                    className={cn('group flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-label font-bold transition-colors duration-150', on ? 'bg-accent-soft text-accent-ink dark:bg-mint dark:text-ink' : 'text-muted hover:bg-ink/[0.04] hover:text-ink', narrow && 'justify-center px-1.5')}
                  >
                    <span className={cn('transition-[filter,opacity,transform] duration-200 group-hover:scale-110', !on && 'opacity-80 grayscale-[.35] group-hover:opacity-100 group-hover:grayscale-0')}>
                      <NavIcon name={n.icon} size={20} />
                    </span>
                    {!narrow && <span className="truncate">{n.label}</span>}
                  </Link>
                );
              })}
            </div>
            <div className={cn('mt-auto pt-3', narrow && 'flex justify-center')}>
              {NAV.filter((n) => n.group === 'settings').map((n) => (
                <NavLink key={n.to} to={n.to} title={narrow ? n.label : undefined} aria-label={narrow ? n.label : undefined} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-label font-bold transition-colors', isActive ? 'bg-accent-soft text-accent-ink dark:bg-mint dark:text-ink' : 'text-muted hover:bg-ink/[0.04] hover:text-ink', narrow && 'justify-center px-1.5')}>
                  <NavIcon name={n.icon} size={20} />
                  {!narrow && n.label}
                </NavLink>
              ))}
            </div>
          </nav>
          <button onClick={() => setCollapsed((c) => !c)} hidden={tablet} className="mt-1 flex items-center justify-center gap-2 rounded-2xl py-2 text-xs font-extrabold text-muted transition-colors hover:bg-ink/5 hover:text-ink" aria-label={narrow ? 'Expand sidebar' : 'Collapse sidebar'}>
            {narrow ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
            {!narrow && 'Collapse'}
          </button>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {!focusRoute && <TopBar />}
        {!online && (
          <div className="mx-2 mt-2 flex items-center gap-2 rounded-2xl bg-butter px-4 py-2 text-sm font-bold shadow-soft md:mx-3 md:ml-0" role="status">
            <WifiOff size={16} /> You’re offline. Your timer, tasks and house keep working on this device; friends, community and cloud sync will resume when you reconnect.
          </div>
        )}
        <main id="main" className={cn('flex-1 pb-24 md:pb-6', fullBleed ? 'p-2 md:p-3 md:pl-0' : 'mx-auto w-full max-w-[1180px] p-3 pt-2 md:p-6 md:pl-3 md:pt-3')}>
          <Outlet />
        </main>
      </div>

      <FloatingTimerDock path={loc.pathname} />
      <CommunityPresenceBeacon />

      {/* Mobile bottom nav */}
      <nav hidden={focusRoute} className="sl-surface fixed inset-x-2 bottom-2 z-40 flex justify-around rounded-card px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 md:hidden" aria-label="Quick navigation">
        {NAV.filter((n) => MOBILE.includes(n.to)).map((n) => {
          const on = isNavActive(n, loc.pathname);
          return (
            <Link key={n.to} to={n.to} aria-current={on ? 'page' : undefined} className={cn('flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition-colors active:scale-95', on ? 'text-accent-ink dark:text-ink' : 'text-muted')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-[transform,background-color] duration-200', on && 'bg-mint -translate-y-0.5')}>
                <NavIcon name={n.icon} size={26} />
              </span>
              {n.label}
            </Link>
          );
        })}
        <button onClick={() => setMore(true)} className="flex min-w-16 flex-col items-center gap-0.5 px-2 py-1.5 text-[11px] font-extrabold text-muted">
          <span className="grid h-9 w-12 place-items-center">
            <NavIcon name="more" size={26} />
          </span>
          More
        </button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="More places">
        <div className="grid grid-cols-3 gap-2">
          {NAV.filter((n) => !MOBILE.includes(n.to)).map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setMore(false)} className="flex flex-col items-center gap-1.5 rounded-tile p-3 text-center text-xs font-extrabold transition-transform active:scale-95" style={{ background: `${n.tint}66` }}>
              <NavIcon name={n.icon} size={34} />
              {n.label}
            </Link>
          ))}
        </div>
      </Modal>
    </div>
    </MotionConfig>
  );
}

function TopBar() {
  const wallet = useGame((s) => s.wallet);
  const avatar = useGame((s) => s.avatar);
  const name = useGame((s) => s.profile.displayName);
  const unread = useGame((s) => s.notifications.filter((n) => !n.read).length);
  const theme = useSettings((s) => s.theme);
  const setS = useSettings((s) => s.set);
  const lp = levelProgress(wallet.xp);
  const reducedHud = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const { value: points, gain } = useCountUp(wallet.points, reducedHud);
  const isDark = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <header className="pointer-events-none sticky top-0 z-30 flex items-center gap-2 px-2 pt-2 md:px-3 md:pl-0 md:pt-3 [&>*]:pointer-events-auto">
      <Link to="/app" className="sl-hud flex h-11 items-center rounded-full px-2 md:hidden" aria-label="StudyLand home">
        <Logo compact />
      </Link>
      <ActiveTimerChip />
      <div className="sl-hud ml-auto flex h-11 items-center gap-1 rounded-full p-1">
        <Link
          to="/app/achievements"
          className="flex h-9 items-center gap-1.5 rounded-full pl-0.5 pr-2.5 text-sm font-extrabold transition-colors hover:bg-ink/[0.05]"
          title={`Level ${lp.level} · ${lp.into}/${lp.needed} XP to the next level · ${wallet.xp.toLocaleString()} XP in total`}
          aria-label={`Level ${lp.level}, ${Math.round(lp.pct * 100)} percent to the next level`}
        >
          <LevelRing level={lp.level} pct={lp.pct} />
          <span className="hidden items-center gap-1 text-muted sm:flex">
            <XpLeaf size={16} />
            <span className="tabular-nums">{wallet.xp.toLocaleString()}</span>
          </span>
        </Link>
        <span className="h-5 w-px bg-line" aria-hidden />
        <Link to="/app/stats?tab=points" className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-extrabold transition-colors hover:bg-[#fff4cf] dark:hover:bg-ink/10" title="Study Points — spend them on building">
          <PointCoin size={20} className={cn(gain && 'anim-coin')} key={gain?.id} />
          <span className="relative tabular-nums">
            {points.toLocaleString()}
            {/* "+N" floats up from the counter when points arrive (count-up keeps the eye on the change) */}
            {gain && (
              <span key={gain.id} className="sl-gain pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-butter px-1.5 text-[11px] font-black text-ink shadow-sm" aria-hidden>
                +{gain.n}
              </span>
            )}
          </span>
          <span className="sr-only">Study Points</span>
        </Link>
      </div>
      <div className="sl-hud flex h-11 items-center gap-0.5 rounded-full p-1">
        <button className="hidden h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink sm:grid" aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} title={isDark ? 'Light theme' : 'Dark theme'} onClick={() => setS({ theme: isDark ? 'light' : 'dark' })}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <Link to="/app/notifications" className="relative grid h-9 w-9 place-items-center rounded-full transition-[transform,background-color] hover:rotate-12 hover:bg-ink/5" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <NavIcon name="bell" size={22} />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e5577f] px-1 text-[10px] font-black text-white ring-2 ring-white dark:ring-card">{unread > 9 ? '9+' : unread}</span>}
        </Link>
        <Link to="/app/profile" className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-sky ring-2 ring-white transition-transform hover:scale-105 dark:ring-card" aria-label={`Profile${name ? ` of ${name}` : ''}`}>
          <svg viewBox="-16 -62 32 40" width={36} height={36} aria-hidden>
            <Avatar cfg={avatar} />
          </svg>
        </Link>
      </div>
    </header>
  );
}

/** Level number inside a small progress ring. */
function LevelRing({ level, pct }: { level: number; pct: number }) {
  const r = 13;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-8 w-8 place-items-center">
      <svg viewBox="0 0 32 32" width={32} height={32} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={16} cy={16} r={r} fill="var(--sl-lavender)" stroke="color-mix(in srgb, var(--sl-lav-strong) 25%, transparent)" strokeWidth={3} />
        <circle cx={16} cy={16} r={r} fill="none" stroke="var(--sl-lav-strong)" strokeWidth={3} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.04, Math.min(1, pct)))} style={{ transition: 'stroke-dashoffset .7s var(--sl-ease-out)' }} />
      </svg>
      <span className="relative font-display text-label font-bold leading-none">{level}</span>
    </span>
  );
}

function ActiveTimerChip() {
  const active = useTimer((s) => s.active);
  const now = useNow(active?.running ? 1000 : null);
  const loc = useLocation();
  // My Land and other pages show the floating timer instead; Build keeps this compact chip, and Town on phones
  // (bigger screens get the floating timer inside the town UI).
  if (!active || !(loc.pathname.startsWith('/app/build') || loc.pathname.startsWith('/app/town'))) return null;
  const rem = remaining(active, now);
  const label = active.mode === 'focus' || active.mode === 'custom' ? 'Focusing' : active.mode === 'stopwatch' ? 'Stopwatch' : 'Cozy break';
  return (
    <Link to="/app/focus" className={cn('sl-hud flex h-11 items-center gap-2 rounded-full px-4 text-sm font-extrabold', loc.pathname.startsWith('/app/town') && 'lg:hidden')} aria-live="off">
      <BookOpen size={16} />
      {label} · <span className="tabular-nums">{formatDuration(rem ?? elapsed(active, now))}</span>
      {!active.running && <span className="text-xs opacity-70">(paused)</span>}
    </Link>
  );
}

/** Keeps a running session visible (and controllable) as a small floating widget while you wander around. */
function FloatingTimerDock({ path }: { path: string }) {
  const active = useTimer((s) => s.active);
  const hidden = !active || path === '/app' || path === '/app/' || path.startsWith('/app/focus') || path.startsWith('/app/study/') || path.startsWith('/app/build') || path.startsWith('/app/town');
  if (hidden) return null;
  return (
    <div className="anim-rise fixed bottom-24 right-3 z-30 md:bottom-5 md:right-5">
      <FloatingTimer />
    </div>
  );
}

/** Counts smoothly from the previous value to the new one (ease-out, ~0.8s) and reports the gain. */
function useCountUp(target: number, reduced: boolean) {
  const [value, setValue] = useState(target);
  const [gain, setGain] = useState<{ n: number; id: number } | null>(null);
  const prev = useRef(target);
  useEffect(() => {
    const from = prev.current;
    prev.current = target;
    if (target === from) return;
    if (target > from) setGain({ n: target - from, id: Date.now() });
    if (reduced || typeof requestAnimationFrame === 'undefined') return setValue(target);
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 800);
      setValue(Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  useEffect(() => {
    if (!gain) return;
    const t = window.setTimeout(() => setGain(null), 1600);
    return () => window.clearTimeout(t);
  }, [gain]);
  return { value, gain };
}
