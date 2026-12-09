/**
 * Chapter three: "Your effort becomes something beautiful." (accomplishment)
 *
 * Transition in: the camera pans right from the study nook to the building
 * site (the whole stage slides over the previous one).
 *
 * A miniature construction film, scrubbed by scroll and fully reversible:
 *   1 foundation drops and squashes · 2 floor planks click in one by one
 *   3 walls rise · 4 windows & door slide in with overshoot · 5 roof tiles
 *   land row by row, chimney pops · 6 furniture bounces in · 7 plants grow
 *   8 flowers bloom · 9 garden pieces are placed · 10 lights on, smoke,
 *   friends arrive: the house comes alive.
 * A builder (the app's own avatar in its "build" pose) hammers through it.
 */
import { useRef, useState } from 'react';
import { EASE, scrubTitle } from './motion';
import { Chapter, Stage, useChapterTimeline } from './stage';
import { Bush, Cloud, Defs, Fence, Flower, FRIENDS, HillBand, Kid, Lamp, LlamaG, PAL, PandaG, Sparkle, Tree, Tuft } from './art';
import { Eyebrow } from './Eyebrow';

const STEPS = ['Foundation', 'Floor', 'Walls', 'Windows & door', 'Roof', 'Furniture', 'Plants', 'Flowers', 'Garden', 'Home!'];
// where each step starts on the normalised timeline
const AT = [0.1, 0.18, 0.26, 0.35, 0.43, 0.54, 0.64, 0.71, 0.78, 0.87];

const L = 560; // house left
const Rr = 1040; // house right
const G = 780; // ground line
const TOP = 470; // wall top

export function ChapterBuild() {
  const ref = useRef<HTMLElement>(null);
  const rail = useRef<HTMLOListElement>(null);
  const [alive, setAlive] = useState(false);

  useChapterTimeline(
    ref,
    (tl, q) => {
      // camera pan from the study nook
      tl.fromTo(q('[data-pan]'), { xPercent: 100 }, { xPercent: 0, ease: 'power2.inOut', duration: 0.09 }, 0);
      scrubTitle(tl, q('[data-h]')[0], 0.06, 0.1);
      
      // 1 foundation: fall, squash, settle
      tl.from(q('[data-found]'), { y: -500, autoAlpha: 0, ease: 'power3.in', duration: 0.04 }, AT[0]);
      tl.fromTo(q('[data-found]'), { scaleY: 0.55, scaleX: 1.08 }, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.05 }, AT[0] + 0.04);
      tl.from(q('[data-dust]'), { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', duration: 0.03, stagger: 0.005 }, AT[0] + 0.04);
      tl.to(q('[data-dust]'), { autoAlpha: 0, x: (i) => (i % 2 ? 40 : -40), duration: 0.03 }, AT[0] + 0.07);
      // 2 floor planks click in left to right
      tl.from(q('[data-plank]'), { y: -60, autoAlpha: 0, rotate: -12, transformOrigin: '50% 100%', ease: EASE.land, duration: 0.03, stagger: 0.006 }, AT[1]);
      // 3 walls rise out of the floor
      tl.from(q('[data-wall]'), { scaleY: 0, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.07, stagger: 0.015 }, AT[2]);
      tl.from(q('[data-beam]'), { scaleX: 0, transformOrigin: '0% 50%', ease: EASE.out, duration: 0.03, stagger: 0.01 }, AT[2] + 0.05);
      // 4 windows slide in from the sides, door rises
      // hidden until their step: on wide screens the stage shows past the 1600px art, so an
      // offset alone left the window hanging in the sky before the walls existed
      tl.from(q('[data-win="l"]'), { x: -900, rotate: -25, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.land, duration: 0.05 }, AT[3]);
      tl.from(q('[data-win="r"]'), { x: 900, rotate: 25, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.land, duration: 0.05 }, AT[3] + 0.015);
      tl.from(q('[data-door]'), { y: 300, autoAlpha: 0, ease: EASE.land, duration: 0.05 }, AT[3] + 0.03);
      // 5 roof tiles land row by row, chimney pops up
      tl.from(q('[data-roofrow]'), { y: -420, autoAlpha: 0, ease: 'bounce.out', duration: 0.045, stagger: 0.018 }, AT[4]);
      tl.from(q('[data-chimney]'), { scaleY: 0, transformOrigin: '50% 100%', ease: EASE.pop, duration: 0.03 }, AT[4] + 0.07);
      tl.from(q('[data-ridge]'), { scaleX: 0, transformOrigin: '50% 50%', ease: EASE.out, duration: 0.025 }, AT[4] + 0.075);
      // 6 furniture: anticipation (squash) then spring
      tl.from(q('[data-furn]'), { y: -140, scaleY: 0.6, scaleX: 1.2, autoAlpha: 0, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.05, stagger: 0.013 }, AT[5]);
      // 7 plants grow
      tl.from(q('[data-plant]'), { scaleY: 0, scaleX: 0.4, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.05, stagger: 0.01 }, AT[6]);
      // 8 flowers bloom
      tl.from(q('[data-flower]'), { scale: 0, rotate: -90, transformOrigin: '50% 100%', ease: EASE.pop, duration: 0.03, stagger: { each: 0.004, from: 'random' } }, AT[7]);
      // 9 garden pieces placed
      tl.from(q('[data-deco]'), { y: -200, autoAlpha: 0, ease: EASE.land, duration: 0.04, stagger: 0.012 }, AT[8]);
      // 10 alive: warm lights, smoke, friends, sparkles
      tl.from(q('[data-light]'), { autoAlpha: 0, duration: 0.04 }, AT[9]);
      tl.from(q('[data-friend]'), { scaleY: 0, scaleX: 1.3, transformOrigin: '50% 100%', ease: EASE.settle, duration: 0.05, stagger: 0.02 }, AT[9] + 0.02);
      tl.from(q('[data-spark]'), { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.03, stagger: 0.008 }, AT[9] + 0.03);
      tl.from(q('[data-home]'), { scale: 0.4, autoAlpha: 0, transformOrigin: '50% 50%', ease: EASE.pop, duration: 0.04 }, AT[9] + 0.05);
      tl.from(q('[data-builder]'), {}, 0); // keep builder in the scene graph
    },
    {
      onUpdate: (p) => {
        let i = -1;
        AT.forEach((a, k) => p >= a && (i = k));
        rail.current?.querySelectorAll('li').forEach((li, k) => {
          li.dataset.state = k < i ? 'done' : k === i ? 'now' : 'todo';
        });
        setAlive(p > AT[9]);
      },
    },
  );

  const roofRows = [0, 1, 2, 3];
  return (
    <Chapter ref={ref} id="build" label="Chapter three: build your dream home" length={4.2} z={4} overlap>
      <div data-pan className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(#2a8fed 0%, #7cc6f6 45%, #c3ebfd 75%)' }}>
        <Stage label="A cottage being built step by step: foundation, floor, walls, windows, roof, furniture, plants, flowers and a garden.">
          <Defs />
          <defs>
            <pattern id="lb-paper" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="#fde7d0" />
              <circle cx="20" cy="20" r="4" fill="#f9cfa8" />
              <circle cx="0" cy="0" r="3" fill="#cfe8c6" />
              <circle cx="40" cy="40" r="3" fill="#cfe8c6" />
            </pattern>
            <radialGradient id="lb-warm" cx="0.5" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#ffd77a" stopOpacity={0.55} />
              <stop offset="1" stopColor="#ffd77a" stopOpacity={0} />
            </radialGradient>
          </defs>
          <circle cx={1350} cy={160} r={52} fill="#ffe680" />
          <circle cx={1350} cy={160} r={90} fill="#fff3b0" opacity={0.35} />
          <Cloud x={300} y={150} s={0.9} dur={36} />
          <Cloud x={1150} y={110} s={0.6} dur={30} delay={6} />
          <HillBand base={640} waves={[[22, 260, 0.9], [9, 110, 2]]} fill={PAL.farHill} shade={PAL.farHillShade} />
          <HillBand base={760} waves={[[10, 300, 1.4], [5, 120, 0.3]]} fill={PAL.nearHill} shade={PAL.nearHillShade} lip={PAL.grassLight} />
          <Tree x={200} y={760} s={1} kind="round" />
          <Tree x={1420} y={768} s={1.15} kind="tall" delay={2} />
          {[120, 300, 1300, 1500].map((x) => <Tuft key={x} x={x} y={800} s={1.4} />)}

          {/* 1 foundation */}
          <g data-found>
            <rect x={L - 40} y={G - 30} width={Rr - L + 80} height={44} rx={10} fill="#b9b2a6" />
            <rect x={L - 40} y={G - 30} width={Rr - L + 80} height={12} rx={6} fill="#d8d2c6" />
            {Array.from({ length: 9 }).map((_, i) => (
              <rect key={i} x={L - 28 + i * 64} y={G - 12} width={50} height={18} rx={6} fill="#a59d90" opacity={0.6} />
            ))}
          </g>
          {[[L - 60, G], [Rr + 60, G], [L + 60, G + 10], [Rr - 40, G + 8]].map(([x, y], i) => (
            <circle key={i} data-dust cx={x} cy={y} r={22} fill="#f3eadb" />
          ))}

          {/* 2 floor planks */}
          {Array.from({ length: 10 }).map((_, i) => (
            <g key={i} data-plank>
              <rect x={L - 10 + i * 50} y={G - 46} width={48} height={18} rx={3} fill={i % 2 ? PAL.woodLight : '#e3a873'} />
            </g>
          ))}

          {/* 3 walls: dollhouse cut-away (back wall + two side walls) */}
          <g data-wall>
            <rect x={L} y={TOP} width={Rr - L} height={G - 46 - TOP} fill="url(#lb-paper)" />
            <rect x={L} y={G - 110} width={Rr - L} height={64} fill="#bfe3c4" />
            <rect x={L} y={G - 112} width={Rr - L} height={6} fill="#a9d6b0" />
          </g>
          <g data-wall>
            <rect x={L - 26} y={TOP - 4} width={30} height={G - 42 - TOP} rx={4} fill="#fff4e3" />
            <rect x={L - 26} y={TOP - 4} width={10} height={G - 42 - TOP} fill="#f0dcc0" />
          </g>
          <g data-wall>
            <rect x={Rr - 4} y={TOP - 4} width={30} height={G - 42 - TOP} rx={4} fill="#fff4e3" />
            <rect x={Rr + 16} y={TOP - 4} width={10} height={G - 42 - TOP} fill="#f0dcc0" />
          </g>
          <rect data-beam x={L - 26} y={TOP - 14} width={Rr - L + 52} height={16} rx={5} fill={PAL.wood} />

          {/* 4 windows + door */}
          <g data-win="l" transform={`translate(${L + 110} ${TOP + 70})`}>
            <path d="M-56 90 V0 a56 56 0 0 1 112 0 V90Z" fill="#9fdcf7" />
            <path d="M-40 70 L30 -20" stroke="#fff" strokeWidth={10} opacity={0.5} strokeLinecap="round" />
            <path d="M-56 90 V0 a56 56 0 0 1 112 0 V90Z M0 -56 V90 M-56 30 H56" stroke="#fffaf0" strokeWidth={9} fill="none" />
            <rect x={-66} y={88} width={132} height={12} rx={5} fill={PAL.wood} />
          </g>
          <g data-win="r" transform={`translate(${Rr - 110} ${TOP + 70})`}>
            <path d="M-56 90 V0 a56 56 0 0 1 112 0 V90Z" fill="#9fdcf7" />
            <path d="M-40 70 L30 -20" stroke="#fff" strokeWidth={10} opacity={0.5} strokeLinecap="round" />
            <path d="M-56 90 V0 a56 56 0 0 1 112 0 V90Z M0 -56 V90 M-56 30 H56" stroke="#fffaf0" strokeWidth={9} fill="none" />
            <rect x={-66} y={88} width={132} height={12} rx={5} fill={PAL.wood} />
          </g>
          <g data-door transform={`translate(${(L + Rr) / 2} ${G - 46})`}>
            <path d="M-46 0 V-140 a46 46 0 0 1 92 0 V0Z" fill={PAL.coral} />
            <path d="M-34 -8 V-132 a34 34 0 0 1 68 0 V-8Z" fill="#ff8a7d" />
            <circle cx={26} cy={-64} r={6} fill={PAL.gold} />
            <circle cx={0} cy={-140} r={14} fill="#fff3c4" />
          </g>

          {/* 5 roof */}
          <g>
            {roofRows.map((r) => {
              const y0 = TOP - 14 - r * 52;
              const inset = r * 66;
              return (
                <g key={r} data-roofrow>
                  <path d={`M${L - 80 + inset} ${y0} L${Rr + 80 - inset} ${y0} L${Rr + 80 - inset - 66} ${y0 - 54} L${L - 80 + inset + 66} ${y0 - 54} Z`} fill={r % 2 ? '#ff8aa8' : '#ff9cb6'} />
                  {Array.from({ length: Math.max(1, 9 - r * 2) }).map((_, k) => (
                    <path key={k} d={`M${L - 40 + inset + k * 66} ${y0} a33 20 0 0 0 66 0`} fill="#f27a99" opacity={0.55} />
                  ))}
                </g>
              );
            })}
          </g>
          <g data-chimney>
            <rect x={Rr - 130} y={TOP - 250} width={54} height={110} rx={6} fill="#d98966" />
            <rect x={Rr - 138} y={TOP - 262} width={70} height={18} rx={6} fill="#c27455" />
          </g>
          <rect data-ridge x={(L + Rr) / 2 - 70} y={TOP - 234} width={140} height={20} rx={10} fill="#e85d84" />

          {/* 6 furniture (inside the cut-away) */}
          <g data-furn transform={`translate(${L + 70} ${G - 46})`}>
            {/* bookshelf */}
            <rect x={-30} y={-150} width={74} height={150} rx={6} fill={PAL.wood} />
            {[0, 1, 2].map((r) => (
              <g key={r}>
                <rect x={-24} y={-140 + r * 48} width={62} height={40} rx={3} fill={PAL.woodDeep} opacity={0.4} />
                {[0, 1, 2, 3].map((b) => <rect key={b} x={-20 + b * 14} y={-134 + r * 48 + (b % 2) * 4} width={11} height={34 - (b % 2) * 4} rx={2} fill={[PAL.coral, PAL.gold, '#7cc46b', PAL.lavender][(b + r) % 4]} />)}
              </g>
            ))}
          </g>
          <g data-furn transform={`translate(${L + 230} ${G - 46})`}>
            {/* desk + lamp + laptop */}
            <rect x={-70} y={-66} width={140} height={12} rx={4} fill={PAL.woodLight} />
            <rect x={-62} y={-56} width={10} height={56} rx={3} fill={PAL.wood} />
            <rect x={52} y={-56} width={10} height={56} rx={3} fill={PAL.wood} />
            <path d="M-40 -66 h46 l6 -6 h-46z" fill="#8a9ba5" />
            <path d="M-36 -72 l6 -38 h44 l-6 38z" fill="#c9d6dd" />
            <path d="M40 -66 v-40 l-14 -16" stroke="#6c8f7c" strokeWidth={4} fill="none" />
            <path d="M14 -130 l26 6 -8 18 -26 -6z" fill={PAL.gold} />
          </g>
          <g data-furn transform={`translate(${Rr - 200} ${G - 46})`}>
            {/* sofa */}
            <rect x={-80} y={-60} width={160} height={44} rx={18} fill="#7fc8f0" />
            <rect x={-92} y={-50} width={28} height={50} rx={12} fill="#5aa7d4" />
            <rect x={64} y={-50} width={28} height={50} rx={12} fill="#5aa7d4" />
            <rect x={-70} y={-30} width={140} height={30} rx={10} fill="#9fd8f7" />
            <circle cx={-40} cy={-60} r={14} fill={PAL.gold} />
          </g>
          <g data-furn transform={`translate(${(L + Rr) / 2} ${G - 44})`}>
            <ellipse cx={0} cy={0} rx={150} ry={14} fill="#ffd3e0" />
            <ellipse cx={0} cy={0} rx={110} ry={9} fill="#ffe6ee" />
          </g>
          {/* hanging pendant lamp: swings from the pointer */}
          <g data-furn>
            <g data-fx="swing" data-r={240}>
              <path d={`M${(L + Rr) / 2} ${TOP} v60`} stroke="#6c7b74" strokeWidth={3} />
              <path d={`M${(L + Rr) / 2 - 30} ${TOP + 86} a30 30 0 0 1 60 0z`} fill={PAL.gold} />
              <circle cx={(L + Rr) / 2} cy={TOP + 90} r={8} fill="#fff6c8" />
            </g>
          </g>

          {/* 7 plants */}
          <g data-plant transform={`translate(${Rr - 60} ${G - 46})`}>
            <path d="M-16 0 L-12 -26 H12 L16 0Z" fill={PAL.coral} />
            <path d="M0 -26 C-4 -60 -26 -74 -30 -64 C-24 -50 -10 -46 0 -26Z M0 -26 C4 -70 22 -86 30 -76 C26 -58 12 -48 0 -26Z M0 -26 C0 -70 6 -96 2 -100 C-6 -86 -6 -60 0 -26Z" fill="#5cbf4a" />
          </g>
          <g data-plant transform={`translate(${L + 160} ${TOP + 158})`}>
            <path d="M-12 0 L-9 -16 H9 L12 0Z" fill="#7fc8f0" />
            <path d="M0 -16 c-8 -14 -20 -16 -22 -10 c4 8 14 10 22 10z M0 -16 c8 -16 20 -18 22 -12 c-4 8 -14 12 -22 12z" fill="#6cc94f" />
          </g>
          <g data-plant><Bush x={L - 130} y={G + 6} s={1.1} /></g>
          <g data-plant><Bush x={Rr + 140} y={G + 6} s={1.25} /></g>
          <g data-plant><Tree x={Rr + 260} y={G} s={0.8} kind="fruit" delay={1} /></g>

          {/* 8 flowers */}
          {Array.from({ length: 16 }).map((_, i) => {
            const x = i < 8 ? L - 220 + i * 26 : Rr + 30 + (i - 8) * 28;
            return (
              <g key={i} data-flower>
                <Flower x={x} y={G + 28 + (i % 2) * 8} s={1.1} kind={(['tulip', 'daisy', 'puff'] as const)[i % 3]} color={[PAL.pink, PAL.gold, PAL.lavender, '#fff', PAL.coral][i % 5]} />
              </g>
            );
          })}

          {/* 9 garden */}
          <g data-deco><Fence x={L - 300} y={G + 40} n={5} /></g>
          <g data-deco><Fence x={Rr + 120} y={G + 40} n={5} /></g>
          <g data-deco><Lamp x={L - 40} y={G + 44} s={1.3} /></g>
          <g data-deco transform={`translate(${Rr + 60} ${G + 40})`}>
            <rect x={-4} y={-58} width={8} height={58} fill={PAL.woodDeep} />
            <rect x={-22} y={-80} width={44} height={28} rx={12} fill="#7fc8f0" />
            <rect x={14} y={-90} width={4} height={18} fill={PAL.coral} />
          </g>
          {[[(L + Rr) / 2 - 20, G + 40], [(L + Rr) / 2 + 30, G + 74], [(L + Rr) / 2 - 10, G + 110]].map(([x, y], i) => (
            <ellipse key={i} data-deco cx={x} cy={y} rx={26} ry={9} fill="#fff4d6" />
          ))}

          {/* 10 alive */}
          <rect data-light x={L} y={TOP} width={Rr - L} height={G - 46 - TOP} fill="url(#lb-warm)" />
          <g data-light transform={`translate(${Rr - 103} ${TOP - 272})`}>
            {[0, 1.5, 3].map((d) => <circle key={d} r={12} fill="#fff" className="lw-smoke" style={{ animationDelay: `${-d}s` }} />)}
          </g>
          <g data-friend><PandaG x={L + 110} y={TOP + 190} s={0.3} mood="peek" /></g>
          <g data-friend><LlamaG x={Rr + 220} y={G + 70} s={0.4} mood={alive ? 'cheer' : 'idle'} flip /></g>
          {[[L - 20, TOP - 120], [Rr + 40, TOP - 160], [(L + Rr) / 2, TOP - 300], [L + 120, TOP - 220], [Rr - 60, TOP - 340]].map(([x, y], i) => (
            <g key={i} data-spark><Sparkle x={x} y={y} s={1.8} color={i % 2 ? PAL.gold : '#fff'} className="lw-twinkle" style={{ animationDelay: `${-i * 0.4}s` }} /></g>
          ))}

          {/* the builder */}
          <g data-builder>
            <Kid x={(L + Rr) / 2 + 110} y={G + 50} s={2.6} cfg={{ ...FRIENDS.you, hat: 'cap', hatColor: PAL.gold }} pose={alive ? 'cheer' : 'build'} facing="left" />
          </g>
          <g data-home transform={`translate(${Rr + 230} ${TOP - 120})`}>
            <rect x={-150} y={-34} width={300} height={60} rx={30} fill="#fffaf0" />
            <text y={10} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={600} fontSize={32} fill="#1f3a2a">
              Home, sweet home.
            </text>
          </g>
        </Stage>

        <div className="pointer-events-none absolute left-0 right-0 top-[11svh] z-10 px-6 text-center lg:left-[5vw] lg:right-auto lg:top-[16svh] lg:max-w-[24rem] lg:px-0 lg:text-left xl:max-w-[22rem]">
          <Eyebrow n={3} />
          <h2 data-h className="lw-title lw-h2">
            Your effort becomes something <span className="lw-title-gold">beautiful.</span>
          </h2>

          <ol ref={rail} className="lw-steps lw-paper mt-6 hidden gap-1 rounded-2xl px-4 py-3 xl:grid" aria-label="Construction steps">
            {STEPS.map((s, i) => (
              <li key={s} data-state="todo" className="flex items-center gap-2.5 text-[15px] font-extrabold">
                <span className="lw-step-dot grid h-6 w-6 place-items-center rounded-full text-xs">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Chapter>
  );
}
