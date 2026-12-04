import { useEffect, useState } from 'react';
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
import { CommunityPresenceBeacon } from '@/features/social/presence';
import { SKY_FOR, useDayPhase } from '@/world/daynight';

export const NAV: Array<{ to: string; label: string; icon: NavIconName; end?: boolean; group: string; tint: string }> = [
  { to: '/app', label: 'My Land', icon: 'home', end: true, group: 'My world', tint: '#c9ebcb' },
  { to: '/app/build', label: 'Build', icon: 'build', group: 'My world', tint: '#ffd5b8' },
  { to: '/app/town', label: 'Town', icon: 'town', group: 'My world', tint: '#b3e3f6' },
  { to: '/app/focus', label: 'Focus', icon: 'focus', group: 'Study', tint: '#ffe08a' },
  { to: '/app/planner', label: 'Planner', icon: 'planner', group: 'Study', tint: '#c9ebcb' },
  { to: '/app/stats', label: 'Statistics', icon: 'stats', group: 'Study', tint: '#b3e3f6' },
  { to: '/app/community', label: 'Community', icon: 'community', group: 'Together', tint: '#f9bdd1' },
  { to: '/app/community/rooms', label: 'Study Rooms', icon: 'focus', group: 'Together', tint: '#ffe08a' },
  { to: '/app/community/messages', label: 'Messages', icon: 'friends', group: 'Together', tint: '#dcd1f6' },
  { to: '/app/shop', label: 'Shop', icon: 'shop', group: 'Collection', tint: '#f9bdd1' },
  { to: '/app/inventory', label: 'Inventory', icon: 'inventory', group: 'Collection', tint: '#ffd5b8' },
  { to: '/app/achievements', label: 'Achievements', icon: 'achievements', group: 'Collection', tint: '#ffe08a' },
  { to: '/app/settings', label: 'Settings', icon: 'settings', group: 'Settings', tint: '#dcd1f6' },
];
const MOBILE = ['/app', '/app/focus', '/app/town', '/app/planner'];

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
    return (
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
const GROUPS = ['My world', 'Study', 'Together', 'Collection', 'Settings'];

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
  const narrow = collapsed || tablet || loc.pathname.startsWith('/app/focus');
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

      <aside className={cn('sticky top-0 z-20 hidden h-dvh shrink-0 p-3 md:block', narrow ? 'w-[80px]' : 'w-[13.5rem]')} aria-label="Main navigation">
        <div className="sl-surface flex h-full flex-col rounded-[var(--sl-r-sheet)] p-2">
          <Link to="/app" className={cn('mb-1 flex items-center rounded-2xl py-1.5', narrow ? 'justify-center' : 'px-2')} aria-label="StudyLand home">
            <Logo compact={narrow} />
          </Link>
          <nav className="sl-scroll sl-noscrollbar flex flex-1 flex-col overflow-y-auto">
            {GROUPS.map((g, gi) => (
              <div key={g} className={cn(g === 'Settings' && 'mt-auto')}>
                {gi > 0 && (narrow || g === 'Settings' ? <div className="mx-auto my-2 h-px w-8 bg-line" /> : <p className="px-3 pb-1 pt-3 text-[10px] font-black uppercase tracking-[0.16em] text-muted/60">{g}</p>)}
                {NAV.filter((n) => n.group === g).map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.end}
                    title={narrow ? n.label : undefined}
                    aria-label={narrow ? n.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative my-px flex items-center gap-2.5 rounded-2xl px-1.5 py-1 text-[0.93rem] font-extrabold transition-colors duration-150',
                        isActive ? 'bg-[#e6f5df] text-[#1f5e33] dark:bg-mint dark:text-ink' : 'text-ink/65 hover:bg-ink/[0.04] hover:text-ink',
                        narrow && 'justify-center px-0',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && !narrow && <span aria-hidden className="absolute -left-2 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#38a853]" />}
                        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-transform duration-200 ease-out group-hover:-rotate-6 group-hover:scale-110', isActive && 'bg-white shadow-[0_2px_6px_-3px_rgba(40,70,50,.4)] dark:bg-card')}>
                          <NavIcon name={n.icon} size={22} />
                        </span>
                        {!narrow && <span className="truncate">{n.label}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <button onClick={() => setCollapsed((c) => !c)} hidden={tablet} className="mt-1 flex items-center justify-center gap-2 rounded-2xl py-2 text-xs font-extrabold text-muted transition-colors hover:bg-ink/5 hover:text-ink" aria-label={narrow ? 'Expand sidebar' : 'Collapse sidebar'}>
            {narrow ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
            {!narrow && 'Collapse'}
          </button>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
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
      <nav className="sl-surface fixed inset-x-2 bottom-2 z-40 flex justify-around rounded-[1.6rem] px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 md:hidden" aria-label="Quick navigation">
        {NAV.filter((n) => MOBILE.includes(n.to)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-extrabold', isActive ? 'text-ink' : 'text-muted')}>
            {({ isActive }) => (
              <>
                <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-[transform,background-color] duration-200', isActive && 'bg-mint')}>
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
            <Link key={n.to} to={n.to} onClick={() => setMore(false)} className="flex flex-col items-center gap-1.5 rounded-[1.2rem] p-3 text-center text-xs font-extrabold transition-transform active:scale-95" style={{ background: `${n.tint}66` }}>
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
          <PointCoin size={20} />
          <span className="tabular-nums">{wallet.points.toLocaleString()}</span>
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
      <span className="relative font-display text-[0.8rem] font-bold leading-none">{level}</span>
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
  const hidden = !active || path === '/app' || path === '/app/' || path.startsWith('/app/focus') || path.startsWith('/app/build') || path.startsWith('/app/town');
  if (hidden) return null;
  return (
    <div className="anim-rise fixed bottom-24 right-3 z-30 md:bottom-5 md:right-5">
      <FloatingTimer />
    </div>
  );
}
