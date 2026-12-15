/**
 * Onboarding as a walk through the StudyLand world.
 *
 * The first two scenes follow the approved designs exactly (welcome + display
 * name in the sunny meadow). Every later question lives in another part of
 * the same continuous landscape — flower garden, forest path, riverside,
 * village, sunset orchard — and "Next" pans the camera there. The llama walks
 * while the ground slides by; the panda ducks behind the foreground bushes
 * and pops back up in the next scene. Finishing walks you through the night
 * to your empty plot as the sun rises.
 *
 * Collected data is unchanged: name, goals, avatar, companion, land theme,
 * age group and timer preferences → completeOnboarding().
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { takeNext, peekNext, safeNext } from '@/lib/returnTo';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { SiteLogoLink } from '@/components/site/SiteChrome';
import { PointCoin } from '@/components/brand';
import { randomAvatar } from '@/features/avatar/AvatarEditor';
import { Avatar, COMPANIONS, Companion, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { useGame } from '@/stores/game';
import { useAuth } from '@/stores/auth';
import { useSettings } from '@/stores/settings';
import { NEIGHBORHOODS, PLOTS } from '@/game/town';
import { HouseScene } from '@/engine/HouseScene';
import { emptyHouse } from '@/engine/types';
import { ownedBlocks } from '@/engine/land';
import { ECONOMY } from '@/game/config';
import { isPlus } from '@/game/plans';
import { cn } from '@/lib/utils';
import { cleanText } from '@/lib/sanitize';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { type LandTheme } from '@/components/GardenBackdrop';
import { WorldScene, type SkyPhase } from '@/world/WorldScene';
import { LlamaArt, type LlamaMood } from '@/world/mascots';
import { PeekingPanda } from '@/world/PeekingPanda';
import { FirstMinute } from '@/features/onboarding/FirstMinute';
import { OptionTile, PillInput, Sparkle, SparkBurst, StepRail, WorldBody, WorldButton, WorldTitle } from '@/world/WorldUI';

const THEMES: Array<{ id: LandTheme; name: string; blurb: string }> = [
  { id: 'meadow', name: 'Flower Meadow', blurb: 'Wildflowers everywhere' },
  { id: 'forest', name: 'Forest Garden', blurb: 'Tall trees, dappled shade' },
  { id: 'riverside', name: 'Riverside', blurb: 'A sparkling stream' },
  { id: 'blossom', name: 'Cherry Blossom', blurb: 'Petals on the breeze' },
  { id: 'countryside', name: 'Sunny Countryside', blurb: 'Golden fields' },
];

/** step → camera zone & sky. Steps 0–1 share the meadow, exactly like the designs. */
// Short on purpose: a name, how you like to study, a look (one tap to skip), a buddy and the one
// safety question, then your land. Everything has a sensible default and can be changed later.
const STEPS = [
  { id: 'welcome', zone: 0, phase: 'day' },
  { id: 'name', zone: 0.05, phase: 'day' },
  { id: 'rhythm', zone: 1, phase: 'day' },
  { id: 'look', zone: 2, phase: 'day' },
  { id: 'companion', zone: 3, phase: 'day' },
  { id: 'age', zone: 5, phase: 'sunset' },
  { id: 'reveal', zone: 6, phase: 'night' },
] as const satisfies ReadonlyArray<{ id: string; zone: number; phase: SkyPhase }>;
const RAIL = ['Your name', 'Your rhythm', 'Your look', 'Study buddy', 'Your age'];

/** Study goal → a daily target. Gentle numbers: the goal can be reached in one sitting or two. */
const GOALS = [
  { id: 'habit', name: 'Build a habit', body: 'A little most days', daily: 25 },
  { id: 'keep-up', name: 'Keep up with classes', body: 'About an hour a day', daily: 60 },
  { id: 'exams', name: 'Get ready for exams', body: 'An hour and a half', daily: 90 },
] as const;
const LENGTHS = [
  { min: 15, rest: 3, name: 'Gentle' },
  { min: 25, rest: 5, name: 'Classic' },
  { min: 50, rest: 10, name: 'Deep' },
] as const;

const FREE_COMPANIONS = COMPANIONS.filter((c) => !isPlus('companion', c.kind));
const EASE = [0.62, 0, 0.3, 1] as const;

export default function OnboardingPage() {
  const onboarded = useGame((s) => s.profile.onboarded);
  // only someone with an account can go on to checkout; guests start on their land
  const signedIn = useAuth((s) => !!s.user);
  const complete = useGame((s) => s.completeOnboarding);
  const updateProfile = useGame((s) => s.updateProfile);
  const settings = useSettings();
  const reduced = usePrefersReducedMotion(settings.reducedMotion);
  const nav = useNavigate();

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [settled, setSettled] = useState(true);
  const [phase, setPhase] = useState<SkyPhase>('day');
  const [cheer, setCheer] = useState(0); // bumps on every selection → llama hop + sparkles
  const [nameShake, setNameShake] = useState(0);

  const [name, setName] = useState('');
  // everyone starts with a random free look; the wardrobe is one tap away later
  const [avatar, setAvatar] = useState<AvatarConfig>(() => randomAvatar(false));
  const [goal, setGoal] = useState<(typeof GOALS)[number]['id']>('habit');
  const [length, setLength] = useState<number>(25);
  const [companion, setCompanion] = useState<CompanionKind>(FREE_COMPANIONS[0]?.kind ?? 'cat');
  const theme: LandTheme = 'meadow';
  const [age, setAge] = useState<'teen' | 'adult' | 'child' | ''>('');

  const cur = STEPS[step];

  // Sky follows the journey. The reveal walks through the night, then the sun rises over your land.
  useEffect(() => {
    if (cur.id !== 'reveal') return setPhase(cur.phase);
    setPhase('night');
  }, [cur]);
  const onSettle = () => {
    setSettled(true);
    if (STEPS[step].id === 'reveal') {
      window.setTimeout(() => setPhase('dawn'), reduced ? 0 : 500);
      window.setTimeout(() => setPhase('day'), reduced ? 0 : 2600);
    }
  };

  if (onboarded && cur.id !== 'reveal') return <BackToWhere />;

  const go = (d: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, step + d));
    if (next === step) return;
    setDir(d);
    if (Math.abs(STEPS[next].zone - cur.zone) > 0.2 && !reduced) setSettled(false);
    setStep(next);
  };
  const react = () => setCheer((c) => c + 1);

  const submitName = () => {
    if (!cleanText(name, 30)) {
      setNameShake((n) => n + 1);
      return;
    }
    go(1);
  };

  const finish = () => {
    const themeIdx = THEMES.findIndex((t) => t.id === theme);
    const hood = NEIGHBORHOODS[Math.max(0, themeIdx) % NEIGHBORHOODS.length];
    const plot = PLOTS.find((p) => p.neighborhood === hood.id) ?? PLOTS[0];
    complete({ displayName: cleanText(name, 30) || 'Friend', goals: [goal], avatar, companion, plotId: plot.id, ageGroup: age === 'adult' ? 'adult' : age === 'child' ? 'child' : 'teen' });
    updateProfile({ landTheme: theme });
    const pace = LENGTHS.find((l) => l.min === length)!;
    useSettings.getState().set({ focusMin: pace.min, shortMin: pace.rest, dailyGoalMin: GOALS.find((g) => g.id === goal)!.daily });
    if (age === 'child') useSettings.getState().setPrivacy({ discoverable: false, friendRequests: 'nobody' });
    go(1);
  };

  const welcomeName = cleanText(name, 30);
  const hero = step <= 1;
  const llamaMood: LlamaMood = !settled ? 'walk' : cur.id === 'reveal' ? 'happy' : 'idle';

  return (
    <WorldScene
      zone={cur.zone}
      phase={phase}
      reduced={reduced}
      onSettle={onSettle}
      className="fixed inset-0"
      stage={<Mascots step={step} dir={dir} settled={settled} hero={hero} llamaMood={llamaMood} cheer={cheer} reduced={reduced} reveal={cur.id === 'reveal'} />}
    >
      <div className="sl-scroll absolute inset-0 overflow-y-auto">
        {/* the site logo greets you where the landing's header left off; the back button takes its place later */}
        {step < 2 && (
          <div className="fixed left-4 top-4 z-20 md:left-7 md:top-5">
            <SiteLogoLink />
          </div>
        )}
        {/* back + progress rail */}
        {step >= 2 && cur.id !== 'reveal' && (
          <button
            onClick={() => go(-1)}
            className="fixed left-4 top-4 z-20 grid h-12 w-12 place-items-center rounded-full border-[2.5px] border-[#1d2a24] bg-[#fff8ec] text-[#1d2a24] shadow-[3px_4px_0_#1d2a24] transition-transform hover:-translate-x-0.5 active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft size={22} strokeWidth={3} />
          </button>
        )}
        <AnimatePresence>
          {step >= 1 && cur.id !== 'reveal' && (
            <motion.div
              className="fixed right-3 top-1/2 z-20 -translate-y-1/2 sm:right-5"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <StepRail count={RAIL.length} index={step - 1} labels={RAIL} onJump={(i) => go(i + 1 - step)} />
            </motion.div>
          )}
        </AnimatePresence>

        <main className="relative z-10 mx-auto flex min-h-full w-full max-w-[46rem] flex-col items-center px-5 pr-14 sm:pr-16">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.section
              key={step}
              className={cn('flex w-full flex-col items-center', hero ? 'pt-[20vh] sm:pt-[22vh]' : cur.id === 'reveal' ? 'pt-[7vh]' : 'py-[9vh]')}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.2, 0.8, 0.3, 1], delay: reduced ? 0 : hero ? 0.1 : 0.55 } }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, transition: { duration: 0.28, ease: 'easeIn' } }}
            >
              {cur.id === 'welcome' && (
                <>
                  <WorldTitle className="max-w-[14ch]">Your little world awaits!</WorldTitle>
                  <WorldBody className="mt-4">Study, grow and build a little world of your own.</WorldBody>
                  <div className="relative mt-[6vh]">
                    <Sparkle className="-left-6 -top-4" delay={0.2} />
                    <Sparkle className="-right-5 -top-6" size={14} delay={1.4} />
                    <Sparkle className="-bottom-5 right-10" size={12} delay={2.1} color="#fff" />
                    <WorldButton onClick={() => go(1)}>Let’s Get Started</WorldButton>
                  </div>
                  <Link to="/login" className="mt-5 rounded-full px-3 py-1 text-sm font-bold text-[#1d2a24] underline decoration-[#ffd23f] decoration-[3px] underline-offset-4 [-webkit-text-stroke:4px_#fff8ec] [paint-order:stroke_fill] transition hover:decoration-[#1d2a24]">
                    I already have an account
                  </Link>
                </>
              )}

              {cur.id === 'name' && (
                <>
                  <WorldTitle className="max-w-[14ch]">Enter your display name!</WorldTitle>
                  <PillInput
                    key={nameShake}
                    invalid={nameShake > 0}
                    className="mt-[5vh]"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onNext={submitName}
                    placeholder="Username"
                    aria-label="Display name"
                    maxLength={30}
                    autoFocus
                    autoComplete="nickname"
                  />
                  <p className={cn('mt-5 rounded-full bg-[#fff8ec] px-3 py-1 text-sm font-bold shadow-[0_0_0_2px_#1d2a24]', nameShake ? 'text-[#b4392b]' : 'text-[#1d2a24]')} aria-live="polite">
                    {nameShake ? 'Pop in a name or nickname first.' : 'This is how friends will see you. You can change it later.'}
                  </p>
                </>
              )}

              {cur.id === 'rhythm' && (
                <Step title="How do you like to study?" body="This sets your timer and a small daily goal.">
                  <div className="flex w-full flex-col gap-5 rounded-sheet border-[2.5px] border-[#1d2a24] bg-[#fff8ec] p-5 shadow-[4px_6px_0_#1d2a24]">
                    <fieldset>
                      <legend className="mb-2 font-display text-lg font-semibold">I’d like to</legend>
                      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Study goal">
                        {GOALS.map((g) => (
                          <OptionTile key={g.id} on={goal === g.id} onClick={() => (setGoal(g.id), react())} className="px-3 py-3">
                            <span className="font-display text-base font-semibold leading-tight">{g.name}</span>
                            <span className="text-sm">{g.body}</span>
                          </OptionTile>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="mb-2 font-display text-lg font-semibold">One session is</legend>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Session length">
                        {LENGTHS.map((l) => (
                          <Pill key={l.min} on={length === l.min} onClick={() => (setLength(l.min), react())}>
                            {l.name} · {l.min} min
                          </Pill>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                  <Next onClick={() => go(1)} />
                </Step>
              )}

              {cur.id === 'look' && (
                <Step title="This is you!" body="Shuffle until it feels right. The full wardrobe is waiting in your profile.">
                  <motion.svg key={JSON.stringify(avatar)} viewBox="-32 -66 64 72" className="h-[min(36vh,18rem)] w-auto overflow-visible" initial={reduced ? false : { scale: 0.86, y: 14 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 18 }} role="img" aria-label="Your avatar">
                    <ellipse cx={0} cy={1} rx={18} ry={4} fill="#2f4a3a" opacity={0.14} />
                    <Avatar cfg={avatar} pose="wave" />
                  </motion.svg>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button type="button" onClick={() => (setAvatar(randomAvatar(false)), react())} className="min-h-12 rounded-full border-[2.5px] border-[#1d2a24] bg-[#fff8ec] px-5 font-display text-lg font-bold text-[#1d2a24] shadow-[3px_4px_0_#1d2a24] transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
                      Shuffle
                    </button>
                    <WorldButton size="md" onClick={() => go(1)}>
                      That’s me
                    </WorldButton>
                  </div>
                </Step>
              )}

              {cur.id === 'companion' && (
                <Step title="Meet your study buddy!" body="They keep you company while you study, and they never mind if you take a day off.">
                  {/* The chosen buddy takes the stage — big, happy and reacting to being picked. */}
                  <div className="relative -mt-2 mb-1 grid w-full place-items-center">
                    <div aria-hidden className="absolute bottom-3 h-10 w-56 rounded-[50%] bg-[#2f4a3a]/12 blur-[2px]" />
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.svg
                        key={companion}
                        viewBox="-19 -33 38 35"
                        className="relative h-[min(28vh,14rem)] w-auto overflow-visible"
                        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.7 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.85, transition: { duration: 0.18 } }}
                        transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 18 }}
                        aria-hidden
                      >
                        <g className={reduced ? undefined : 'anim-bob'}>
                          <Companion kind={companion} mood="happy" />
                        </g>
                      </motion.svg>
                    </AnimatePresence>
                    <p className="relative mt-1 rounded-full bg-[#fff8ec] px-4 py-1 font-display text-xl font-bold text-[#1d2a24] shadow-[0_0_0_2.5px_#1d2a24,3px_4px_0_#1d2a24]" aria-live="polite">
                      {FREE_COMPANIONS.find((c) => c.kind === companion)?.name ?? ''}
                      <span className="ml-2 text-sm font-bold text-[#6b786f]">{FREE_COMPANIONS.find((c) => c.kind === companion)?.blurb}</span>
                    </p>
                  </div>
                  <div className="mt-3 grid w-full max-w-md grid-cols-3 gap-2 sm:gap-3" role="radiogroup" aria-label="Companion">
                    {FREE_COMPANIONS.map((c) => {
                      const on = companion === c.kind;
                      return (
                        <OptionTile key={c.kind} on={on} onClick={() => (setCompanion(c.kind), react())} className="px-1 pb-2 pt-1.5">
                          <svg viewBox="-22 -36 44 40" width={64} height={58} aria-hidden>
                            <ellipse cx={0} cy={1} rx={16} ry={4} fill="#2f4a3a" opacity={0.1} />
                            <Companion kind={c.kind} mood={on ? 'happy' : 'idle'} />
                          </svg>
                          <span className="font-display text-sm font-semibold leading-tight">{c.name.split(' ')[0]}</span>
                        </OptionTile>
                      );
                    })}
                  </div>
                  <Next onClick={() => go(1)} label={`Choose ${FREE_COMPANIONS.find((c) => c.kind === companion)?.name.split(' ')[0] ?? 'buddy'}`} />
                </Step>
              )}

              {cur.id === 'age' && (
                <Step title="One last thing" body="How old are you? We only use this to keep friends and study rooms safe.">
                  <div className="w-full rounded-sheet border-[2.5px] border-[#1d2a24] bg-[#fff8ec] p-5 shadow-[4px_6px_0_#1d2a24]">
                    <fieldset>
                      <legend className="mb-1.5 font-display text-lg font-semibold">Your age group</legend>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Age group">
                        {(
                          [
                            ['child', 'Under 13'],
                            ['teen', '13–17'],
                            ['adult', '18 or older'],
                          ] as const
                        ).map(([id, label]) => (
                          <Pill key={id} on={age === id} onClick={() => (setAge(id), react())}>
                            {label}
                          </Pill>
                        ))}
                      </div>
                    </fieldset>
                    {age === 'child' && <p className="mt-3 rounded-tile bg-[#fff3c4] p-3 text-sm">Welcome! You can build, study and use every personal feature. Community spaces and friend discovery stay switched off for under-13s.</p>}
                    
                  </div>
                  <div className="relative mt-7">
                    <Sparkle className="-left-6 -top-4" delay={0.3} />
                    <Sparkle className="-right-5 -top-5" size={14} delay={1.5} />
                    <WorldButton onClick={finish} disabled={!age}>
                      Reveal my land
                    </WorldButton>
                  </div>
                  {!age && <p className="mt-3 rounded-full bg-[#fff8ec] px-3 py-1 text-sm font-bold text-[#3f4a44] shadow-[0_0_0_2px_#1d2a24]">Choose an age group to continue.</p>}
                </Step>
              )}

              {cur.id === 'reveal' && (
                <Reveal name={welcomeName} avatar={avatar} companion={companion} reduced={reduced} ready={settled} onExplore={() => nav((signedIn && takeNext()) || '/app')} />
              )}
            </motion.section>
          </AnimatePresence>
        </main>
      </div>
    </WorldScene>
  );
}

/** Already set up: on to wherever sign-in started from (an invite link, a plan), or home. */
function BackToWhere() {
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  // the page they were opening when we found out they hadn't loaded yet
  const [to] = useState(() => peekNext() ?? safeNext(from) ?? '/app');
  useEffect(() => void takeNext(), []);
  return <Navigate to={to} replace />;
}

/* ───────── characters on stage ───────── */
function Mascots({ step, dir, settled, hero, llamaMood, cheer, reduced, reveal }: { step: number; dir: number; settled: boolean; hero: boolean; llamaMood: LlamaMood; cheer: number; reduced: boolean; reveal: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {/* llama: stays with you and walks while the world slides past */}
      <motion.div
        className="absolute bottom-[5vh] left-[3vw] origin-bottom-left"
        initial={false}
        animate={{ height: hero ? 'min(60vh, 44vw)' : reveal ? 'min(36vh, 30vw)' : 'min(40vh, 26vw)', left: '3vw' }}
        transition={{ duration: reduced ? 0 : 1.2, ease: EASE }}
        style={{ aspectRatio: '240 / 304' }}
      >
        <div key={cheer} className={cn('relative h-full w-full', cheer > 0 && 'm-hop')}>
          <LlamaArt mood={cheer > 0 && settled ? 'happy' : llamaMood} className="sl-inked h-full w-full" />
          {cheer > 0 && <SparkBurst className="left-[62%] top-[14%]" />}
        </div>
      </motion.div>

      {/* panda: rides the foreground bushes, then peeks out in each new scene */}
      <AnimatePresence initial={false} custom={dir}>
        <motion.div
          key={reveal ? 'reveal' : step <= 1 ? 'meadow' : step}
          custom={dir}
          className="absolute -bottom-[4vh] -right-[3vw]"
          style={{ width: hero ? 'min(40vw, 62vh)' : 'min(30vw, 46vh)', aspectRatio: '300 / 290' }}
          variants={{
            enter: (d: number) => ({ x: reduced ? 0 : `${110 * d}vw`, opacity: reduced ? 0 : 1 }),
            center: { x: 0, opacity: 1 },
            exit: (d: number) => ({ x: reduced ? 0 : `${-140 * d}vw`, opacity: reduced ? 0 : 1 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: reduced ? 0.2 : 1.7, ease: EASE }}
        >
          <PeekingPanda settled={settled} hero={hero} cheer={cheer} reveal={reveal} reduced={reduced} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ───────── final reveal ───────── */
function Reveal({ name, avatar, companion, reduced, ready, onExplore }: { name: string; avatar: AvatarConfig; companion: CompanionKind; reduced: boolean; ready: boolean; onExplore: () => void }) {
  const starter = emptyHouse(6);
  return (
    <div className="flex w-full flex-col items-center">
      <WorldTitle className="max-w-[18ch]">{`Welcome to your little world${name ? `, ${name}` : ''}!`}</WorldTitle>
      <WorldBody className="mt-3">This patch of land is all yours. Every focus session helps it grow.</WorldBody>
      <motion.div
        className="mx-auto -mt-2 h-[38vh] w-full max-w-3xl [mask-image:radial-gradient(closest-side,#000_78%,transparent)]"
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={ready ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.9, y: 30 }}
        transition={{ duration: reduced ? 0 : 1, ease: [0.2, 0.8, 0.3, 1], delay: reduced ? 0 : 0.4 }}
      >
        {ready && (
          <HouseScene
            house={starter}
            interactive={false}
            avatar={{ cfg: avatar, pose: 'wave' }}
            companion={{ kind: companion, mood: 'happy' }}
            freshLand={reduced ? [] : ownedBlocks(starter)}
            reducedMotion={reduced}
            scenery={false}
            fit="land"
            // the same lawn, hedges and street as My Land (it used to show the old floating island)
            setting="lot"
            className="h-full w-full"
            ariaLabel="Your new empty land with your character and companion"
          />
        )}
      </motion.div>
      <motion.div
        className="flex flex-col items-center gap-4"
        initial={{ opacity: 0, y: 16 }}
        animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
        transition={{ duration: reduced ? 0 : 0.6, delay: reduced ? 0 : 1.6 }}
      >
        <span className="relative flex items-center gap-2 rounded-full border-[2.5px] border-[#1d2a24] bg-[#ffd23f] px-5 py-2 text-lg font-black text-[#1d2a24] shadow-[3px_4px_0_#1d2a24]">
          <Sparkle className="-left-4 -top-3" />
          <PointCoin size={28} /> {ECONOMY.starterPoints} Study Points welcome gift
        </span>
        <FirstMinute companion={companion} reduced={reduced} onDone={onExplore} />
      </motion.div>
    </div>
  );
}

/* ───────── layout helpers ───────── */
function Step({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col items-center">
      <WorldTitle className="max-w-[16ch]">{title}</WorldTitle>
      {body && <WorldBody className="mb-6 mt-3">{body}</WorldBody>}
      {children}
    </div>
  );
}

function Next({ onClick, label = 'Next' }: { onClick: () => void; label?: string }) {
  return (
    <div className="mt-7">
      <WorldButton size="md" onClick={onClick}>
        {label}
      </WorldButton>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        'min-w-[4.6rem] rounded-full border-[3px] px-4 py-2 font-extrabold transition-all duration-200',
        on ? 'border-accent bg-[#e6f6e1] text-accent-ink shadow-[3px_4px_0_var(--sl-accent)]' : 'border-[#e7ece6] bg-white text-[#3f4a44] hover:-translate-y-0.5 hover:border-[#bfe3c3]',
      )}
    >
      {children}
    </button>
  );
}

