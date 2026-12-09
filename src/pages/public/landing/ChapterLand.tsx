/**
 * Chapter one: "Every great world starts somewhere." (possibility)
 *
 * We land out of the clouds above a bare patch of soil with the llama waiting
 * beside it. Scrolling *is* the growing: grass pushes up from the centre
 * outwards, flowers pop, a path draws itself to the plot, trees spring up with
 * squash & stretch, the llama walks on, and a flag drops in and plants itself.
 * Every step reverses on scroll-up.
 */
import { useRef, useState } from 'react';
import { EASE, scrubCopy, scrubTitle, seg } from './motion';
import { sky } from './SkyGL';
import { Chapter, Stage, useChapterTimeline, useLanding } from './stage';
import { Birds, Butterfly, Cloud, Defs, Flag, Flower, HillBand, LlamaG, PAL, Sparkle, Tree, Tuft } from './art';
import { Eyebrow } from './Eyebrow';

const PATH = 'M770 990 C 690 930, 930 900, 850 850 C 790 812, 880 790, 830 760';
// deterministic scatter on the plot ellipse (cx 800, cy 762, rx 330, ry 84)
const scatter = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2.399 + seed) % (Math.PI * 2);
    const r = Math.sqrt(((i * 0.618 + seed * 0.1) % 1) * 0.82 + 0.08);
    return { x: 800 + Math.cos(a) * r * 310, y: 764 + Math.sin(a) * r * 72, i };
  });
const GRASS = scatter(46, 0.3);
const BLOOMS = scatter(22, 1.7).filter((p) => Math.abs(p.x - 830) > 40);
const FLOWER_C = [PAL.pink, PAL.gold, '#fff', PAL.lavender, PAL.coral];

export function ChapterLand() {
  const ref = useRef<HTMLElement>(null);
  const [arrived, setArrived] = useState(false);
  const { reduced } = useLanding();

  useChapterTimeline(
    ref,
    (tl, q) => {
      // camera: we drop out of the clouds and the ground rises to meet us,
      // with a little overshoot as we "land" (the veil hides the scene swap)
      tl.fromTo(q('[data-cam]'), { y: 420, scale: 1.22, svgOrigin: '800 600' }, { y: 0, scale: 1, svgOrigin: '800 600', ease: 'power3.out', duration: 0.2 }, 0);
      tl.fromTo(q('[data-far]'), { y: 160 }, { y: 0, ease: 'power3.out', duration: 0.2 }, 0);
      // this chapter overlaps the hero and its sky is see-through: once the
      // veil has closed, the hero stops painting underneath (reverses on scroll-up)
      const hero = document.querySelector('#top > div');
      // (reduced motion renders every timeline at its last frame: keep the hero)
      if (hero && !reduced) tl.fromTo(hero, { opacity: 1 }, { opacity: 0, duration: 0.001, immediateRender: false }, 0.001);
      scrubTitle(tl, q('[data-h]')[0], 0.1, 0.14);
      // the soil wakes up: colour shifts from earth to turf
      tl.to(q('[data-soil-top]'), { fill: PAL.nearHill, duration: 0.2 }, 0.16);
      tl.to(q('[data-soil-lip]'), { fill: PAL.grassLight, duration: 0.2 }, 0.16);
      // grass from the centre outwards
      tl.from(q('[data-grass]'), { scaleY: 0, transformOrigin: '50% 100%', ease: EASE.land, duration: 0.08, stagger: { each: 0.004, from: 'center' } }, 0.16);
      tl.from(q('[data-bloom]'), { scale: 0, rotate: -120, transformOrigin: '50% 100%', ease: EASE.pop, duration: 0.07, stagger: { each: 0.008, from: 'random' } }, 0.3);
      // the path draws itself toward the plot, stepping stones follow
      tl.fromTo(q('[data-path]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.18, ease: 'power1.inOut' }, 0.44);
      tl.from(q('[data-stone]'), { scale: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.05, stagger: 0.03 }, 0.47);
      // trees: anticipation (squash down) then spring up
      // hidden until each tree's turn: squashed to scaleY .05 they read as stray streaks over the plot
      tl.from(q('[data-tree]'), { scaleY: 0.05, scaleX: 1.6, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.14, stagger: 0.05 }, 0.56);
      tl.from(q('[data-tree]'), { autoAlpha: 0, duration: 0.02, stagger: 0.05 }, 0.56);
      // the llama walks onto its land
      tl.fromTo(q('[data-walker]'), { x: -420 }, { x: 0, ease: 'power1.inOut', duration: 0.18 }, 0.66);
      // flag: falls, lands, squashes, springs back
      tl.from(q('[data-flag]'), { y: -520, autoAlpha: 0, ease: 'power3.in', duration: 0.07 }, 0.83);
      tl.fromTo(q('[data-flag]'), { scaleY: 0.7, scaleX: 1.25 }, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.08 }, 0.9);
      tl.from(q('[data-burst]'), { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.05, stagger: 0.01 }, 0.9);
      scrubCopy(tl, q('[data-copy]'), 0.88);
    },
    {
      onUpdate: (p) => {
        // fly down out of the clouds, then clear sky
        if (p > 0) sky.veil = 1 - seg(p, 0, 0.13);
        setArrived(p > 0.84);
      },
    },
  );

  return (
    <Chapter ref={ref} id="land" label="Chapter one: your little world" length={3.2} z={2} overlap>
      <Stage>
        <Defs />
        <Cloud x={260} y={170} s={0.9} dur={40} />
        <Cloud x={1300} y={230} s={0.7} dur={34} delay={9} />
        <Birds y={200} dur={34} delay={6} s={0.8} />
        <g data-far>
        <HillBand base={600} waves={[[24, 260, 1.1], [10, 100, 0.4]]} fill={PAL.farHill} shade={PAL.farHillShade} />
        </g>
        <g data-cam>
        <HillBand base={690} waves={[[18, 320, 2.6], [8, 130, 1.2]]} fill={PAL.midHill} shade={PAL.midHillShade} lip={PAL.grassLight} />
        {[120, 260, 1380, 1500].map((x, i) => (
          <Tree key={x} x={x} y={700 + (i % 2) * 8} s={0.45} kind={i % 2 ? 'tall' : 'round'} delay={i * 1.3} fx={false} />
        ))}

        {/* the plot: an island of soil that becomes turf */}
        <g>
          <ellipse cx={800} cy={800} rx={350} ry={110} fill="#a66b3f" />
          <ellipse cx={800} cy={788} rx={346} ry={98} fill="#c0834f" />
          <ellipse data-soil-top cx={800} cy={766} rx={334} ry={86} fill="#d79c62" />
          <ellipse data-soil-lip cx={760} cy={752} rx={240} ry={44} fill="#e4b27a" opacity={0.6} />
          {[[640, 770], [910, 790], [760, 800], [1010, 760], [560, 745]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={14} ry={5} fill="#b67a48" opacity={0.6} />
          ))}
        </g>
        <path data-path d={PATH} pathLength={1} strokeDasharray="1 1" fill="none" stroke={PAL.pathEdge} strokeWidth={46} strokeLinecap="round" />
        <path d={PATH} pathLength={1} data-path strokeDasharray="1 1" fill="none" stroke={PAL.path} strokeWidth={36} strokeLinecap="round" />
        {[[792, 948], [880, 896], [842, 842], [820, 800]].map(([x, y], i) => (
          <ellipse key={i} data-stone cx={x} cy={y} rx={13} ry={6} fill="#fff4d6" />
        ))}
        {GRASS.map((g) => (
          <g key={g.i} data-grass>
            <Tuft x={g.x} y={g.y} s={1.1 + (g.i % 3) * 0.25} c={g.i % 2 ? PAL.deep : '#4aa83b'} />
          </g>
        ))}
        {BLOOMS.map((b) => (
          <g key={b.i} data-bloom>
            <Flower x={b.x} y={b.y} s={1 + (b.i % 3) * 0.2} kind={(['daisy', 'puff', 'tulip', 'bell'] as const)[b.i % 4]} color={FLOWER_C[b.i % 5]} />
          </g>
        ))}
        <g data-tree><Tree x={590} y={742} s={0.95} kind="fruit" delay={1} /></g>
        <g data-tree><Tree x={1040} y={748} s={1.1} kind="round" delay={2} /></g>
        <g data-tree><Tree x={700} y={716} s={0.7} kind="blossom" delay={3} /></g>

        <g data-walker>
          <LlamaG x={700} y={790} s={0.42} mood={arrived ? 'happy' : 'walk'} />
        </g>
        <g data-flag><Flag x={900} y={770} s={1.3} /></g>
        {[[-40, -150], [40, -170], [70, -110], [-70, -100]].map(([dx, dy], i) => (
          <g key={i} data-burst><Sparkle x={900 + dx} y={770 + dy} s={1.3} color={i % 2 ? PAL.gold : '#fff'} /></g>
        ))}
        <Butterfly x={520} y={640} color={PAL.gold} />
        <Butterfly x={1110} y={610} color={PAL.pink} path="b" delay={4} />
        </g>
      </Stage>

      <div className="pointer-events-none absolute inset-x-0 top-[14svh] z-10 px-6 md:left-[7vw] md:right-auto md:top-[18svh] md:max-w-[34rem] md:px-0">
        <Eyebrow n={1} />
        <h2 data-h className="lw-title lw-h2">
          Every great world starts somewhere.
        </h2>
        <p data-copy className="lw-lede mt-5">
          Thirty-six tiles of grass, a companion, and a flag with your name on it.
        </p>
      </div>
    </Chapter>
  );
}
