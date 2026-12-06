import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ChevronDown, Circle, X } from 'lucide-react';
import { useGame } from '@/stores/game';
import { HouseStage } from '@/features/house/HouseStage';
import { ShareDialog } from '@/features/house/ShareDialog';
import { useCharacters } from '@/features/house/useCharacters';
import { FloatingTimer } from '@/features/focus/FloatingTimer';
import { TodayTasks } from '@/features/tasks/TodayTasks';
import { GoalsCard } from '@/features/tasks/GoalsCard';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { FriendsStudying } from '@/features/social/FriendsStudying';
import { Button, ProgressBar } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { nextGoal } from '@/features/house/nextGoal';
import { landArea } from '@/engine/land';
import { cn } from '@/lib/utils';
import { useDayPhase } from '@/world/daynight';
import { houseStats } from '@/engine/layout';
import { useTimer } from '@/stores/timer';
import { PointCoin } from '@/components/brand';

export function useTutorial() {
  const house = useGame((s) => s.house);
  const step = useGame((s) => s.profile.tutorialStep);
  const sessions = useTimer((s) => s.history.filter((h) => h.kind === 'focus').length);
  const steps = useMemo(() => {
    const walls = Object.values(house.walls).filter((w) => w.m !== 'wall-fence').length;
    const openings = Object.values(house.walls).filter((w) => w.open).length;
    const furniture = house.objects.length;
    return [
      { title: 'Complete a focus session', body: 'Study for 10+ minutes to earn Study Points.', done: sessions > 0, to: '/app/focus', cta: 'Start focusing' },
      { title: 'Lay your first floor', body: 'Open Build mode, pick a floor and drag across your land.', done: Object.keys(house.floors).length > 0, to: '/app/build', cta: 'Open Build mode' },
      { title: 'Raise some walls', body: 'Use the Walls tool and drag along the edges of your floor.', done: walls >= 3, to: '/app/build', cta: 'Build walls' },
      { title: 'Add a door or window', body: 'Openings go into existing walls.', done: openings > 0, to: '/app/build', cta: 'Add openings' },
      { title: 'Place your first furniture', body: 'A desk is a great start — your avatar will study at it!', done: furniture > 0, to: '/app/build', cta: 'Decorate' },
      { title: 'Put a roof on top', body: 'Switch to the outside view and use the Roof tool.', done: Object.keys(house.roofs).length > 0, to: '/app/build', cta: 'Add a roof' },
    ];
  }, [house, sessions]);
  const current = steps.findIndex((s) => !s.done);
  return { steps, current, dismissed: step === -1 };
}

const floating = 'sl-hud';

export default function HomePage() {
  const name = useGame((s) => s.profile.displayName);
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const freshLand = useGame((s) => s.freshLand);
  const companionName = useGame((s) => s.companion.name);
  const updateProfile = useGame((s) => s.updateProfile);
  const chars = useCharacters();
  const [share, setShare] = useState(false);
  const [panel, setPanel] = useState(false);
  const tut = useTutorial();
  const showTut = !tut.dismissed && tut.current >= 0;
  // greet for the time of day the world is showing (Settings can pin a phase)
  const phase = useDayPhase('local');
  const hello = { morning: 'Good morning', afternoon: 'Good afternoon', sunset: 'Good evening', night: 'Cozy late night' }[phase];
  const stats = houseStats(house);
  const empty = Object.keys(house.floors).length === 0;
  const goal = nextGoal(house, owned, wallet.points, wallet.xp);
  const line = empty
    ? 'Your land is waiting for its very first tile.'
    : stats.furniture > 8
      ? 'Look how far you’ve come! Your dream home is taking shape.'
      : 'A little progress is still progress.';

  return (
    <div className="relative">
      {/* The land is the whole page. Everything else floats on top and can be tucked away. */}
      <HouseStage
        bare
        fit="land"
        frameInset={{ top: 0.1, bottom: 0.12 }}
        house={house}
        avatar={chars.avatar}
        companion={chars.companion}
        freshLand={freshLand}
        onShare={() => setShare(true)}
        className="h-[calc(100dvh-10rem)] min-h-[420px] md:h-[calc(100dvh-4.75rem)]"
        topLeft={
          // One speech bubble: a greeting, then (while you're new) the single next step. Replaces the separate tutorial card.
          <div className="anim-rise sl-hud relative w-[min(23rem,100%)] rounded-[1.4rem] px-4 py-3">
            <p className="font-display text-lg font-semibold leading-tight">
              {hello}
              {name ? `, ${name}` : ''}!
            </p>
            {showTut ? <TutorialStep tut={tut} onDismiss={() => updateProfile({ tutorialStep: -1 })} points={wallet.points} /> : <p className="text-sm text-muted">{line}</p>}
            <span className="absolute -bottom-1.5 left-8 h-3.5 w-3.5 rotate-45 bg-card" aria-hidden />
          </div>
        }
        extraControls={
          <>
            <div className="flex flex-col items-center gap-2 max-sm:hidden lg:items-start lg:justify-self-start">
              <FloatingTimer />
            </div>
            {/* One clear primary action (Build). Shop and Town already live in the main navigation. */}
            <nav aria-label="Land actions" className={cn('flex items-center gap-1 rounded-full p-1.5', floating)}>
              <Link to="/app/build" tabIndex={-1}>
                <Button className="rounded-full px-6 text-[1.05rem]">
                  <NavIcon name="build" size={24} /> Build
                </Button>
              </Link>
              <ToolLink to="/app/build?tool=land" icon="land" label="Grow land" />
              <ToolLink to="/app/upgrades" icon="settings" label="Paint" />
              <button onClick={() => setPanel((o) => !o)} aria-expanded={panel} aria-controls="today-panel" aria-label="Today" className="grid h-10 w-10 place-items-center rounded-full hover:bg-[#eef8ea] lg:hidden">
                <NavIcon name="planner" size={24} />
              </button>
            </nav>
            <button
              onClick={() => setPanel((o) => !o)}
              aria-expanded={panel}
              aria-controls="today-panel"
              className={cn('hidden items-center gap-2 justify-self-end rounded-full py-1.5 pl-1.5 pr-4 font-extrabold transition-transform hover:-translate-y-0.5 lg:flex', floating, panel && 'bg-mint')}
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#eef8ea] dark:bg-bg2">
                <NavIcon name="planner" size={24} />
              </span>
              Today
            </button>
          </>
        }
      />

      <AnimatePresence>
        {panel && (
          <motion.aside
            id="today-panel"
            aria-label="Today"
            className={cn('sl-scroll absolute bottom-24 right-3 top-16 z-10 flex w-[min(360px,calc(100%-1.5rem))] flex-col overflow-y-auto rounded-[1.75rem] p-4', floating)}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.35, ease: [0.2, 0.8, 0.3, 1] }}
          >
            <div className="mb-1 flex items-center justify-between">
              <h2 className="sl-world-title text-left text-2xl">Today</h2>
              <button onClick={() => setPanel(false)} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-ink/[0.06] hover:text-ink" aria-label="Close today panel">
                <X size={18} />
              </button>
            </div>
            {!empty && (
              <p className="mb-2 flex flex-wrap gap-1.5 text-xs font-extrabold">
                <span className="rounded-full bg-mint px-2 py-0.5">{stats.indoorTiles} cozy tiles</span>
                <span className="rounded-full bg-pink px-2 py-0.5">{stats.furniture} lovely things</span>
                <span className="rounded-full bg-sky px-2 py-0.5">
                  {Math.max(stats.storeys, 1)} storey{stats.storeys > 1 ? 's' : ''}
                </span>
                <span className="rounded-full bg-butter px-2 py-0.5">{landArea(house)} tiles of land</span>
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
      <ShareDialog open={share} onClose={() => setShare(false)} />
    </div>
  );
}

/** Collapsible section in the Today panel: no box, just a tidy header row. */
function Fold({ title, icon, defaultOpen = false, children }: { title: string; icon: NavIconName; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-ink/[0.06] py-0.5 first-of-type:border-t-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 rounded-xl px-1 py-2 text-left font-display text-[1.05rem] font-semibold hover:bg-ink/[0.03]">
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
    <Link to={to} className="group flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-extrabold text-ink/85 transition-colors hover:bg-[#eef8ea] dark:hover:bg-ink/10" title={label} aria-label={label}>
      <span className="transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110">
        <NavIcon name={icon} size={24} />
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
    <Link to={to} className="group flex items-center gap-2 rounded-[1.1rem] px-2 py-2 text-sm font-extrabold transition-colors hover:bg-[#eef8ea] dark:hover:bg-ink/10">
      <span className="transition-transform group-hover:-rotate-6">
        <NavIcon name={icon} size={24} />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

function TutorialStep({ tut, onDismiss, points }: { tut: ReturnType<typeof useTutorial>; onDismiss: () => void; points: number }) {
  const [open, setOpen] = useState(false);
  const s = tut.steps[tut.current];
  return (
    <div className="mt-1.5">
      <div className="flex items-center gap-1" aria-label={`Step ${tut.current + 1} of ${tut.steps.length}`}>
        {tut.steps.map((st, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-500', st.done ? 'bg-[#38a853]' : i === tut.current ? 'bg-[var(--sl-yellow-strong)]' : 'bg-ink/10')} />
        ))}
      </div>
      <button onClick={() => setOpen((o) => !o)} className="mt-2 block text-left text-sm font-bold leading-snug" aria-expanded={open}>
        <span className="text-muted">Next: </span>
        {s.title}
      </button>
      {open && (
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {tut.steps.map((st, i) => (
            <li key={i} className={cn('flex items-center gap-2', st.done && 'text-muted line-through')}>
              {st.done ? <CheckCircle2 size={14} className="text-[#38a853]" /> : <Circle size={14} />} {st.title}
            </li>
          ))}
          <li className="mt-1 flex items-center gap-1 text-xs font-bold text-muted">
            <PointCoin size={14} /> {points} Study Points to spend · {s.body}
          </li>
        </ul>
      )}
      <div className="mt-2.5 flex items-center gap-2">
        <Link to={s.to} tabIndex={-1}>
          <Button size="sm">{s.cta}</Button>
        </Link>
        <button onClick={onDismiss} className="ml-auto flex items-center gap-1 text-xs font-bold text-muted hover:text-ink" aria-label="Hide the getting started steps">
          <X size={14} /> Hide
        </button>
      </div>
    </div>
  );
}
