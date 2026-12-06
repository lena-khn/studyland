import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { HouseScene } from '@/engine/HouseScene';
import { demoStages } from '@/features/house/demo';
import { Avatar, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind, type Mood, type Pose } from '@/assets/characters';
import { PointCoin } from '@/components/brand';
import { cloudEnabled } from '@/services/supabase';
import { useGame } from '@/stores/game';

/** Positioned, gently floating piece of the hero illustration (percent of the art box). */
function Piece({ x, y, w, rot = 0, delay = 0, children, className }: { x: number; y: number; w: number; rot?: number; delay?: number; children: ReactNode; className?: string }) {
  const style: CSSProperties = { left: `${x}%`, top: `${y}%`, width: `${w}%`, transform: `rotate(${rot}deg)` };
  return (
    <div className={`absolute ${className ?? ''}`} style={style} aria-hidden>
      <div className="anim-float" style={{ animationDelay: `${-delay}s`, animationDuration: `${6 + (delay % 3)}s` }}>
        {children}
      </div>
    </div>
  );
}

function Kid({ cfg, pose }: { cfg: Partial<AvatarConfig>; pose: Pose }) {
  return (
    <svg viewBox="-30 -66 60 72" className="block h-auto w-full drop-shadow-[0_8px_10px_rgba(57,71,62,0.18)]">
      <Avatar cfg={{ ...DEFAULT_AVATAR, ...cfg }} pose={pose} />
    </svg>
  );
}

function Pet({ kind, mood }: { kind: CompanionKind; mood: Mood }) {
  return (
    <svg viewBox="-22 -36 44 40" className="block h-auto w-full drop-shadow-[0_8px_10px_rgba(57,71,62,0.18)]">
      <Companion kind={kind} mood={mood} />
    </svg>
  );
}



function MiniHouse() {
  const house = useMemo(() => demoStages().at(-1)!, []);
  return (
    <div className="overflow-hidden rounded-[1.75rem] border-2 border-[#e4ebe2] bg-[#dff2fb] shadow-[0_20px_30px_-22px_rgba(40,70,60,0.6)]">
      <HouseScene house={house} view="exterior" fit="land" interactive={false} scenery={false} className="aspect-[4/3] h-auto w-full" ariaLabel="A finished StudyLand house" />
    </div>
  );
}

function HeroArt() {
  return (
    <div className="relative mx-auto aspect-[1000/380] w-full max-w-5xl select-none" aria-hidden>
      {/* left: a few friends mid-session */}
      <Piece x={6} y={30} w={10} rot={-4} delay={2.1}><Kid cfg={{ accessory: 'headphones' }} pose="wave" /></Piece>
      <Piece x={18} y={6} w={9.5} rot={-8} delay={0.4}><Kid cfg={{ hair: 'curly', hairColor: '#c98b5a', skin: '#c98e66', outfit: 'overalls', outfitColor: '#ffd8c2' }} pose="cheer" /></Piece>
      <Piece x={24} y={44} w={15} rot={2} delay={0.8}><Pet kind="cat" mood="happy" /></Piece>
      <Piece x={36} y={10} w={9} rot={6} delay={2.8}><Kid cfg={{ hair: 'buns', hairColor: '#9d86d6', outfit: 'dress', outfitColor: '#d8c9f1', accessory: 'glasses' }} pose="read" /></Piece>

      {/* right: what all that focus turned into */}
      <Piece x={55} y={4} w={27} rot={-3} delay={0.6}><MiniHouse /></Piece>
      <Piece x={83} y={46} w={10} rot={4} delay={1.1}><Pet kind="bunny" mood="happy" /></Piece>
      <Piece x={84} y={8} w={8} rot={-6} delay={3.1}>
        <div className="relative aspect-[3/2] w-full">
          <PointCoin size={48} className="absolute bottom-0 left-0 h-auto w-[44%]" />
          <PointCoin size={48} className="absolute bottom-0 right-0 h-auto w-[44%]" />
          <PointCoin size={48} className="absolute left-[28%] top-0 h-auto w-[46%]" />
        </div>
      </Piece>
    </div>
  );
}

export function LandingHero() {
  const onboarded = useGame((s) => s.profile.onboarded);
  const start = onboarded ? '/app' : '/onboarding';
  return (
    <section className="relative overflow-clip bg-gradient-to-b from-white via-[#fbfdf8] to-[#f4fbef] pt-14 md:pt-24">
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
        <h1 className="font-display text-[2.7rem] font-bold leading-[1.04] tracking-[-0.02em] text-[#2e3a33] sm:text-6xl md:text-[4.6rem]">
          Study for 25 minutes.
          <br />
          Get a <span className="text-[#3aaa2c]">new window</span>.
        </h1>
        <p className="mx-auto mt-6 max-w-[34rem] text-lg font-semibold leading-relaxed text-[#5d6b62]">
          StudyLand is a focus timer and planner. Finished sessions earn Study Points, and points buy the floors, walls and furniture for a house you build one tile at a time.
        </p>
        <div className="mt-8 flex flex-col items-center gap-4">
          <Link
            to={start}
            className="inline-flex h-14 min-w-[15rem] items-center justify-center rounded-2xl bg-[#58cc02] px-10 font-display text-xl font-bold uppercase tracking-wide text-white shadow-[0_5px_0_0_#46a302] transition-[transform,box-shadow,filter] duration-100 hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2e3a33]/25 active:translate-y-[5px] active:shadow-none"
          >
            {onboarded ? 'Open my house' : 'Get started'}
          </Link>
          {cloudEnabled && !onboarded ? (
            <Link to="/login" className="text-sm font-bold text-muted underline underline-offset-4 hover:text-ink">
              Already have an account?
            </Link>
          ) : (
            <a href="#how" className="text-sm font-bold text-muted underline underline-offset-4 hover:text-ink">
              See how it works
            </a>
          )}
        </div>
      </div>

      <div className="relative z-10 mt-10 px-3 md:mt-14">
        <HeroArt />
      </div>

      {/* rolling green hill */}
      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[18vw] max-h-48 w-full" aria-hidden>
        <path d="M0 140 C 360 20, 1080 20, 1440 140 Z" fill="#e3f6e1" />
        <path d="M120 140 C 460 50, 980 50, 1320 140 Z" fill="#c9ebcb" />
      </svg>
    </section>
  );
}
