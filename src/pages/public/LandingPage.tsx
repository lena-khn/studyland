import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, CalendarDays, Coins, Hammer, Heart, Home, Lock, Map, Music, Pause, Play, RotateCcw, ShieldCheck, Sparkles, Timer, Users } from 'lucide-react';
import { PublicShell } from './PublicLayout';
import { HouseScene } from '@/engine/HouseScene';
import { demoStages, STAGE_LABELS } from '@/features/house/demo';
import { Sky } from '@/features/house/HouseStage';
import { Avatar, COMPANIONS, Companion, DEFAULT_AVATAR } from '@/assets/characters';
import { EnvironmentScene, STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { Button, Card, ProgressRing } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { useGame } from '@/stores/game';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { useSettings } from '@/stores/settings';
import { cn, formatDuration } from '@/lib/utils';

const FAQ = [
  ['Is StudyLand free?', 'Yes. Every productivity feature — timer, tasks, planner, statistics, building — is free. Study Points are earned only by studying; they can’t be bought and have no real-world value.'],
  ['Do I need an account?', 'No. Guest mode works instantly and saves everything on your device. If the site has accounts enabled, you can create one later and bring your progress with you once.'],
  ['What happens if I take a break for a few days?', 'Nothing bad. Your house, furniture, achievements and companion stay exactly as they are. Companions never get sad, and progress never decays.'],
  ['Does studying longer earn unlimited points?', 'No. Rewards have gentle daily limits and long sessions aren’t worth more than healthy ones — so there’s no reason to skip sleep, meals or breaks.'],
  ['Is it safe for teens?', 'Profiles are private by default, there are no private messages, community spaces are moderated and filter personal contact details, and under-13s don’t get access to social features.'],
  ['Do I need a webcam or microphone to study with friends?', 'Never. Study rooms show cute avatars, a shared timer, voluntary focus status and friendly reactions — that’s it.'],
];

const FEATURES = [
  { icon: <Hammer />, title: 'Freeform construction', body: 'Lay floors, raise walls, add doors, windows, stairs, balconies and roofs on a snapping isometric grid.' },
  { icon: <Timer />, title: 'Accurate focus timer', body: 'Pomodoro, custom and stopwatch modes that stay accurate in background tabs and survive refreshes.' },
  { icon: <CalendarDays />, title: 'Planner & calendar', body: 'Tasks with steps, recurring routines, exams, deadlines, subjects and daily/weekly/monthly views.' },
  { icon: <Coins />, title: 'Study Points & XP', body: 'Spend points on materials and decor. XP is permanent and unlocks new items as you level up.' },
  { icon: <Users />, title: 'Study together', body: 'Private rooms with synced timers, cute avatars and reactions. No cameras, no pressure.' },
  { icon: <Map />, title: 'A little town', body: 'Explore a cozy town with a library, café, community center and your own plot of land.' },
  { icon: <Music />, title: 'Ambient sound mixer', body: 'Rain, fireplace, café, waves and more — generated live in your browser. Or enjoy silence.' },
  { icon: <ShieldCheck />, title: 'Private by default', body: 'Nothing about you is public unless you choose. Moderated community, blocking and reporting built in.' },
];

function BuildingPreview() {
  const stages = useMemo(() => demoStages(), []);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const [i, setI] = useState(reduced ? stages.length - 1 : 0);
  const [view, setView] = useState<'interior' | 'exterior'>('interior');
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % stages.length), 2600);
    return () => window.clearInterval(t);
  }, [reduced, stages.length]);
  return (
    <div className="relative overflow-hidden rounded-[2.5rem] border-2 border-line shadow-soft">
      <Sky tod="day" weather="clear" className="aspect-[5/4] w-full">
        <HouseScene house={stages[i]} view={i === stages.length - 1 ? view : 'interior'} interactive={false} fit="land" avatar={{ cfg: DEFAULT_AVATAR, pose: i >= 3 ? 'study' : 'wave' }} companion={{ kind: 'cat', mood: i >= 3 ? 'focus' : 'happy' }} className="h-full w-full" ariaLabel={`Example house: ${STAGE_LABELS[i]}`} />
      </Sky>
      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border-2 border-line bg-card/95 px-3 py-1.5 text-sm font-extrabold shadow-soft">
          Example · {STAGE_LABELS[i]}
        </span>
        <div className="flex gap-1" role="group" aria-label="Construction stages">
          {stages.map((_, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={STAGE_LABELS[k]} aria-pressed={i === k} className={cn('h-3 w-3 rounded-full border-2 border-card', i === k ? 'bg-rose' : 'bg-card/80')} />
          ))}
        </div>
        {i === stages.length - 1 && (
          <button onClick={() => setView((v) => (v === 'interior' ? 'exterior' : 'interior'))} className="rounded-full border-2 border-line bg-card/95 px-3 py-1.5 text-sm font-extrabold shadow-soft">
            {view === 'interior' ? 'See outside' : 'See inside'}
          </button>
        )}
      </div>
    </div>
  );
}

function TimerDemo() {
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(25 * 60);
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setLeft((l) => (l > 0 ? l - 30 : 0)), 120);
    return () => window.clearInterval(t);
  }, [running]);
  return (
    <Card className="flex flex-col items-center gap-3">
      <ProgressRing value={1 - left / 1500} size={180} stroke={12}>
        <div className="text-center">
          <div className="text-4xl font-black tabular-nums">{formatDuration(left * 1000)}</div>
          <div className="text-xs font-bold text-muted">{left === 0 ? '+25 Study Points!' : 'Demo (sped up)'}</div>
        </div>
      </ProgressRing>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setRunning((r) => !r)} disabled={left === 0}>
          {running ? <Pause size={16} /> : <Play size={16} />} {running ? 'Pause' : 'Try it'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => { setLeft(1500); setRunning(false); }} aria-label="Reset demo">
          <RotateCcw size={16} />
        </Button>
      </div>
    </Card>
  );
}

export default function LandingPage() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = onboarded ? '/app' : '/onboarding';
  const [env, setEnv] = useState('cafe');
  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-[1fr_1.1fr] md:pt-16">
        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-pink/70 px-3 py-1 text-sm font-extrabold">
            <Sparkles size={14} /> A cozy world built by real focus
          </span>
          <h1 className="mt-4 text-4xl leading-tight md:text-6xl">Build the home of your dreams, one study session at a time.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Start with an empty plot of grass. Every focus session and finished task earns Study Points — spend them on floors, walls, windows, furniture and gardens until your little dollhouse becomes home.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={start}>
              <Button size="lg">
                {onboarded ? 'Open my house' : 'Start studying for free'} <ArrowRight size={20} />
              </Button>
            </Link>
            <a href="#how">
              <Button size="lg" variant="secondary">
                Explore StudyLand
              </Button>
            </a>
          </div>
          <p className="mt-3 text-sm text-muted">No account needed to begin · Works offline · No ads</p>
        </div>
        <div className="relative">
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6 }}>
            <BuildingPreview />
          </motion.div>
          <svg viewBox="-20 -30 40 34" width={70} className="anim-float absolute -left-4 -top-6 hidden md:block" aria-hidden>
            <Companion kind="star" mood="happy" />
          </svg>
          <svg viewBox="-20 -30 40 34" width={70} className="anim-float absolute -right-2 top-1/3 hidden md:block" style={{ animationDelay: '-2s' }} aria-hidden>
            <Companion kind="cloud" mood="idle" />
          </svg>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
        <h2 className="text-center text-3xl md:text-4xl">How StudyLand works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            [<BookOpen key="a" />, 'Focus', 'Start a focus session or pick a task. Your avatar sits down to study with you.'],
            [<PointCoin key="b" size={26} />, 'Earn', 'Finish to earn Study Points and permanent experience. Breaks earn a little too!'],
            [<Hammer key="c" />, 'Build', 'Buy materials and furniture, then build freely — any shape, any layout, many floors.'],
            [<Heart key="d" />, 'Share', 'Visit friends, study together and (only if you want) show your house to the town.'],
          ].map(([icon, title, body], k) => (
            <li key={k}>
              <Card className="h-full">
                <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-peach">{icon}</span>
                <h3 className="text-lg">
                  {k + 1}. {title as string}
                </h3>
                <p className="text-sm text-muted">{body as string}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Construction showcase */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-3xl md:text-4xl">From empty land to a dollhouse full of life</h2>
            <p className="mt-3 text-muted">There are no fixed templates. Drag out floors, draw walls along the grid, drop in arched windows, stack a second storey with stairs and a balcony, then crown it with a roof. Moving things you own is always free, and undo is one click away.</p>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm font-bold">
              {['10 floor & path materials', '9 walls, fences & railings', '6 doors & windows', '6 roof styles', '2 staircases', '60+ furniture, plants & decor'].map((t) => (
                <li key={t} className="flex items-center gap-2 rounded-2xl bg-card px-3 py-2 shadow-soft">
                  <Sparkles size={14} className="text-rose" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {demoStages()
              .filter((_, k) => k === 0 || k === 4)
              .map((h, k) => (
                <figure key={k} className="rounded-3xl border-2 border-line bg-sky/40 p-2">
                  <HouseScene house={h} view="exterior" fit="land" interactive={false} className="h-48 w-full" />
                  <figcaption className="text-center text-sm font-bold">{k === 0 ? 'Day one' : 'A few weeks of focus later'}</figcaption>
                </figure>
              ))}
          </div>
        </div>
      </section>

      {/* Timer + companions */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
        <div className="grid gap-6 md:grid-cols-[320px_1fr]">
          <TimerDemo />
          <Card>
            <h2 className="text-2xl">Companions who are always happy to see you</h2>
            <p className="text-muted">They read beside you while you focus, nap during breaks and celebrate every finished session. They never get sad if you take time off.</p>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {COMPANIONS.map((c, k) => (
                <div key={c.kind} className="flex flex-col items-center rounded-2xl bg-ink/5 p-2 text-center">
                  <svg viewBox="-22 -34 44 38" width={70} height={60} aria-hidden>
                    <Companion kind={c.kind} mood={(['happy', 'focus', 'idle', 'sleep', 'happy', 'idle'] as const)[k]} />
                  </svg>
                  <span className="text-xs font-bold">{c.name.split(' ')[0]}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Card key={f.title} className="h-full">
              <span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-lav">{f.icon}</span>
              <h3>{f.title}</h3>
              <p className="text-sm text-muted">{f.body}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Study together / environments */}
      <section id="town" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
        <div className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
          <div className="overflow-hidden rounded-[2.5rem] border-2 border-line shadow-soft">
            <Sky tod="sunset" weather="clear" className="aspect-[5/4]">
              <EnvironmentScene
                id={env}
                avatars={[
                  { cfg: DEFAULT_AVATAR, pose: 'study', label: 'You', status: 'focusing' },
                  { cfg: { ...DEFAULT_AVATAR, hair: 'curly', hairColor: '#c98b5a', outfitColor: '#b9d8b5', skin: '#c98e66' }, pose: 'sit', label: 'Friend', status: 'break' },
                  { cfg: { ...DEFAULT_AVATAR, hair: 'buns', hairColor: '#9d86d6', outfit: 'dress', outfitColor: '#d8c9f1' }, pose: 'study', label: 'Friend', status: 'focusing' },
                ]}
              />
            </Sky>
          </div>
          <div>
            <h2 className="text-3xl md:text-4xl">Study together, in your own little corner of town</h2>
            <p className="mt-3 text-muted">Invite friends to a private room with a secure link, start a synced timer and send a friendly wave. Or settle into the public library and café spaces. Illustrated avatars only — no cameras, no microphones.</p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Preview environment">
              {STUDY_ENVIRONMENTS.filter((e) => e.id !== 'home').map((e) => (
                <button key={e.id} onClick={() => setEnv(e.id)} aria-pressed={env === e.id} className={cn('rounded-full px-3 py-1.5 text-sm font-extrabold', env === e.id ? 'bg-pink' : 'bg-card shadow-soft')}>
                  {e.name}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Characters shown are illustrations, not real users.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-14">
        <h2 className="mb-6 text-center text-3xl md:text-4xl">Questions, answered</h2>
        <div className="flex flex-col gap-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-blob border-2 border-line bg-card p-5 shadow-soft">
              <summary className="cursor-pointer list-none text-lg font-extrabold">
                <span className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
                {q}
              </summary>
              <p className="mt-2 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-5xl px-4 py-10">
        <Card className="flex flex-col items-center gap-4 bg-[color-mix(in_srgb,var(--sl-pink)_40%,var(--sl-card))] p-10 text-center">
          <svg viewBox="-30 -66 60 72" width={90} aria-hidden>
            <Avatar cfg={DEFAULT_AVATAR} pose="wave" />
          </svg>
          <h2 className="text-3xl md:text-4xl">Your plot of land is waiting.</h2>
          <p className="max-w-lg text-muted">Start a focus session in under ten seconds. No sign-up, no credit card — just you, a timer and a little patch of grass that’s about to become home.</p>
          <Link to={start}>
            <Button size="lg">
              <Home size={20} /> {onboarded ? 'Back to my house' : 'Claim my land'}
            </Button>
          </Link>
          <p className="flex items-center gap-1 text-xs text-muted">
            <Lock size={12} /> Private by default · Study Points can’t be bought
          </p>
        </Card>
      </section>
    </PublicShell>
  );
}
