/**
 * Chapter two: "Make every study session count." (peace)
 *
 * Transition in: a soft light-bloom (a feathered radial mask) grows out of the
 * last frame of chapter one, like stepping into warm sunlight.
 *
 * The scene is a sunlit study nook. Your scroll is the focus session: the ring
 * on the wall counts a demo 25:00 down to 00:00 as you move. The kid writes,
 * pages turn, the panda reads on its cushion. When the session completes,
 * Study Points burst from the timer, ride a motion path across the room and
 * drop into the materials crate, where they turn into bricks and seedlings.
 * It is a demonstration only: no real timer or balance is touched.
 */
import { useRef } from 'react';
import { PandaReading } from '@/world/mascots';
import { EASE, gsap, scrubCopy, scrubTitle } from './motion';
import { Chapter, Stage, useChapterTimeline, useStageBox } from './stage';
import { Coin, Defs, FRIENDS, Kid, PAL, Sparkle, Tree } from './art';
import { Eyebrow } from './Eyebrow';

/** the Focus page's progress vine, shortened for the wall */
const VINE = 'M-100 0 C-70 -10 -40 10 0 0 S70 -10 100 0';
const VINE_LEN = 210;
// desktop: low on the right wall, clear of the headline; phones: above the desk, in view
const TIMER_WIDE = { x: 1345, y: 480 };
// lower than before: the Focus-style digits overlapped the headline copy on mid-width screens
const TIMER_NARROW = { x: 965, y: 458 };
const CRATE = { x: 1440, y: 846 };
const coinPaths = (T: { x: number; y: number }) => [
  `M${T.x} ${T.y} C ${T.x - 180} ${T.y + 60}, 1240 640, ${CRATE.x - 30} ${CRATE.y - 70}`,
  `M${T.x} ${T.y} C ${T.x + 170} ${T.y - 60}, 1560 600, ${CRATE.x + 20} ${CRATE.y - 74}`,
  `M${T.x} ${T.y} C ${T.x - 130} ${T.y - 100}, 1330 620, ${CRATE.x - 6} ${CRATE.y - 80}`,
  `M${T.x} ${T.y} C ${T.x + 90} ${T.y - 160}, 1640 520, ${CRATE.x + 40} ${CRATE.y - 66}`,
  `M${T.x} ${T.y} C ${T.x - 50} ${T.y + 160}, 1300 700, ${CRATE.x - 44} ${CRATE.y - 64}`,
];

export function ChapterStudy() {
  const ref = useRef<HTMLElement>(null);
  const clock = useRef<SVGTextElement>(null);
  const clockDrop = useRef<SVGTSpanElement>(null);
  const done = useRef<SVGGElement>(null);
  const TIMER = useStageBox().w < 1000 ? TIMER_NARROW : TIMER_WIDE;
  const COIN_PATHS = coinPaths(TIMER);

  useChapterTimeline(
    ref,
    (tl, q) => {
      // light bloom: a feathered circle of sunlight opens over chapter one
      tl.fromTo(q('[data-bloomwrap]'), { '--r': '0%' }, { '--r': '160%', ease: 'power2.in', duration: 0.14 }, 0);
      scrubTitle(tl, q('[data-h]')[0], 0.1, 0.12);
      scrubCopy(tl, q('[data-copy]'), 0.18);
      // the session: the ring empties as you scroll
      tl.fromTo(q('[data-ring]'), { strokeDashoffset: VINE_LEN }, { strokeDashoffset: 0, duration: 0.5 }, 0.16);
      tl.to(q('[data-sun]'), { x: 260, skewX: -12, duration: 0.6 }, 0.1);
      // completion: the ring flashes, coins burst out with anticipation
      tl.fromTo(q('[data-timer]'), { scale: 1 }, { keyframes: [{ scale: 0.9, duration: 0.02 }, { scale: 1.12, duration: 0.02 }, { scale: 1, duration: 0.03 }], transformOrigin: '50% 50%' }, 0.66);
      tl.from(done.current, { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.05 }, 0.68);
      q('[data-coin]').forEach((c, i) => {
        tl.fromTo(c, { scale: 0 }, { scale: 1, ease: EASE.pop, duration: 0.03 }, 0.7 + i * 0.012);
        tl.to(c, { motionPath: { path: COIN_PATHS[i], autoRotate: false }, rotate: 360, ease: 'power1.inOut', duration: 0.14 }, 0.73 + i * 0.02);
        tl.to(c, { scale: 0, duration: 0.02 }, 0.87 + i * 0.02);
      });
      // ... and become building materials
      tl.from(q('[data-brick]'), { y: -40, scale: 0, transformOrigin: '50% 100%', ease: EASE.land, duration: 0.04, stagger: 0.02 }, 0.87);
      tl.from(q('[data-seed]'), { scaleY: 0, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.06, stagger: 0.02 }, 0.92);
      tl.from(q('[data-tag]'), { y: 20, autoAlpha: 0, duration: 0.05 }, 0.92);
    },
    {
      onUpdate: (p) => {
        const left = Math.round(25 * 60 * (1 - Math.min(1, Math.max(0, (p - 0.16) / 0.5))));
        const t = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
        if (clock.current && clock.current.textContent !== t) clock.current.textContent = t;
        if (clockDrop.current && clockDrop.current.textContent !== t) clockDrop.current.textContent = t;
      },
    },
  );

  return (
    <Chapter ref={ref} id="study" label="Chapter two: study and grow" length={3} z={3} overlap>
      <div data-bloomwrap className="absolute inset-0" style={{ WebkitMaskImage: 'radial-gradient(circle at 50% 55%, #000 calc(var(--r) - 18%), transparent var(--r))', maskImage: 'radial-gradient(circle at 50% 55%, #000 calc(var(--r) - 18%), transparent var(--r))', ['--r' as string]: '160%' }}>
        <Stage label="A sunny study nook: a kid writing at a desk, a panda reading on a cushion, and a focus timer on the wall.">
          <Defs />
          <defs>
            <clipPath id="ls-window">
              <path d="M170 640 V330 a210 210 0 0 1 420 0 V640 Z" />
            </clipPath>
            <linearGradient id="ls-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe9c7" />
              <stop offset="1" stopColor="#fff4de" />
            </linearGradient>
            <linearGradient id="ls-sunbeam" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff3c0" stopOpacity={0.75} />
              <stop offset="1" stopColor="#fff3c0" stopOpacity={0} />
            </linearGradient>
          </defs>
          {/* wall, wainscot, floor */}
          <rect x={-500} y={-600} width={2600} height={1330} fill="url(#ls-wall)" />
          <path d="M-500 -600 h2600 v40 h-2600z" fill="#f6d7a6" />
          <rect x={-500} y={600} width={2600} height={130} fill="#bfe3c4" />
          <rect x={-500} y={596} width={2600} height={10} fill="#a9d6b0" />
          <rect x={-500} y={730} width={2600} height={400} fill={PAL.woodLight} />
          {Array.from({ length: 14 }).map((_, i) => (
            <path key={i} d={`M${-500 + i * 200} 730 L${-700 + i * 230} 1100`} stroke={PAL.wood} strokeWidth={3} opacity={0.45} />
          ))}
          <rect x={-500} y={726} width={2600} height={12} fill={PAL.wood} />

          {/* the window: a tiny landscape with drifting clouds */}
          <g clipPath="url(#ls-window)">
            <rect x={150} y={100} width={460} height={560} fill="#7fd0f6" />
            <circle cx={500} cy={220} r={36} fill="#ffe680" />
            <g className="lw-drift" style={{ ['--d' as string]: '120px', animationDuration: '22s' }}>
              <path d="M260 250 a22 22 0 0 1 30 -26 a30 30 0 0 1 56 6 a20 20 0 0 1 4 34 h-84z" fill="#fff" />
            </g>
            <path d="M150 520 C 260 470, 380 500, 610 460 V660 H150Z" fill={PAL.midHill} />
            <path d="M150 580 C 300 540, 460 570, 610 540 V660 H150Z" fill={PAL.nearHill} />
            <Tree x={250} y={560} s={0.6} kind="round" fx={false} />
            <Tree x={520} y={556} s={0.5} kind="blossom" delay={2} fx={false} />
          </g>
          <path d="M170 640 V330 a210 210 0 0 1 420 0 V640" fill="none" stroke="#fffaf0" strokeWidth={22} />
          <path d="M380 120 V640 M170 420 H590" stroke="#fffaf0" strokeWidth={12} />
          <rect x={150} y={632} width={460} height={22} rx={8} fill="#f3d3a3" />
          {/* sun patch moves across the floor as the session passes */}
          <path data-sun d="M180 760 L560 760 L640 900 L120 900 Z" fill="url(#ls-sunbeam)" className="lw-shine" />

          {/* plant on the sill */}
          <g transform="translate(540 632)">
            <path d="M-22 0 L-18 -30 H18 L22 0Z" fill={PAL.coral} />
            <g className="lw-sway" style={{ animationDuration: '4s' }}>
              <path d="M0 -30 C -6 -60, -30 -70, -36 -60 C -30 -48, -12 -44, 0 -30 Z M0 -30 C 6 -70, 26 -80, 34 -70 C 30 -54, 14 -44, 0 -30 Z M0 -30 C -2 -70, 8 -96, 4 -98 C -6 -86, -8 -60, 0 -30Z" fill="#5cbf4a" />
            </g>
          </g>

          {/* bookshelf */}
          <g transform="translate(-160 230)">
            <rect x={0} y={0} width={240} height={360} rx={10} fill={PAL.wood} />
            {[0, 1, 2].map((r) => (
              <g key={r} transform={`translate(14 ${16 + r * 116})`}>
                <rect width={212} height={100} rx={4} fill={PAL.woodDeep} opacity={0.5} />
                {Array.from({ length: 7 }).map((_, i) => (
                  <rect key={i} x={8 + i * 28} y={100 - (70 + ((i * 13 + r * 7) % 26))} width={22} height={70 + ((i * 13 + r * 7) % 26)} rx={3} fill={[PAL.coral, PAL.gold, '#7cc46b', PAL.lavender, '#7fc8f0', PAL.pink, '#fff3d6'][(i + r) % 7]} />
                ))}
              </g>
            ))}
          </g>

          {/* panda reading on its cushion */}
          <g transform="translate(420 868) scale(1.05)">
            <PandaReading />
          </g>

          {/* desk */}
          <g>
            <rect x={760} y={612} width={470} height={26} rx={10} fill={PAL.wood} />
            <rect x={760} y={612} width={470} height={8} rx={4} fill={PAL.woodLight} />
            <rect x={790} y={636} width={18} height={220} rx={6} fill={PAL.woodDeep} />
            <rect x={1182} y={636} width={18} height={220} rx={6} fill={PAL.woodDeep} />
            <rect x={1060} y={636} width={140} height={86} rx={8} fill={PAL.wood} />
            <circle cx={1130} cy={680} r={6} fill={PAL.gold} />
          </g>
          {/* chair */}
          <g>
            <rect x={882} y={706} width={110} height={18} rx={9} fill="#7fc8f0" />
            <rect x={890} y={722} width={10} height={130} rx={4} fill="#5aa7d4" />
            <rect x={972} y={722} width={10} height={130} rx={4} fill="#5aa7d4" />
          </g>
          <Kid x={936} y={720} s={3.2} cfg={FRIENDS.you} pose="study" facing="right" />

          {/* desk props */}
          <g transform="translate(1110 612)">
            {/* lamp */}
            <path d="M40 0 h40 l-6 -8 h-28z" fill="#6c8f7c" />
            <path d="M60 -8 L70 -110 L28 -150" stroke="#6c8f7c" strokeWidth={7} fill="none" strokeLinecap="round" />
            <path d="M8 -168 l46 10 -12 32 -50 -8z" fill={PAL.gold} />
            <path d="M-4 -134 L-80 0 H60 Z" fill="#fff1a8" opacity={0.25} />
          </g>
          <g transform="translate(800 612)">
            {/* book stack (left of the kid) with a steaming mug resting on top, clear of the kid's head */}
            <rect x={0} y={-16} width={70} height={16} rx={3} fill={PAL.coral} />
            <rect x={6} y={-30} width={62} height={14} rx={3} fill="#7cc46b" />
            <rect x={2} y={-44} width={66} height={14} rx={3} fill={PAL.lavender} />
            <g transform="translate(34 -44)">
              <path d="M-16 0 V-34 H16 V0 Z" fill="#fff" />
              <path d="M16 -26 a10 10 0 0 1 0 18" stroke="#fff" strokeWidth={6} fill="none" />
              <rect x={-16} y={-34} width={32} height={6} fill="#ffd6e2" />
              {[0, 1.1, 2.2].map((d, i) => (
                <path key={i} d={`M${-6 + i * 6} -40 c-6 -8 6 -14 0 -22`} stroke="#fff" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.8} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
              ))}
            </g>
          </g>
          {/* notebook with a pencil that keeps writing, on the desk past the kid's head */}
          <g transform="translate(1082 600)">
            <path d="M-34 4 L30 4 L36 -6 L-28 -6 Z" fill="#fffaf0" />
            {[0, 1, 2].map((i) => <path key={i} d={`M${-22 + i * 2} ${-1 - i * 1.5} h40`} stroke="#9ec7e3" strokeWidth={1.5} />)}
            <g className="lw-write">
              <path d="M6 -6 l26 -30 6 5 -26 30z" fill={PAL.gold} />
              <path d="M6 -6 l-2 6 6 -1z" fill={PAL.ink} />
            </g>
          </g>

          {/* the focus timer on the wall */}
          <g data-timer transform={`translate(${TIMER.x} ${TIMER.y})`}>
            {/* the same clock as the Focus page: cream digits, ink contour, hard ink drop, a vine that grows */}
            <text x={5} y={26} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={650} fontSize={86} letterSpacing={-2} fill="#1d2a24" style={{ fontVariantNumeric: 'tabular-nums' }} aria-hidden>
              <tspan ref={clockDrop}>25:00</tspan>
            </text>
            <text ref={clock} y={20} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={650} fontSize={86} letterSpacing={-2} fill="#fff8ec" stroke="#1d2a24" strokeWidth={4} paintOrder="stroke fill" style={{ fontVariantNumeric: 'tabular-nums' }}>
              25:00
            </text>
            {/* vine: a dashed guide, the green stem growing along it, a leaf at the tip */}
            <path d={VINE} transform="translate(0 50)" fill="none" stroke="#1d2a24" strokeOpacity={0.35} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
            <path data-ring d={VINE} transform="translate(0 50)" fill="none" stroke="#3f9e3a" strokeWidth={6} strokeLinecap="round" strokeDasharray={VINE_LEN} />
            {[0, 1, 2, 3].map((i) => (
              <circle key={i} cx={118 + i * 16} cy={50} r={5} fill="#fff8ec" stroke="#1d2a24" strokeWidth={2} />
            ))}
            <text y={-62} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={700} fontSize={16} fill="#1d2a24" stroke="#fff8ec" strokeWidth={5} paintOrder="stroke fill">
              demo session
            </text>
            <g ref={done} transform="translate(0 -158)">
              <rect x={-120} y={-30} width={240} height={52} rx={26} fill={PAL.gold} />
              <text y={6} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={600} fontSize={26} fill="#5a3a06">
                +25 Study Points
              </text>
              <Sparkle x={-140} y={-24} s={1.2} color={PAL.gold} className="lw-twinkle" />
              <Sparkle x={140} y={-10} s={0.9} color={PAL.gold} className="lw-twinkle" style={{ animationDelay: '-1s' }} />
            </g>
          </g>

          {/* materials crate: coins arrive, bricks and seedlings appear */}
          <g transform={`translate(${CRATE.x} ${CRATE.y})`}>
            <ellipse cx={0} cy={10} rx={110} ry={14} fill="#000" opacity={0.1} />
            {[[-70, -70], [-26, -70], [18, -70], [62, -70], [-48, -98], [-4, -98], [40, -98], [-26, -126], [18, -126]].map(([x, y], i) => (
              <g key={i} data-brick transform={`translate(${x} ${y})`}>
                <rect width={42} height={26} rx={5} fill={i % 3 ? '#e98a5a' : '#f2a273'} />
                <rect width={42} height={6} rx={3} fill="#fff" opacity={0.25} />
              </g>
            ))}
            <path d="M-96 -46 H96 L84 8 H-84 Z" fill={PAL.wood} />
            <path d="M-96 -46 H96 V-34 H-96Z" fill={PAL.woodLight} />
            <path d="M-60 -30 V0 M0 -30 V0 M60 -30 V0" stroke={PAL.woodDeep} strokeWidth={4} opacity={0.4} />
            {[-120, 116].map((x, i) => (
              <g key={x} data-seed transform={`translate(${x} 4)`}>
                <path d="M0 0 C 0 -20, -2 -30, 0 -40" stroke="#3f9e3a" strokeWidth={4} fill="none" />
                <path d="M0 -26 c-12 -2 -18 -10 -18 -16 c10 0 16 6 18 16z M0 -34 c10 -6 18 -4 22 2 c-6 6 -16 6 -22 -2z" fill="#6cc94f" />
                <circle cy={-44} r={7} fill={i ? PAL.pink : PAL.gold} />
              </g>
            ))}
            <g data-tag transform="translate(0 -170)">
              <rect x={-110} y={-24} width={220} height={40} rx={20} fill="#fffaf0" />
              <text y={3} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={800} fontSize={17} fill="#1f3a2a">
                points → bricks & seeds
              </text>
            </g>
          </g>

          {COIN_PATHS.map((_, i) => (
            <g key={i} data-coin transform={`translate(${TIMER.x} ${TIMER.y})`}>
              <Coin s={1.6} />
            </g>
          ))}
        </Stage>

        <div className="pointer-events-none absolute inset-x-0 top-[12svh] z-10 px-6 text-center md:left-[36vw] md:right-[26vw] md:top-[10svh] md:px-0 md:text-left">
          <Eyebrow n={2} />
          <h2 data-h className="lw-title-ink lw-h2">
            Make every study session <span className="text-[#2f8f2a]">count.</span>
          </h2>
          <p data-copy className="lw-lede mx-auto mt-4 md:mx-0">
            Scroll to focus. When the timer finishes, your time turns into Study Points.
          </p>
        </div>
      </div>
    </Chapter>
  );
}

// keep gsap referenced for the motion path plugin registration side effect
void gsap;
