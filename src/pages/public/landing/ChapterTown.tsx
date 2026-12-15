/**
 * Chapter six: "You're not building alone." (belonging)
 * + the day-to-night transformation (tranquility).
 *
 * Transition in: the camera pulls back from the café sprite until the whole
 * miniature town is in view.
 *
 * The town lives: friends walk the paths with companions trailing behind
 * them, the fountain plays, chimneys smoke, and four little stories play in
 * turn: a house visit, a gift flying between homes, a shared garden, a study
 * group on the library steps.
 *
 * Then the light changes, and it is a relight, not a dark overlay:
 *   sky     the WebGL sky shader sinks the sun, turns gold, then indigo, and
 *           brings up the moon and twinkling stars (sky.phase 0 → 1)
 *   ambient the world layer is graded (warm → cool, exposure down) while
 *   shadow  building shadows stretch long and fade with the sun
 *   light   a separate emissive layer, *not* graded, switches on windows one
 *           by one, then streetlamps and their light pools, then fireflies
 *   life    walkers head home, companions curl up to sleep.
 */
import { useRef, useState, type RefObject } from 'react';
import type { SpriteName } from '@/assets/sprites';
import { EASE, gsap, scrubCopy, scrubTitle, seg } from './motion';
import { sky } from './SkyGL';
import { Chapter, Stage, useChapterTimeline, useLanding } from './stage';
import { Birds, Bush, Cloud, Defs, Flower, FRIENDS, HillBand, Kid, Lamp, PAL, Pet, Spr, Sparkle, Tree, Tuft } from './art';
import { Eyebrow } from './Eyebrow';

interface B { name: SpriteName; x: number; y: number; w: number; lights: Array<[number, number]>; smoke?: [number, number] }
// lights are offsets from the sprite's bottom-centre
const BUILDINGS: B[] = [
  { name: 'town/university', x: 1250, y: 452, w: 330, lights: [[-90, -110], [-40, -96], [40, -120], [90, -100]] },
  { name: 'town/library', x: 330, y: 516, w: 280, lights: [[-70, -90], [-20, -80], [50, -100]] },
  { name: 'town/greenhouse', x: 1640, y: 560, w: 220, lights: [[-20, -70], [30, -60]] },
  { name: 'home/cottage-rose', x: 120, y: 640, w: 160, lights: [[-30, -50], [20, -40]], smoke: [-8, -142] },
  { name: 'town/cafe', x: 760, y: 590, w: 240, lights: [[-60, -70], [-10, -60], [50, -80]] },
  { name: 'home/twostory-sky', x: 1080, y: 660, w: 170, lights: [[-30, -90], [-30, -50], [30, -70]] },
  { name: 'home/cabin-sage', x: 560, y: 750, w: 160, lights: [[-30, -46], [25, -40]], smoke: [4, -128] },
  { name: 'home/victorian-lilac', x: 1430, y: 770, w: 180, lights: [[-40, -90], [-40, -50], [30, -70]] },
  { name: 'home/garden-butter', x: -120, y: 790, w: 170, lights: [[-30, -50], [20, -46]] },
];
const LAMPS: Array<[number, number]> = [[250, 760], [690, 690], [930, 760], [1280, 820], [1600, 830], [-40, 700]];
const FIREFLIES = Array.from({ length: 26 }, (_, i) => [((i * 137) % 1900) - 150, 620 + ((i * 53) % 260)] as [number, number]);
const WALK_PATHS = [
  'M-300 850 C 100 800, 300 880, 620 820 C 900 770, 1200 860, 1900 800',
  'M1900 720 C 1500 700, 1300 640, 1000 700 C 760 740, 500 660, 200 700 C 0 720, -200 690, -300 700',
  'M-300 760 C 0 740, 200 790, 450 770 C 700 750, 900 820, 1250 790 C 1500 770, 1700 800, 1900 780',
];
const CAFE = { x: 760, y: 520 };

export function ChapterTown() {
  const { reduced } = useLanding();
  const ref = useRef<HTMLElement>(null);
  const [night, setNight] = useState(false);

  useChapterTimeline(
    ref,
    (tl, q) => {
      // crossfade in over the café, then the camera pulls back
      tl.fromTo(q('[data-cam]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.03 }, 0);
      tl.fromTo(q('[data-zoom]'), { scale: 3.4, svgOrigin: `${CAFE.x} ${CAFE.y}` }, { scale: 1, svgOrigin: `${CAFE.x} ${CAFE.y}`, ease: 'power3.inOut', duration: 0.16 }, 0);
      scrubTitle(tl, q('[data-h]')[0], 0.1, 0.1);
      scrubCopy(tl, q('[data-copy]'), 0.16);
      // four little stories, one after another
      ['visit', 'gift', 'garden', 'group'].forEach((k, i) => {
        const at = 0.18 + i * 0.07;
        tl.from(q(`[data-story="${k}"]`), { scale: 0, autoAlpha: 0, transformOrigin: '50% 100%', ease: EASE.pop, duration: 0.04 }, at);
        tl.from(q(`[data-tag="${k}"]`), { y: 14, autoAlpha: 0, ease: EASE.out, duration: 0.03 }, at + 0.02);
      });
      tl.fromTo(q('[data-gift]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0.25);
      tl.to(q('[data-gift]'), { motionPath: { path: 'M560 640 C 640 470, 960 470, 1060 560' }, rotate: 360, ease: 'power1.inOut', duration: 0.07 }, 0.26);
      tl.to(q('[data-story], [data-tag]'), { autoAlpha: 0, duration: 0.04 }, 0.5);
      tl.to(q('[data-copy], [data-h]'), { autoAlpha: 0, y: -30, duration: 0.04 }, 0.5);

      // ── golden hour → night ──
      tl.to(q('[data-world]'), { '--b': 0.97, '--s': 1.18, '--w': 0.3, ease: 'none', duration: 0.12 }, 0.52);
      tl.to(q('[data-world]'), { '--b': 0.5, '--s': 0.78, '--w': 0, ease: 'none', duration: 0.16 }, 0.64);
      tl.fromTo(q('[data-tint]'), { opacity: 0 }, { opacity: 0.42, duration: 0.16 }, 0.64);
      tl.to(q('[data-shadow]'), { scaleX: 2.4, skewX: -40, opacity: 0.32, transformOrigin: '0% 50%', duration: 0.12 }, 0.52);
      tl.to(q('[data-shadow]'), { opacity: 0, duration: 0.08 }, 0.66);
      tl.to(q('[data-dayonly]'), { autoAlpha: 0, duration: 0.06 }, 0.62);
      tl.fromTo(q('[data-win]'), { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.03, stagger: { each: 0.004, from: 'random' } }, 0.66);
      tl.fromTo(q('.lw-lampglow'), { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.01 }, 0.72);
      tl.fromTo(q('[data-firefly]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, stagger: 0.003 }, 0.8);
      tl.from(q('[data-night]'), { autoAlpha: 0, y: 30, ease: EASE.out, duration: 0.06 }, 0.82);
      tl.from(q('[data-moonrim]'), { opacity: 0, duration: 0.1 }, 0.78);
    },
    {
      onUpdate: (p) => {
        // only the active chapter owns the sky (scrub catch-up must not fight the finale)
        if (p < 1) sky.phase = seg(p, 0.52, 0.82);
        setNight(p > 0.76);
      },
    },
  );

  // ambient walkers: each friend loops a path, their companion trails a beat behind
  useChapterTimelineWalkers(ref, reduced);

  return (
    <Chapter ref={ref} id="town" label="Chapter six: a living town" length={5} z={7} overlap>
      <div data-cam className="absolute inset-0">
        {/* ───── world layer: graded by the relight ───── */}
        <div data-world className="absolute inset-0" style={{ ['--b' as string]: 1, ['--s' as string]: 1, ['--w' as string]: 0, filter: 'brightness(var(--b)) saturate(var(--s)) sepia(var(--w))' }}>
          <Stage label="A miniature StudyLand town with a university, a library, a café, homes, gardens, a river and a bridge.">
            <Defs />
            <g data-zoom>
              <g data-dayonly>
                <Cloud x={200} y={120} s={0.8} dur={40} />
                <Cloud x={1250} y={90} s={1} dur={48} delay={12} />
                <Birds y={180} dur={30} s={0.8} />
              </g>
              <HillBand base={430} waves={[[26, 230, 0.4], [10, 90, 2]]} fill={PAL.farHill} shade={PAL.farHillShade} />
              {[40, 140, 640, 900, 1500, 1580].map((x, i) => <Tree key={x} x={x} y={445 + (i % 2) * 6} s={0.42} kind={i % 2 ? 'tall' : 'round'} delay={i} fx={false} />)}
              <HillBand base={520} waves={[[14, 320, 1.6], [6, 120, 0.3]]} fill={PAL.midHill} shade={PAL.midHillShade} lip={PAL.grassLight} />
              {/* river + bridge */}
              <path d="M1700 520 C 1400 560, 1200 520, 960 600 C 760 670, 900 760, 700 830 C 520 890, 380 860, 200 960" fill="none" stroke={PAL.waterDeep} strokeWidth={84} strokeLinecap="round" opacity={0.4} />
              <path d="M1700 520 C 1400 560, 1200 520, 960 600 C 760 670, 900 760, 700 830 C 520 890, 380 860, 200 960" fill="none" stroke="url(#lw-river)" strokeWidth={70} strokeLinecap="round" />
              <path d="M1700 520 C 1400 560, 1200 520, 960 600 C 760 670, 900 760, 700 830 C 520 890, 380 860, 200 960" fill="none" stroke="#fff" strokeWidth={4} className="lw-flow" opacity={0.7} />
              <path d="M846 700 Q 880 650 930 700" fill="none" stroke={PAL.wood} strokeWidth={26} strokeLinecap="round" />
              <path d="M846 700 Q 880 650 930 700" fill="none" stroke={PAL.woodLight} strokeWidth={14} strokeLinecap="round" />
              {/* paths */}
              {WALK_PATHS.map((d, i) => (
                <path key={i} d={d} fill="none" stroke={PAL.path} strokeWidth={22} strokeLinecap="round" opacity={0.95} />
              ))}
              {/* long sunset shadows behind each building */}
              {BUILDINGS.map((b) => (
                <ellipse key={`s${b.name}`} data-shadow cx={b.x} cy={b.y - 6} rx={b.w * 0.42} ry={b.w * 0.08} fill="#1d3a20" opacity={0} className="lw-noink" />
              ))}
              {/* buildings & trees, back to front */}
              {BUILDINGS.slice()
                .sort((a, b) => a.y - b.y)
                .map((b) => (
                  <g key={b.name}>
                    {/* a lawn pad so every building visibly stands on ground (the university used to
                        overhang the river bank on narrower screens) */}
                    {/* soft, un-inked (the ink pass only skips shapes *inside* .lw-noink; an outlined pad read as a floating disc) */}
                    <g className="lw-noink">
                      <ellipse cx={b.x} cy={b.y - 4} rx={b.w * 0.46} ry={b.w * 0.08} fill={PAL.midHillShade} opacity={0.45} />
                    </g>
                    <Spr name={b.name} x={b.x} y={b.y} w={b.w} />
                    {b.smoke && (
                      <g transform={`translate(${b.x + b.smoke[0]} ${b.y + b.smoke[1]})`}>
                        {[0, 1.5, 3].map((d) => <circle key={d} r={8} fill="#fff" className="lw-smoke" style={{ animationDelay: `${-d}s` }} />)}
                      </g>
                    )}
                  </g>
                ))}
              <Tree x={470} y={600} s={0.7} kind="fruit" />
              <Tree x={1000} y={560} s={0.6} kind="blossom" delay={1} />
              <Tree x={1560} y={640} s={0.8} kind="round" delay={2} />
              <Tree x={260} y={850} s={0.9} kind="tall" delay={3} />
              <Tree x={1250} y={890} s={1} kind="round" delay={4} />
              {/* park + fountain */}
              <g transform="translate(1210 640)">
                <ellipse cx={0} cy={0} rx={80} ry={24} fill="#cfc6b8" />
                <ellipse cx={0} cy={-4} rx={66} ry={18} fill={PAL.water} />
                <rect x={-8} y={-50} width={16} height={46} rx={6} fill="#e8e0d2" />
                {[-10, 0, 10].map((dx, i) => (
                  <path key={i} d={`M${dx} -52 q${dx * 2} -30 ${dx * 4} 30`} stroke="#bfeaff" strokeWidth={5} fill="none" strokeLinecap="round" className="lw-fountain" style={{ animationDelay: `${-i * 0.4}s` }} />
                ))}
              </g>
              {[120, 400, 700, 1000, 1350, 1700].map((x, i) => <Bush key={x} x={x} y={870 + (i % 2) * 14} s={1} flowers={i % 2 ? PAL.pink : PAL.gold} />)}
              {Array.from({ length: 18 }).map((_, i) => (
                <Flower key={i} x={-100 + i * 110} y={900 + (i % 3) * 8} s={1.2} kind={(['daisy', 'tulip', 'puff'] as const)[i % 3]} color={[PAL.pink, PAL.gold, '#fff', PAL.lavender, PAL.coral][i % 5]} />
              ))}
              {[60, 520, 980, 1440].map((x) => <Tuft key={x} x={x} y={905} s={1.4} />)}
              {LAMPS.map(([x, y], i) => <Lamp key={i} x={x} y={y} s={1.1} glowClass="lw-lampglow" />)}

              {/* walkers + companions (animated along WALK_PATHS) */}
              <g data-walkers>
                {[FRIENDS.mina, FRIENDS.kai, FRIENDS.sana].map((cfg, i) => (
                  <g key={i}>
                    <g data-walk={i}><g className="lw-walk"><Kid x={0} y={0} s={1.5} cfg={cfg} pose="walk" look={false} /></g></g>
                    <g data-follow={i}><Pet x={0} y={0} s={1.3} kind={(['panda', 'llama', 'bunny'] as const)[i]} mood="walk" /></g>
                  </g>
                ))}
              </g>

              {/* stories */}
              <g data-story="visit">
                <Kid x={520} y={770} s={1.6} cfg={FRIENDS.theo} pose="wave" facing="right" />
                <g transform="translate(548 680)"><Sparkle x={0} y={0} s={1.2} color={PAL.gold} className="lw-twinkle" /></g>
              </g>
              <g data-story="gift">
                <Kid x={1100} y={680} s={1.5} cfg={FRIENDS.sana} pose="cheer" facing="left" />
              </g>
              <g data-gift transform="translate(560 640)">
                <rect x={-14} y={-14} width={28} height={24} rx={4} fill={PAL.coral} />
                <rect x={-3} y={-14} width={6} height={24} fill={PAL.gold} />
                <path d="M0 -14 c-10 -12 -16 -2 0 0 c16 -2 10 -12 0 0z" fill={PAL.gold} />
              </g>
              {/* inside the stage's safe area (the sides are cropped below 1600px wide) */}
              <g data-story="garden">
                <Kid x={225} y={720} s={1.5} cfg={FRIENDS.you} pose="garden" facing="right" />
                <Kid x={335} y={730} s={1.5} cfg={FRIENDS.mina} pose="garden" facing="left" />
                {[255, 285, 315].map((x, i) => <Flower key={x} x={x} y={735} s={0.9} kind="tulip" color={[PAL.pink, PAL.gold, PAL.coral][i]} />)}
              </g>
              <g data-story="group">
                <Kid x={250} y={540} s={1.3} cfg={FRIENDS.kai} pose="read" facing="right" />
                <Kid x={300} y={545} s={1.3} cfg={FRIENDS.theo} pose="study" facing="left" />
                <Kid x={350} y={540} s={1.3} cfg={FRIENDS.sana} pose="read" facing="left" />
              </g>
              {[
                ['visit', 520, 650, 'House visit'],
                ['gift', 1100, 580, 'A gift for Sana'],
                ['garden', 280, 610, 'Shared garden'],
                ['group', 300, 430, 'Study group'],
              ].map(([k, x, y, t]) => (
                <g key={k as string} data-tag={k} transform={`translate(${x} ${y})`}>
                  <rect x={-((t as string).length * 5 + 14)} y={-16} width={(t as string).length * 10 + 28} height={30} rx={15} fill="#fff8ec" stroke="#1d2a24" strokeWidth={2.5} />
                  <text y={5} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={800} fontSize={15} fill="#1d2a24">
                    {t}
                  </text>
                </g>
              ))}

              {/* sleepy companions for the night */}
              <g transform="translate(660 880)">
                <Pet x={0} y={0} s={2} kind="panda" mood={night ? 'sleep' : 'happy'} />
                <Pet x={70} y={6} s={2} kind="llama" mood={night ? 'sleep' : 'idle'} flip />
              </g>
            </g>
            <rect data-tint x={-600} y={-700} width={2800} height={2000} fill="#283a7a" opacity={0} className="lw-noink" style={{ mixBlendMode: 'multiply' }} />
          </Stage>
        </div>

        {/* ───── emissive layer: never graded, it *is* the light ───── */}
        <Stage className="pointer-events-none">
          <Defs />
          <g data-zoom>
            {BUILDINGS.flatMap((b) =>
              b.lights.map(([dx, dy], i) => (
                <circle key={`${b.name}${i}`} data-win cx={b.x + (dx * b.w) / 300} cy={b.y + (dy * b.w) / 300} r={b.w / 11} fill="url(#lw-window)" className="lw-noink" opacity={0} />
              )),
            )}
            {LAMPS.map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y}) scale(1.1)`} className="lw-noink">
                <g className="lw-lampglow" opacity={0}>
                  <circle cx={0} cy={-76} r={40} fill="url(#lw-lampglow)" />
                  <ellipse cx={0} cy={0} rx={60} ry={14} fill="#ffe9a8" opacity={0.4} />
                </g>
              </g>
            ))}
            {FIREFLIES.map(([x, y], i) => (
              <g key={i} data-firefly opacity={0} transform={`translate(${x} ${y})`} className="lw-noink">
                <circle r={4} fill="#fff6a0" className="lw-firefly" style={{ animationDelay: `${-(i % 7) * 0.8}s`, animationDuration: `${5 + (i % 4)}s` }} />
              </g>
            ))}
            <path data-moonrim d="M-600 430 C 0 400, 900 420, 2200 430" stroke="#b9c8ff" strokeWidth={3} fill="none" opacity={0} className="lw-noink" />
          </g>
        </Stage>

        {/* centred over the open sky: on the right it sat on top of the university */}
        <div className="pointer-events-none absolute inset-x-0 top-[9svh] z-10 mx-auto max-w-[34rem] px-6 text-center [&_.lw-eyebrow]:justify-center">
          <Eyebrow n={6} />
          <h2 data-h className="lw-title lw-h2">
            You&apos;re not building <span className="lw-title-gold">alone.</span>
          </h2>
          <p data-copy className="lw-lede mx-auto mt-4">
            Visit friends&apos; homes, share a study room, take your breaks together.
          </p>
        </div>
        <div data-night className="pointer-events-none absolute inset-x-0 top-[14svh] z-10 px-6 text-center">
          <h2 className="lw-title lw-h2 mx-auto max-w-3xl">
            Grow at your own pace.
          </h2>
          <p className="lw-lede lw-lede-night mx-auto mt-4">Your little world will be here when you return.</p>
        </div>
      </div>
    </Chapter>
  );
}

/** Looping walkers: independent of scroll, they just live in the town. */
function useChapterTimelineWalkers(ref: RefObject<HTMLElement | null>, reduced: boolean) {
  useChapterTimeline(ref, (_tl, q) => {
    if (reduced) return;
    q('[data-walk]').forEach((el, i) => {
      const path = WALK_PATHS[i % WALK_PATHS.length];
      const dur = 34 + i * 7;
      gsap.to(el, { motionPath: { path }, duration: dur, repeat: -1, ease: 'none', delay: -i * 9 });
      const pet = q(`[data-follow="${i}"]`)[0];
      if (pet) gsap.to(pet, { motionPath: { path }, duration: dur, repeat: -1, ease: 'none', delay: -i * 9 - 1.1 });
    });
    // walkers head home at night
    _tl.to(q('[data-walkers]'), { autoAlpha: 0, duration: 0.06 }, 0.7);
  });
}
