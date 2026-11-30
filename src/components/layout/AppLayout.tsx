import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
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
import { SKY_FOR, useDayPhase } from '@/world/daynight';

export const NAV: Array<{ to: string; label: string; icon: NavIconName; end?: boolean; group: string; tint: string }> = [
  { to: '/app', label: 'My Land', icon: 'home', end: true, group: 'My world', tint: '#c9ebcb' },
  { to: '/app/build', label: 'Build', icon: 'build', group: 'My world', tint: '#ffd5b8' },
  { to: '/app/town', label: 'Town', icon: 'town', group: 'My world', tint: '#b3e3f6' },
  { to: '/app/focus', label: 'Focus', icon: 'focus', group: 'Study', tint: '#ffe08a' },
  { to: '/app/planner', label: 'Planner', icon: 'planner', group: 'Study', tint: '#c9ebcb' },
  { to: '/app/stats', label: 'Statistics', icon: 'stats', group: 'Study', tint: '#b3e3f6' },
  { to: '/app/friends', label: 'Friends', icon: 'friends', group: 'Together', tint: '#dcd1f6' },
  { to: '/app/community', label: 'Community', icon: 'community', group: 'Together', tint: '#f9bdd1' },
  { to: '/app/showcase', label: 'Town Showcase', icon: 'showcase', group: 'Together', tint: '#ffd5b8' },
  { to: '/app/shop', label: 'Shop', icon: 'shop', group: 'Collection', tint: '#f9bdd1' },
  { to: '/app/inventory', label: 'Inventory', icon: 'inventory', group: 'Collection', tint: '#ffd5b8' },
  { to: '/app/achievements', label: 'Achievements', icon: 'achievements', group: 'Collection', tint: '#ffe08a' },
  { to: '/app/settings', label: 'Settings', icon: 'settings', group: 'Settings', tint: '#dcd1f6' },
];
const MOBILE = ['/app', '/app/build', '/app/focus', '/app/planner'];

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
  if (path.startsWith('/app/focus')) return <div className="fixed inset-0 bg-[#fbf5ea] dark:bg-bg" aria-hidden />;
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
const GROUPS = ['My world', 'Study', 'Together', 'Collection', 'Settings'];

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [more, setMore] = useState(false);
  const loc = useLocation();
  // The Focus room stays distraction-free: the sidebar shrinks to a slim rail there.
  const narrow = collapsed || loc.pathname.startsWith('/app/focus');
  const online = useOnline();
  const theme = useGame((s) => (s.profile.landTheme ?? 'meadow') as LandTheme);
  const fullBleed = loc.pathname === '/app' || loc.pathname === '/app/' || loc.pathname.startsWith('/app/build') || loc.pathname.startsWith('/app/town');

  return (
    <div className="relative flex min-h-dvh">
      {/* The illustrated world sits behind every screen; panels float on top of it. */}
      <AppWorld path={loc.pathname} theme={theme} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-card focus:p-3">
        Skip to content
      </a>

      <aside className={cn('sticky top-0 z-20 hidden h-dvh shrink-0 p-3 md:block', narrow ? 'w-[84px]' : 'w-56')} aria-label="Main navigation">
        <div className="flex h-full flex-col gap-1 rounded-[1.75rem] bg-white/85 p-2.5 shadow-[0_12px_32px_-20px_rgba(40,70,50,.5)] backdrop-blur-md dark:bg-card/90">
          <Link to="/app" className="mb-1 flex items-center px-2 py-1">
            <Logo compact={narrow} />
          </Link>
          <nav className="sl-scroll flex flex-1 flex-col overflow-y-auto pr-0.5">
            {GROUPS.map((g) => (
              <div key={g} className="mb-1">
                {!narrow && g !== 'Settings' && <p className="px-3 pb-0.5 pt-2.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted/70">{g}</p>}
                {(narrow || g === 'Settings') && g !== 'My world' && <div className="mx-3 my-1.5 h-px bg-line" />}
                {NAV.filter((n) => n.group === g).map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.end}
                    title={narrow ? n.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-2.5 rounded-full px-1.5 py-1 text-[0.95rem] font-extrabold transition-all',
                        isActive ? 'bg-[#e3f4dd] text-ink dark:bg-mint' : 'text-muted hover:bg-ink/[0.04] hover:text-ink',
                        narrow && 'justify-center px-0',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110', isActive && 'bg-white dark:bg-card')}
                        >
                          <NavIcon name={n.icon} size={24} />
                        </span>
                        {!narrow && <span className="truncate">{n.label}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <button onClick={() => setCollapsed((c) => !c)} className="flex items-center justify-center gap-2 rounded-2xl py-2 text-sm font-bold text-muted hover:bg-ink/5" aria-label={narrow ? 'Expand sidebar' : 'Collapse sidebar'}>
            {narrow ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            {!narrow && 'Tuck away'}
          </button>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        {!online && (
          <div className="mx-4 mt-2 flex items-center gap-2 rounded-2xl bg-butter px-4 py-2 text-sm font-bold shadow-soft" role="status">
            <WifiOff size={16} /> You’re offline. Your timer, tasks and house keep working on this device; friends, community and cloud sync will resume when you reconnect.
          </div>
        )}
        <main id="main" className={cn('flex-1 pb-24 md:pb-6', fullBleed ? 'p-2 md:p-3 md:pl-0' : 'p-4 md:p-6 md:pl-3')}>
          <Outlet />
        </main>
      </div>

      <FloatingTimerDock path={loc.pathname} />

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-2 bottom-2 z-40 flex justify-around rounded-[1.6rem] bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_10px_28px_-16px_rgba(40,70,50,.55)] backdrop-blur-md dark:bg-card/95 md:hidden" aria-label="Quick navigation">
        {NAV.filter((n) => MOBILE.includes(n.to)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-extrabold', isActive ? 'text-ink' : 'text-muted')}>
            {({ isActive }) => (
              <>
                <span className={cn('grid h-9 w-12 place-items-center rounded-full transition-transform', isActive && 'scale-110 bg-mint')}>
                  <NavIcon name={n.icon} size={26} />
                </span>
                {n.label}
              </>
            )}
          </NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex min-w-16 flex-col items-center gap-0.5 px-2 py-1.5 text-[11px] font-extrabold text-muted">
          <span className="grid h-9 w-12 place-items-center">
            <NavIcon name="more" size={26} />
          </span>
          More
        </button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Explore StudyLand">
        <div className="grid grid-cols-3 gap-2">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setMore(false)} className="flex flex-col items-center gap-1.5 rounded-[1.2rem] p-3 text-center text-xs font-extrabold shadow-soft" style={{ background: `${n.tint}88` }}>
              <NavIcon name={n.icon} size={34} />
              {n.label}
            </Link>
          ))}
        </div>
      </Modal>
    </div>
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
  const isDark = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <header className="sticky top-2 z-30 mx-2 mt-2 flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 shadow-[0_10px_28px_-20px_rgba(40,70,50,.55)] backdrop-blur-md dark:bg-card/90 md:mx-3 md:ml-0 md:mt-3 md:gap-3 md:px-4">
      <Link to="/app" className="md:hidden">
        <Logo compact />
      </Link>
      <ActiveTimerChip />
      <div className="ml-auto flex items-center gap-2">
        <Link to="/app/achievements" className="hidden items-center gap-2 rounded-full bg-lav/80 px-3 py-1.5 text-sm font-extrabold sm:flex" title={`${lp.into}/${lp.needed} XP to next level`}>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-xs shadow-sm">{lp.level}</span>
          <span className="hidden lg:inline">Level</span>
          <span className="h-2.5 w-16 overflow-hidden rounded-full bg-white/80">
            <span className="block h-full rounded-full bg-[var(--sl-lav-strong)]" style={{ width: `${lp.pct * 100}%` }} />
          </span>
        </Link>
        <span className="hidden items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-sm font-extrabold sm:flex" title="Experience points (permanent)">
          <XpLeaf size={18} />
          {wallet.xp.toLocaleString()} <span className="sr-only">experience points</span>
        </span>
        <Link to="/app/stats?tab=points" className="flex items-center gap-1.5 rounded-full bg-butter px-3 py-1.5 text-sm font-extrabold shadow-[0_3px_0_var(--sl-yellow-strong)] transition-transform hover:-translate-y-0.5" title="Study Points (spend on building)">
          <PointCoin size={20} />
          {wallet.points.toLocaleString()} <span className="sr-only">Study Points</span>
        </Link>
        <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink/5" aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setS({ theme: isDark ? 'light' : 'dark' })}>
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <Link to="/app/notifications" className="relative grid h-10 w-10 place-items-center rounded-full transition-transform hover:rotate-12 hover:bg-ink/5" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <NavIcon name="bell" size={26} />
          {unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#e5577f] px-1 text-[10px] font-black text-white ring-2 ring-white">{unread > 9 ? '9+' : unread}</span>}
        </Link>
        <Link to="/app/profile" className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-sky shadow-soft ring-2 ring-white" aria-label={`Profile${name ? ` of ${name}` : ''}`}>
          <svg viewBox="-16 -62 32 40" width={40} height={40} aria-hidden>
            <Avatar cfg={avatar} />
          </svg>
        </Link>
      </div>
    </header>
  );
}

function ActiveTimerChip() {
  const active = useTimer((s) => s.active);
  const now = useNow(active?.running ? 1000 : null);
  const loc = useLocation();
  // My Land and other pages show the floating timer instead; Build and Town keep this compact chip.
  if (!active || !(loc.pathname.startsWith('/app/build') || loc.pathname.startsWith('/app/town'))) return null;
  const rem = remaining(active, now);
  const label = active.mode === 'focus' || active.mode === 'custom' ? 'Focusing' : active.mode === 'stopwatch' ? 'Stopwatch' : 'Cozy break';
  return (
    <Link to="/app/focus" className="flex items-center gap-2 rounded-full bg-mint px-3 py-1.5 text-sm font-extrabold shadow-[0_3px_0_#9fd3a6]" aria-live="off">
      <BookOpen size={16} />
      {label} · <span className="tabular-nums">{formatDuration(rem ?? elapsed(active, now))}</span>
      {!active.running && <span className="text-xs opacity-70">(paused)</span>}
    </Link>
  );
}

/** Keeps a running session visible (and controllable) as a small floating widget while you wander around. */
function FloatingTimerDock({ path }: { path: string }) {
  const active = useTimer((s) => s.active);
  const hidden = !active || path === '/app' || path === '/app/' || path.startsWith('/app/focus') || path.startsWith('/app/build') || path.startsWith('/app/town');
  if (hidden) return null;
  return (
    <div className="anim-rise fixed bottom-24 right-3 z-30 md:bottom-5 md:right-5">
      <FloatingTimer />
    </div>
  );
}
