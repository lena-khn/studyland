/**
 * Finale: "A little focus. A whole new world." (inspiration)
 *
 * Full circle. The night lifts into a golden sunrise (sky.phase 1 → 0.3) and
 * we are back at the patch of land from chapter one: same island, same flag,
 * now a finished home with a garden, the panda and the llama, and the town on
 * the hill behind. The CTA is a gate into the world, like a game's start
 * screen, not a banner. Buttons go to the real app routes, untouched.
 */
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { EASE, scrubTitle, seg } from './motion';
import { sky } from './SkyGL';
import { Chapter, Stage, useChapterTimeline } from './stage';
import { Birds, Bush, Butterfly, Cloud, Defs, Fence, Flag, Flower, FRIENDS, HillBand, Kid, LlamaG, PAL, PandaG, Spr, Sparkle, Tree, Tuft } from './art';

export function Finale({ start }: { start: string }) {
  const ref = useRef<HTMLElement>(null);

  useChapterTimeline(
    ref,
    (tl, q) => {
      tl.from(q('[data-rise]'), { yPercent: 18, ease: 'power2.out', duration: 0.4 }, 0);
      tl.from(q('[data-town]'), { yPercent: 10, autoAlpha: 0.3, ease: 'power2.out', duration: 0.4 }, 0);
      tl.from(q('[data-gate]'), { scaleY: 0, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.18 }, 0.25);
      tl.from(q('[data-guide]'), { scaleY: 0, scaleX: 1.3, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.14, stagger: 0.05 }, 0.34);
      scrubTitle(tl, q('[data-h]')[0], 0.3, 0.14);
      tl.from(q('[data-fcopy]'), { y: 24, autoAlpha: 0, ease: EASE.out, duration: 0.08 }, 0.44);
      tl.from(q('[data-fcta]'), { y: 30, scale: 0.7, autoAlpha: 0, ease: EASE.land, duration: 0.1, stagger: 0.04 }, 0.5);
      tl.from(q('[data-glint]'), { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.06, stagger: 0.02 }, 0.55);
    },
    {
      onUpdate: (p) => {
        // sunrise: night → golden dawn → fresh morning
        if (p > 0) sky.phase = 1 - seg(p, 0, 0.55) * 0.82;
      },
    },
  );

  return (
    <Chapter ref={ref} id="finale" label="Enter StudyLand" length={2.2} z={8}>
      <Stage label="The patch of land from the start, now a finished home with a garden, a panda and a llama, below the town at sunrise.">
        <Defs />
        <Cloud x={240} y={200} s={0.8} dur={40} tone="#fff4ea" />
        <Cloud x={1350} y={150} s={1} dur={46} delay={9} tone="#fff4ea" />
        <Birds y={230} dur={28} s={0.8} />
        <g data-town>
          <HillBand base={560} waves={[[30, 260, 0.6], [10, 100, 1.9]]} fill={PAL.farHill} shade={PAL.farHillShade} />
          <Spr name="town/university" x={260} y={570} w={220} />
          <Spr name="town/library" x={1300} y={572} w={200} />
          <Spr name="home/victorian-lilac" x={1480} y={590} w={130} />
          <Spr name="town/cafe" x={440} y={590} w={160} />
          <Spr name="landmark/windmill" x={1120} y={580} w={110} />
          {[100, 620, 980, 1560].map((x, i) => <Tree key={x} x={x} y={588} s={0.45} kind={i % 2 ? 'blossom' : 'round'} delay={i} fx={false} />)}
        </g>
        <g data-rise>
          <HillBand base={680} waves={[[18, 300, 2.2], [8, 120, 0.8]]} fill={PAL.midHill} shade={PAL.midHillShade} lip={PAL.grassLight} />
          {/* the island from chapter one, now flourishing */}
          <ellipse cx={800} cy={800} rx={360} ry={112} fill="#a66b3f" />
          <ellipse cx={800} cy={788} rx={356} ry={100} fill="#c0834f" />
          <ellipse cx={800} cy={766} rx={344} ry={88} fill={PAL.nearHill} />
          <ellipse cx={760} cy={752} rx={240} ry={44} fill={PAL.grassLight} opacity={0.6} />
          <path d="M770 990 C 690 930, 930 900, 850 850 C 790 812, 880 790, 830 760" fill="none" stroke={PAL.path} strokeWidth={36} strokeLinecap="round" />
          <Tree x={560} y={746} s={1} kind="fruit" />
          <Tree x={1080} y={752} s={1.15} kind="round" delay={2} />
          <Spr name="home/cottage-rose" x={800} y={770} w={260} />
          <Fence x={560} y={800} n={3} />
          <Fence x={950} y={804} n={3} />
          <Flag x={1000} y={760} s={1.2} />
          {Array.from({ length: 14 }).map((_, i) => (
            <Flower key={i} x={520 + i * 40} y={820 + (i % 2) * 10} s={1.1} kind={(['daisy', 'tulip', 'puff', 'bell'] as const)[i % 4]} color={[PAL.pink, PAL.gold, '#fff', PAL.lavender, PAL.coral][i % 5]} />
          ))}
          <Bush x={480} y={790} s={1.1} flowers={PAL.pink} />
          <Bush x={1140} y={796} s={1.2} flowers={PAL.gold} />
          {[400, 700, 1000, 1240].map((x) => <Tuft key={x} x={x} y={830} s={1.4} />)}
          <g data-guide><PandaG x={330} y={880} s={0.62} mood="wave" /></g>
          <g data-guide><LlamaG x={1290} y={884} s={0.5} mood="cheer" flip /></g>
          <g data-guide><Kid x={700} y={850} s={2.4} cfg={FRIENDS.you} pose="wave" facing="right" /></g>
          <g data-guide><Kid x={900} y={858} s={2.2} cfg={FRIENDS.mina} pose="cheer" facing="left" /></g>
          <Butterfly x={620} y={680} color={PAL.gold} />
          <Butterfly x={1020} y={660} color={PAL.pink} path="b" delay={3} />
        </g>
        {/* the gate into StudyLand */}
        <g data-gate transform="translate(800 960)">
          <rect x={-640} y={-520} width={50} height={520} rx={14} fill={PAL.wood} />
          <rect x={590} y={-520} width={50} height={520} rx={14} fill={PAL.wood} />
          <path d="M-680 -500 Q 0 -660 680 -500 L680 -458 Q 0 -616 -680 -458Z" fill={PAL.woodLight} />
          <g className="lw-sway" style={{ animationDuration: '7s' }}>
            {[-540, -380, -220, -60, 100, 260, 420, 560].map((x, i) => (
              <circle key={x} cx={x} cy={-470 - (1 - (x / 680) ** 2) * 64} r={11} fill={[PAL.pink, PAL.gold, '#fff', PAL.coral][i % 4]} />
            ))}
          </g>
        </g>
        {[[520, 330], [1080, 300], [380, 470], [1230, 460]].map(([x, y], i) => (
          <g key={i} data-glint><Sparkle x={x} y={y} s={1.5} color={i % 2 ? PAL.gold : '#fff'} className="lw-twinkle" style={{ animationDelay: `${-i * 0.6}s` }} /></g>
        ))}
      </Stage>

      <div className="absolute inset-x-0 top-[12svh] z-10 px-6 text-center">
        <h2 data-h className="lw-title mx-auto max-w-4xl font-display text-[clamp(2.6rem,6vw,5.6rem)] font-semibold leading-[0.98] tracking-[-0.025em]">
          A little focus. <span className="lw-title-gold">A whole new world.</span>
        </h2>
        <p data-fcopy className="lw-paper mx-auto mt-5 inline-block max-w-xl rounded-2xl px-5 py-2 text-lg font-bold text-[#1d2a24]">
          Build your dream home, discover your rhythm and enjoy studying together.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link data-fcta to={start} className="lw-btn lw-btn-primary lw-btn-glow h-16 px-10 text-[1.35rem]">
            Enter StudyLand
          </Link>
          <Link data-fcta to="/login" className="lw-btn lw-btn-ghost">
            Log In
          </Link>
        </div>
      </div>
    </Chapter>
  );
}
