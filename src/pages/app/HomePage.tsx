import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ChevronDown, Circle, CloudSun, Eye, EyeOff, Home, LocateFixed, Maximize2, Minimize2, Minus, MoreHorizontal, PanelTop, Plus, Share2, X } from 'lucide-react';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { HouseScene, type SceneHandle, type ViewMode, type WallMode } from '@/engine/HouseScene';
import { parseTileKey, unroofedTiles } from '@/engine/layout';
import { DayNightButton } from '@/features/house/HouseStage';
import { ShareDialog } from '@/features/house/ShareDialog';
import { useCharacters } from '@/features/house/useCharacters';
import { FloatingTimer } from '@/features/focus/FloatingTimer';
import { TodayTasks } from '@/features/tasks/TodayTasks';
import { GoalsCard } from '@/features/tasks/GoalsCard';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { FriendsStudying } from '@/features/social/FriendsStudying';
import { SkyLayer } from '@/features/sky/SkyLayer';
import { SkyPicker } from '@/features/sky/SkyPicker';
import { skyById, useSky } from '@/features/sky/sky';
import { WorldNav, WorldStatus } from '@/components/layout/AppLayout';
import { Button, ProgressBar } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { nextGoal } from '@/features/house/nextGoal';
import { landArea } from '@/engine/land';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { useDayPhase } from '@/world/daynight';
import { houseStats } from '@/engine/layout';
import { useTimer } from '@/stores/timer';
import { isCountedSession } from '@/game/economy';
import { PointCoin } from '@/components/brand';

export function useTutorial() {
  const house = useGame((s) => s.house);
  const step = useGame((s) => s.profile.tutorialStep);
  const sessions = useTimer((s) => s.history.filter(isCountedSession).length);
  const steps = useMemo(() => {
    const walls = Object.values(house.walls).filter((w) => w.m !== 'wall-fence').length;
    const openings = Object.values(house.walls).filter((w) => w.open).length;
    const furniture = house.objects.length;
    return [
      { title: 'Complete a focus session', body: 'Study for 10+ minutes to earn Study Points.', done: sessions > 0, to: '/app/focus', cta: 'Start focusing' },
      { title: 'Lay your first floor', body: 'Open Build: your first room is ready to place, one step at a time.', done: Object.keys(house.floors).length > 0, to: '/app/build', cta: 'Open Build mode' },
      { title: 'Raise some walls', body: 'Use the Walls tool and drag along the edges of your floor.', done: walls >= 3, to: '/app/build', cta: 'Build walls' },
      { title: 'Add a door or window', body: 'Openings go into existing walls.', done: openings > 0, to: '/app/build', cta: 'Add openings' },
      { title: 'Place your first furniture', body: 'A desk is a great start — your avatar will study at it!', done: furniture > 0, to: '/app/build', cta: 'Decorate' },
      { title: 'Put a roof on top', body: 'Switch to the outside view and use the Roof tool.', done: Object.keys(house.roofs).length > 0, to: '/app/build', cta: 'Add a roof' },
    ];
  }, [house, sessions]);
  const current = steps.findIndex((s) => !s.done);
  return { steps, current, dismissed: step === -1 };
}

/** One glass surface for every floating control, so the HUD reads as a single system. */
const glass = 'sl-glass-bar pointer-events-auto rounded-[0.95rem]';
const iconBtn = 'grid h-10 w-10 place-items-center rounded-[0.7rem] text-ink/70 transition-colors hover:bg-ink/[0.06] hover:text-ink active:scale-95';

/**
 * My Land: the player's own lot in StudyLand town, full screen. The same grass, street,
 * hedges, trees, lanterns and light as the Town map (features/land/TownLot), and the
 * same house renderer — My Land is simply Town, up close.
 *
 * The HUD stays out of the picture: places top-left, status top-right, one camera group
 * on the right edge (everything else behind "More"), the timer bottom-left, one land dock
 * bottom-centre (build actions + how you look at the house) and Today bottom-right.
 * H tucks the whole interface away.
 */
export default function HomePage() {
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const freshLand = useGame((s) => s.freshLand);
  const companionName = useGame((s) => s.companion.name);
  const updateProfile = useGame((s) => s.updateProfile);
  const chars = useCharacters();
  const phase = useDayPhase('town');
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const light = useSettings((s) => s.lightScenes);
  const still = reduced || light;

  const scene = useRef<SceneHandle>(null);
  const [share, setShare] = useState(false);
  const [panel, setPanel] = useState(false);
  const [hud, setHud] = useState(true);
  const [view, setView] = useState<ViewMode>('interior');
  const [wallMode, setWallMode] = useState<WallMode>('cutaway');
  const sky = skyById(useSky((s) => s.current));
  const [skies, setSkies] = useState(false);
  const [full, setFull] = useState(false);
  const maxLevel = useMemo(() => Object.keys(house.floors).reduce((m, k) => Math.max(m, parseTileKey(k).L), 0), [house.floors]);
  const [level, setLevel] = useState(2);

  const tut = useTutorial();
  const showTut = !tut.dismissed && tut.current >= 0;
  const stats = houseStats(house);
  const empty = Object.keys(house.floors).length === 0;
  const roofless = useMemo(() => unroofedTiles(house).length > 0, [house]);
  const goal = nextGoal(house, owned, wallet.points, wallet.studyMin);
  const area = landArea(house);

  // H hides / shows the interface (never while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      if (e.key === 'h' || e.key === 'H') setHud((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  // the town's own colour grade, so the lot is lit exactly like the Town map at this hour
  // a chosen sky sits on top of it; shooting stars bring their own dusk, which the real night already has
  const skyGrade = sky && !(sky.id === 'stars' && phase === 'night') ? sky.grade : undefined;
  const grade = `tw-grade tw-${phase}`;
  const [more, setMore] = useState(false);
  const hasWalls = Object.keys(house.walls).length > 0;

  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 8 }, transition: { duration: 0.3, ease: [0.2, 0.8, 0.3, 1] as const } };

  return (
    <div className="fixed inset-0 z-10 overflow-hidden bg-[#8fc873]">
      <div className="absolute inset-0 transition-[filter] duration-[1600ms]" style={{ filter: skyGrade }}>
      <HouseScene
        ref={scene}
        house={house}
        view={view}
        level={Math.min(level, Math.max(maxLevel, 0))}
        wallMode={wallMode}
        avatar={chars.avatar}
        companion={chars.companion}
        pals={chars.pals}
        reducedMotion={still}
        freshLand={freshLand}
        fit="land"
        setting="lot"
        frameInset={{ top: 0.1, bottom: 0.16 }}
        className={cn('absolute inset-0 h-full w-full', grade)}
        ariaLabel="Your lot in StudyLand town"
      />
      </div>
      {/* air: a whisper of haze toward the top of the screen, a soft vignette at the edges */}
      <div aria-hidden className="sl-lot-air pointer-events-none absolute inset-0" />
      {sky && <SkyLayer sky={sky} still={still} />}

      <h1 className="sr-only">My Land</h1>

      <AnimatePresence>
        {hud && (
          <motion.div key="hud" className="pointer-events-none absolute inset-0 z-20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            {/* top-left: places + this land */}
            <div className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-col items-start gap-2 md:left-4 md:top-4">
              <WorldNav wallet={false} />
              {showTut && (
                // phones: the third row, under the status bar it used to slide beneath
                <div className="max-w-full max-sm:mt-[3.4rem]">
                  <NextStep tut={tut} points={wallet.points} onDismiss={() => updateProfile({ tutorialStep: -1 })} />
                </div>
              )}
            </div>

            {/* top-right: status */}
            {/* on phones the nav takes the full top row, so status drops to the second */}
            <div className="absolute right-3 top-[4.25rem] sm:top-3 md:right-4 md:top-4">
              <WorldStatus />
            </div>

            {/* right edge: the camera, and one quiet "More" for everything else */}
            <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-end gap-2 md:right-4">
              <div className={cn(glass, 'flex flex-col p-1')} role="group" aria-label="Camera">
                <button className={iconBtn} onClick={() => scene.current?.zoomBy(1.2)} aria-label="Zoom in" title="Zoom in">
                  <Plus size={18} />
                </button>
                <button className={iconBtn} onClick={() => scene.current?.zoomBy(1 / 1.2)} aria-label="Zoom out" title="Zoom out">
                  <Minus size={18} />
                </button>
                <button className={iconBtn} onClick={() => scene.current?.resetCamera()} aria-label="Back to the house" title="Back to the house">
                  <LocateFixed size={17} />
                </button>
              </div>
              <div className="relative">
                <div className={cn(glass, 'flex flex-col p-1')}>
                  <DayNightButton className={iconBtn} />
                  <button className={cn(iconBtn, more && 'bg-ink/[0.06] text-ink')} onClick={() => setMore((m) => !m)} aria-expanded={more} aria-haspopup="menu" aria-label="More" title="More">
                    <MoreHorizontal size={18} />
                  </button>
                </div>
                {more && <button aria-hidden tabIndex={-1} className="fixed inset-0 z-0 cursor-default" onClick={() => setMore(false)} />}
                <AnimatePresence>
                  {more && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, x: 10, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 10, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                      className={cn(glass, 'absolute bottom-0 right-[calc(100%+0.5rem)] z-10 flex w-48 origin-right flex-col p-1')}
                      onClick={() => setMore(false)}
                      onKeyDown={(e) => e.key === 'Escape' && setMore(false)}
                    >
                      <MenuItem icon={<CloudSun size={16} />} label="Skies & seasons" onClick={() => setSkies(true)} />
                      <MenuItem icon={full ? <Minimize2 size={16} /> : <Maximize2 size={16} />} label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFull} />
                      <MenuItem icon={<Share2 size={16} />} label="Share my land" onClick={() => setShare(true)} />
                      <MenuItem icon={<EyeOff size={16} />} label="Hide interface" hint="H" onClick={() => setHud(false)} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* bottom-left: the timer keeps running wherever you are */}
            <div className="pointer-events-auto absolute bottom-3 left-3 max-sm:hidden md:bottom-4 md:left-4">
              <FloatingTimer />
            </div>

            {/* bottom-centre: one dock — what you can do with the land, and how you look at the house */}
            <nav aria-label="Land actions" className={cn(glass, 'absolute bottom-3 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 p-1.5 md:bottom-4')}>
              <Link to="/app/build" tabIndex={-1}>
                <Button className="h-11 rounded-[0.75rem] px-4 md:px-5">
                  <NavIcon name="build" size={22} /> Build
                </Button>
              </Link>
              <ToolLink to="/app/build?tool=land" icon="land" label="Grow land" />
              <ToolLink to="/app/exterior" icon="settings" label="Exterior" />
              {!empty && (
                <>
                  <span className="mx-0.5 h-6 w-px bg-ink/10 sm:mx-1" aria-hidden />
                  <div className="flex rounded-[0.7rem] bg-ink/[0.05] p-0.5" role="group" aria-label="House view">
                    <ViewBtn on={view === 'interior'} onClick={() => setView('interior')} icon={<Eye size={15} />} label="Inside" />
                    <ViewBtn on={view === 'exterior'} onClick={() => setView('exterior')} icon={<Home size={15} />} label="Outside" />
                  </div>
                  {view === 'exterior' && roofless && (
                    <Link to="/app/build?tool=roof" title="Your house has no roof yet" className="flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-[0.7rem] bg-[color-mix(in_srgb,var(--sl-honey)_30%,var(--sl-card))] px-3 text-[13px] font-bold text-ink transition-colors hover:bg-[color-mix(in_srgb,var(--sl-honey)_45%,var(--sl-card))]">
                      Add a roof →
                    </Link>
                  )}
                  {view === 'interior' && maxLevel > 0 && (
                    <div className="flex items-center rounded-[0.7rem] bg-ink/[0.05] p-0.5 max-sm:hidden" role="group" aria-label="Visible floors">
                      {Array.from({ length: maxLevel + 1 }).map((_, l) => (
                        <button key={l} onClick={() => setLevel(l)} className={cn('h-8 w-8 rounded-[0.55rem] text-[13px] font-semibold tabular-nums transition-colors', Math.min(level, maxLevel) === l ? 'bg-card text-ink shadow-[0_1px_2px_rgba(43,58,50,.14)]' : 'text-muted hover:text-ink')} aria-pressed={Math.min(level, maxLevel) === l} aria-label={`Show up to floor ${l + 1}`}>
                          {l + 1}
                        </button>
                      ))}
                    </div>
                  )}
                  {view === 'interior' && hasWalls && (
                    <button
                      className="grid h-9 w-9 place-items-center rounded-[0.6rem] text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink max-sm:hidden"
                      onClick={() => setWallMode((m) => (m === 'cutaway' ? 'up' : m === 'up' ? 'down' : 'cutaway'))}
                      aria-label={`Walls: ${wallMode === 'cutaway' ? 'cut away' : wallMode}. Change`}
                      title={`Walls: ${wallMode === 'cutaway' ? 'cut away' : wallMode}`}
                    >
                      <PanelTop size={17} className={cn('transition-transform duration-300', wallMode === 'down' && 'rotate-180', wallMode === 'up' && 'scale-110')} />
                    </button>
                  )}
                </>
              )}
              <button onClick={() => setPanel((o) => !o)} aria-expanded={panel} aria-controls="today-panel" aria-label="Today" className="grid h-11 w-11 place-items-center rounded-[0.75rem] hover:bg-ink/[0.05] lg:hidden">
                <NavIcon name="planner" size={22} />
              </button>
            </nav>

            {/* bottom-right: today */}
            <button
              onClick={() => setPanel((o) => !o)}
              aria-expanded={panel}
              aria-controls="today-panel"
              className={cn(glass, 'absolute bottom-4 right-4 hidden h-12 items-center gap-2 py-1 pl-1.5 pr-4 text-sm font-semibold transition-colors lg:flex', panel && 'bg-accent-soft')}
            >
              <span className="grid h-9 w-9 place-items-center rounded-[0.65rem] bg-ink/[0.05]">
                <NavIcon name="planner" size={22} />
              </span>
              Today
              {goal.progress >= 1 && <span className="h-2 w-2 rounded-full bg-[var(--sl-yellow-strong)]" aria-label="You can afford your next goal" />}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the interface is tucked away: one quiet way back */}
      <AnimatePresence>
        {!hud && (
          <motion.button key="show" {...fade} onClick={() => setHud(true)} className={cn(glass, 'absolute bottom-4 right-4 z-20 flex h-10 items-center gap-2 px-3.5 text-[13px] font-medium text-ink/75 hover:text-ink')} aria-label="Show interface (H)">
            <Eye size={16} /> Show interface <kbd className="rounded bg-ink/[0.07] px-1.5 text-[11px] text-muted">H</kbd>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {panel && hud && (
          <motion.aside
            id="today-panel"
            aria-label="Today"
            className="sl-surface sl-scroll absolute bottom-20 right-3 top-[4.75rem] z-30 flex w-[min(360px,calc(100%-1.5rem))] flex-col overflow-y-auto p-4 md:right-4"
            initial={{ opacity: 0, x: 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 32 }}
            transition={{ duration: 0.32, ease: [0.2, 0.8, 0.3, 1] }}
          >
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-display text-xl">Today</h2>
              <button onClick={() => setPanel(false)} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-ink/[0.06] hover:text-ink" aria-label="Close today panel">
                <X size={18} />
              </button>
            </div>
            {!empty && (
              <p className="mb-2 text-xs text-muted">
                {stats.indoorTiles} indoor tiles · {stats.furniture} things · {Math.max(stats.storeys, 1)} storey{stats.storeys > 1 ? 's' : ''} · {area} tiles of land
              </p>
            )}
            <Fold title="Tasks" icon="planner" defaultOpen>
              <TodayTasks />
            </Fold>
            <Fold title="Growing toward" icon={goal.kind === 'land' ? 'land' : 'shop'} defaultOpen>
              <GoalCard goal={goal} points={wallet.points} />
            </Fold>
            <Fold title="Goals" icon="achievements">
              <GoalsCard />
            </Fold>
            <Fold title="Cozy sounds" icon="companion">
              <SoundMixer compact />
            </Fold>
            <Fold title="Friends studying" icon="friends">
              <FriendsStudying />
            </Fold>
            <div className="mt-2 grid grid-cols-2 gap-1">
              <QuickLink to="/app/upgrades" icon="settings" label="Paint & permits" />
              <QuickLink to="/app/companions" icon="companion" label={companionName || 'Companions'} />
              <QuickLink to="/app/avatar" icon="avatar" label="My look" />
              <QuickLink to="/app/stats" icon="stats" label="My progress" />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      <SkyPicker open={skies} onClose={() => setSkies(false)} />
      <ShareDialog open={share} onClose={() => setShare(false)} />
    </div>
  );
}

function MenuItem({ icon, label, hint, onClick }: { icon: ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex h-10 items-center gap-2.5 rounded-[0.65rem] px-2.5 text-left text-[13px] font-medium text-ink/80 transition-colors hover:bg-ink/[0.05] hover:text-ink">
      <span className="text-muted">{icon}</span>
      <span className="flex-1">{label}</span>
      {hint && <kbd className="rounded bg-ink/[0.07] px-1.5 text-[11px] text-muted">{hint}</kbd>}
    </button>
  );
}

function ViewBtn({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cn('flex h-8 items-center gap-1.5 rounded-[0.55rem] px-2.5 text-[13px] font-medium transition-colors', on ? 'bg-card text-ink shadow-[0_1px_2px_rgba(43,58,50,.14)]' : 'text-muted hover:text-ink')}>
      {icon}
      <span className="max-sm:sr-only">{label}</span>
    </button>
  );
}

/** Collapsible section in the Today panel: no box, just a tidy header row. */
function Fold({ title, icon, defaultOpen = false, children }: { title: string; icon: NavIconName; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-ink/[0.06] py-0.5 first-of-type:border-t-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 rounded-xl px-1 py-2 text-left font-display text-lead font-semibold hover:bg-ink/[0.03]">
        <NavIcon name={icon} size={24} />
        <span className="flex-1">{title}</span>
        <ChevronDown size={18} className={cn('text-muted transition-transform duration-300', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.3, 1] }} className="overflow-hidden">
            <div className="px-1 pb-3 pt-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function ToolLink({ to, icon, label }: { to: string; icon: NavIconName; label: string }) {
  return (
    <Link to={to} className="group flex h-11 items-center gap-1.5 rounded-[0.75rem] px-3 text-sm font-semibold text-ink/80 transition-colors hover:bg-ink/[0.05] hover:text-ink" title={label} aria-label={label}>
      <span className="transition-transform duration-200 group-hover:-rotate-6">
        <NavIcon name={icon} size={22} />
      </span>
      <span className="hidden lg:inline">{label}</span>
    </Link>
  );
}

function GoalCard({ goal, points }: { goal: ReturnType<typeof nextGoal>; points: number }) {
  const left = Math.max(0, goal.cost - points);
  return (
    <div>
      <p className="font-display text-lg font-semibold leading-tight">{goal.label}</p>
      <div className="mt-2 flex items-center gap-2">
        <ProgressBar value={goal.progress} tone="butter" label="Points toward next goal" />
        <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold">
          <PointCoin size={16} /> {goal.cost}
        </span>
      </div>
      <p className="mt-1.5 text-sm text-muted">{left > 0 ? `${left} more Study Points — about ${Math.ceil(left / 25)} focus session${Math.ceil(left / 25) > 1 ? 's' : ''}.` : 'You can afford it now!'}</p>
      <Link to={goal.to} className="mt-2 inline-block">
        <Button size="sm" variant={left > 0 ? 'soft' : 'primary'}>
          {left > 0 ? 'Take a peek' : 'Let’s build it'}
        </Button>
      </Link>
    </div>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: NavIconName; label: string }) {
  return (
    <Link to={to} className="group flex items-center gap-2 rounded-control px-2 py-2 text-sm font-extrabold transition-colors hover:bg-accent-wash dark:hover:bg-ink/10">
      <span className="transition-transform group-hover:-rotate-6">
        <NavIcon name={icon} size={24} />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

/** The one next getting-started step, as a small chip that opens into the full checklist. */
function NextStep({ tut, onDismiss, points }: { tut: ReturnType<typeof useTutorial>; onDismiss: () => void; points: number }) {
  const [open, setOpen] = useState(false);
  const s = tut.steps[tut.current];
  return (
    <div className="sl-glass-bar pointer-events-auto w-[min(20rem,calc(100vw-9rem))] rounded-[0.95rem] p-1 sm:w-[min(20rem,calc(100vw-1.5rem))]">
      <div className="flex items-center gap-1">
        <button onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-2 rounded-[0.7rem] px-2.5 py-2 text-left hover:bg-ink/[0.04]" aria-expanded={open}>
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--sl-yellow-strong)] text-[11px] font-bold text-white tabular-nums">{tut.current + 1}</span>
          <span className="min-w-0 flex-1 truncate text-[13px]">
            <span className="text-muted">Next · </span>
            <span className="font-semibold">{s.title}</span>
          </span>
          <ChevronDown size={15} className={cn('shrink-0 text-muted transition-transform duration-300', open && 'rotate-180')} />
        </button>
        <button onClick={onDismiss} className="grid h-8 w-8 shrink-0 place-items-center rounded-[0.6rem] text-muted hover:bg-ink/[0.05] hover:text-ink" aria-label="Hide the getting started steps" title="Hide">
          <X size={14} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.8, 0.3, 1] }} className="overflow-hidden">
            <div className="px-2.5 pb-2.5 pt-1">
              <div className="flex items-center gap-1" aria-label={`Step ${tut.current + 1} of ${tut.steps.length}`}>
                {tut.steps.map((st, i) => (
                  <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', st.done ? 'bg-accent' : i === tut.current ? 'bg-[var(--sl-yellow-strong)]' : 'bg-ink/10')} />
                ))}
              </div>
              <ul className="mt-2.5 flex flex-col gap-1 text-[13px]">
                {tut.steps.map((st, i) => (
                  <li key={i} className={cn('flex items-center gap-2', st.done && 'text-muted line-through')}>
                    {st.done ? <CheckCircle2 size={14} className="text-accent" /> : <Circle size={14} className="text-muted" />} {st.title}
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex items-center gap-1 text-xs text-muted">
                <PointCoin size={13} /> {points} to spend · {s.body}
              </p>
              <Link to={s.to} tabIndex={-1} className="mt-2.5 inline-block">
                <Button size="sm">{s.cta}</Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
