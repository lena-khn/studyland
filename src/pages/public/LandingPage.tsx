import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { PublicShell } from './PublicLayout';
import { LandingHero } from './LandingHero';
import { HouseScene } from '@/engine/HouseScene';
import { demoStages, STAGE_LABELS } from '@/features/house/demo';
import { Sky } from '@/features/house/HouseStage';
import { Avatar, COMPANIONS, Companion, DEFAULT_AVATAR } from '@/assets/characters';
import { EnvironmentScene, STUDY_ENVIRONMENTS } from '@/features/focus/environments';
import { ProgressRing } from '@/components/ui';
import { ItemThumb } from '@/assets/registry';
import { PointCoin } from '@/components/brand';
import { useGame } from '@/stores/game';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { useSettings } from '@/stores/settings';
import { cn, formatDuration } from '@/lib/utils';

/* Vivid accent set shared by the landing page (matches the hero headline). */
const C = { green: '#3aaa2c', purple: '#9b5cf6', coral: '#ff4f6d', blue: '#1595d3', orange: '#ff9600', ink: '#2e3a33' };

const FAQ = [
  ['Is it free?', 'Yes, all of it. The timer, planner, stats and building tools have no paid tier, and Study Points can only be earned by studying.'],
  ['Do I need an account?', 'No. Guest mode saves to your device. If accounts are switched on you can make one later and bring your house with you.'],
  ['What happens if I skip a week?', 'Nothing. Your house, items and companion stay as they were. There are no streak penalties and nothing decays.'],
  ['Does studying for 6 hours straight earn 6 hours of points?', 'No. Points have a gentle daily cap and long sessions aren’t worth more than normal ones, so skipping sleep never pays off.'],
  ['Is it OK for teens?', 'Profiles are private by default, there are no direct messages, community spaces are moderated, and under-13s don’t get social features.'],
];

const NOPE = [
  ['No streak guilt', 'Miss a day and your companion is still happy to see you.'],
  ['No buying points', 'Every tile in every house was paid for with real focus time.'],
  ['No ads', 'Not in the timer, not in the town, not anywhere.'],
  ['No cameras', 'Study rooms show avatars and a shared timer. That’s it.'],
];

/* ---------- shared bits ---------- */

const glowBtn =
  'inline-flex h-14 items-center justify-center gap-2 rounded-2xl px-9 font-display text-lg font-bold uppercase tracking-wide transition-[transform,box-shadow] duration-100 active:translate-y-[5px] active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2e3a33]/25';
const pill = 'rounded-xl border-2 px-3.5 py-1.5 text-sm font-extrabold transition-colors duration-150';

/** Duolingo-style alternating row: big coloured headline + copy beside an illustration. */
function Row({ title, color, body, art, reverse, children, id }: { title: ReactNode; color: string; body: ReactNode; art: ReactNode; reverse?: boolean; children?: ReactNode; id?: string }) {
  return (
    <div id={id} className="scroll-mt-28 border-t-2 border-[#eef1ec] py-16 first:border-t-0 md:py-20">
      <div className={cn('mx-auto grid max-w-6xl items-center gap-10 px-4 md:grid-cols-2 md:gap-16', reverse && 'md:[&>*:first-child]:order-2')}>
        <div className="mx-auto w-full max-w-lg">{art}</div>
        <div className="text-center md:text-left">
          <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.015em] md:text-5xl" style={{ color }}>
            {title}
          </h2>
          <p className="mt-4 text-lg font-semibold leading-relaxed text-[#5d6b62]">{body}</p>
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </div>
  );
}

function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('overflow-hidden rounded-[1.75rem] border-2 border-[#e4ebe2] bg-white', className)}>{children}</div>;
}

/* ---------- interactive demos ---------- */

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
    <Frame className="relative">
      <Sky tod="day" weather="clear" className="aspect-[5/4] w-full">
        <HouseScene house={stages[i]} view={i === stages.length - 1 ? view : 'interior'} interactive={false} fit="land" avatar={{ cfg: DEFAULT_AVATAR, pose: i >= 3 ? 'study' : 'wave' }} companion={{ kind: 'cat', mood: i >= 3 ? 'focus' : 'happy' }} className="h-full w-full" ariaLabel={`Example house: ${STAGE_LABELS[i]}`} />
      </Sky>
      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-white/95 px-3 py-1.5 text-sm font-extrabold shadow-soft">{STAGE_LABELS[i]}</span>
        <div className="flex gap-1.5 rounded-full bg-white/80 px-2 py-1.5" role="group" aria-label="Construction stages">
          {stages.map((_, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={STAGE_LABELS[k]} aria-pressed={i === k} className={cn('h-3 rounded-full transition-[width,background-color] duration-300', i === k ? 'w-6 bg-[#58d34a]' : 'w-3 bg-[#cfd8d1]')} />
          ))}
        </div>
        {i === stages.length - 1 && (
          <button onClick={() => setView((v) => (v === 'interior' ? 'exterior' : 'interior'))} className="rounded-full bg-white/95 px-3 py-1.5 text-sm font-extrabold shadow-soft">
            {view === 'interior' ? 'See outside' : 'See inside'}
          </button>
        )}
      </div>
    </Frame>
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
    <Frame className="relative flex flex-col items-center gap-5 bg-[#faf8ff] px-6 py-10">
      <svg viewBox="-30 -66 60 72" width={64} className="absolute left-6 top-6" aria-hidden>
        <Avatar cfg={{ ...DEFAULT_AVATAR, accessory: 'headphones' }} pose={running ? 'study' : 'wave'} />
      </svg>
      <svg viewBox="-22 -36 44 40" width={60} className="absolute bottom-6 right-6" aria-hidden>
        <Companion kind="cat" mood={left === 0 ? 'cheer' : running ? 'focus' : 'idle'} />
      </svg>
      <ProgressRing value={1 - left / 1500} size={200} stroke={14}>
        <div className="text-center">
          <div className="font-display text-5xl font-bold tabular-nums text-[#2e3a33]">{formatDuration(left * 1000)}</div>
          <div className="mt-1 text-xs font-extrabold text-muted">{left === 0 ? '+25 Study Points!' : 'Demo (sped up)'}</div>
        </div>
      </ProgressRing>
      <div className="flex gap-2">
        <button onClick={() => setRunning((r) => !r)} disabled={left === 0} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#9b5cf6] px-6 font-display text-lg font-bold text-white shadow-[0_4px_0_0_#7440d6] transition-transform active:translate-y-1 active:shadow-none disabled:opacity-50">
          {running ? <Pause size={18} /> : <Play size={18} />} {running ? 'Pause' : 'Try it'}
        </button>
        <button onClick={() => { setLeft(1500); setRunning(false); }} aria-label="Reset demo" className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#e3dcf5] bg-white text-[#2e3a33] shadow-[0_4px_0_0_#e3dcf5] transition-transform active:translate-y-1 active:shadow-none">
          <RotateCcw size={18} />
        </button>
      </div>
    </Frame>
  );
}

function CompanionGrid() {
  const tints = ['#ffe9dc', '#ece5fb', '#dff3fb', '#e6f7df', '#fff3c7', '#ffe2ea', '#ffe9dc', '#dff3fb', '#e6f7df'];
  const moods = ['happy', 'focus', 'cheer', 'sleep', 'happy', 'idle', 'cheer', 'focus', 'happy'] as const;
  return (
    <Frame className="grid grid-cols-3 gap-2 p-4">
      {COMPANIONS.slice(0, 9).map((c, k) => (
        <div key={c.kind} className="flex flex-col items-center rounded-2xl p-2 text-center" style={{ background: tints[k] }}>
          <svg viewBox="-22 -36 44 40" className="h-auto w-full max-w-[86px]" aria-hidden>
            <Companion kind={c.kind} mood={moods[k]} />
          </svg>
          <span className="text-sm font-extrabold text-[#2e3a33]">{c.name.split(' ')[0]}</span>
        </div>
      ))}
    </Frame>
  );
}

function Step({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 border-b-2 border-[#e4ebe2] px-6 py-8 text-center last:border-b-0 md:border-b-0 md:border-r-2 md:last:border-r-0">
      <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#8a968d]">{label}</span>
      <div className="flex min-h-[84px] items-center">{children}</div>
      <p className="max-w-[17rem] text-[15px] font-semibold leading-snug text-[#5d6b62]">{note}</p>
    </div>
  );
}

/* ---------- page ---------- */

export default function LandingPage() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = onboarded ? '/app' : '/onboarding';
  const [env, setEnv] = useState('cafe');
  return (
    <PublicShell flush>
      <LandingHero />

      {/* One session, start to finish: the actual loop with real numbers */}
      <section id="how" className="scroll-mt-24 bg-[#c9ebcb] px-4 pb-20 pt-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center font-display text-4xl font-bold tracking-[-0.015em] text-[#2e3a33] md:text-5xl">What one session gets you</h2>
          <div className="mt-10 grid overflow-hidden rounded-[1.75rem] border-2 border-[#b4dcb7] bg-white md:grid-cols-3">
            <Step label="You focus" note="Pick a task, start the timer. Your avatar sits down at the desk with you.">
              <span className="font-display text-6xl font-bold tabular-nums text-[#2e3a33]">25:00</span>
            </Step>
            <Step label="You earn" note="A full session pays 25 points. Breaks and finished tasks add a little more.">
              <span className="flex items-center gap-3 font-display text-6xl font-bold text-[#e08a00]">
                <PointCoin size={52} /> +25
              </span>
            </Step>
            <Step label="You build" note="An arched window costs 14. Put it in any wall you like, move it later for free.">
              <span className="flex items-center gap-3">
                <ItemThumb itemId="window-arch" size={76} />
                <span className="text-left">
                  <span className="block font-display text-xl font-bold text-[#2e3a33]">Arched Window</span>
                  <span className="flex items-center gap-1 font-extrabold text-[#e08a00]"><PointCoin size={16} /> 14</span>
                </span>
              </span>
            </Step>
          </div>
          <p className="mt-5 text-center font-semibold text-[#3f6b47]">Or spend those 25 on twelve tiles of oak floor. Most people start with the floor.</p>
        </div>
      </section>

      <section className="bg-white">
        <Row
          title="Build it however you want"
          color={C.green}
          art={<BuildingPreview />}
          body="There are no templates. You lay the floor tile by tile, draw walls along the grid, cut in doors and windows, add a staircase when you want a second floor, and put a roof on when it feels done. Undo is always one click away."
        >
          <p className="font-bold text-[#2e3a33]">Everyone starts on the same 6×6 plot. More land costs points too.</p>
        </Row>

        <Row
          id="features"
          reverse
          title="A timer that doesn’t lose track"
          color={C.purple}
          art={<TimerDemo />}
          body="Pomodoro, custom lengths or a plain stopwatch. It keeps counting in a background tab and survives a refresh, so a flaky laptop never costs you a session. Try the sped-up demo."
        />

        <Row
          title="Someone to study next to"
          color={C.coral}
          art={<CompanionGrid />}
          body="Pick a companion during setup. They read while you work, nap during breaks and get excited when you finish. If you disappear for a week they’re just glad you’re back."
        />

        <Row
          id="town"
          reverse
          title="Or study with your friends"
          color={C.blue}
          art={
            <Frame>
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
            </Frame>
          }
          body="Send a link, start one timer for everyone, and work in the same room: a café, a library, a train carriage. You see each other’s avatars and whether they’re on a break. No video, no voice."
        >
          <div className="flex flex-wrap justify-center gap-2 md:justify-start" role="group" aria-label="Preview a room">
            {STUDY_ENVIRONMENTS.filter((e) => e.id !== 'home').slice(0, 6).map((e) => (
              <button key={e.id} onClick={() => setEnv(e.id)} aria-pressed={env === e.id} className={cn(pill, env === e.id ? 'border-[#1595d3] bg-[#e8f6fd] text-[#0f6f9e]' : 'border-[#e4ebe2] bg-white text-[#5d6b62] hover:border-[#c9d4cb]')}>
                {e.name}
              </button>
            ))}
          </div>
        </Row>
      </section>

      {/* Things we decided not to do */}
      <section className="border-y-2 border-[#eef1ec] bg-[#fbfaf6] px-4 py-20">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
          <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.015em] text-[#2e3a33] md:text-5xl">
            Things we decided <span style={{ color: C.coral }}>not</span> to do
          </h2>
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {NOPE.map(([t, d]) => (
              <div key={t}>
                <dt className="font-display text-xl font-bold text-[#2e3a33]">{t}</dt>
                <dd className="mt-1 font-semibold text-[#5d6b62]">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 bg-white px-4 py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-display text-4xl font-bold tracking-[-0.015em] text-[#2e3a33] md:text-5xl">Questions</h2>
          <div className="mt-8 divide-y-2 divide-[#eef1ec] border-y-2 border-[#eef1ec]">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl font-bold text-[#2e3a33]">
                  {q}
                  <span className="text-2xl leading-none text-[#9aa59d] transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-2xl font-semibold leading-relaxed text-[#5d6b62]">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-white pt-10">
        <svg viewBox="0 0 1440 100" preserveAspectRatio="none" className="block h-12 w-full md:h-20" aria-hidden>
          <path d="M0 100 C 400 0, 1040 0, 1440 100 Z" fill="#58cc02" />
        </svg>
        <div className="bg-[#58cc02] px-4 pb-20 pt-2 text-center">
          <svg viewBox="-30 -66 60 72" width={84} className="mx-auto" aria-hidden>
            <Avatar cfg={DEFAULT_AVATAR} pose="wave" />
          </svg>
          <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-white md:text-6xl">Your plot is empty. For now.</h2>
          <p className="mx-auto mt-4 max-w-md text-lg font-bold text-[#e9ffd9]">Thirty-six tiles of grass and 60 points to start with. No sign-up needed.</p>
          <Link to={start} className={cn(glowBtn, 'mt-8 bg-white text-[#46a302] shadow-[0_5px_0_0_#3d8f02]')}>
            {onboarded ? 'Back to my house' : 'Start building'}
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
