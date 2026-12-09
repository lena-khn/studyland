/**
 * Chapter five: "Studying feels better together." (companionship)
 *
 * Transition in: we arrive on a little street in front of the Study Café.
 * The facade is a cut-out: its big arched window is a hole onto the real
 * interior behind it. Scrolling flies the camera *through* the window (the
 * facade scales up around the window while the interior settles from a
 * closer parallax depth), and we're inside.
 *
 * Inside: demo friends walk in from the door one by one and sit down (walk →
 * sit pose swap at the exact frame they reach their chair), then read, write
 * and type to one shared demo timer on the chalkboard. Steam rises, the sun
 * patches slide across the floor with the scroll, clouds pass the windows,
 * pendant lamps swing from the pointer and the cat naps in the armchair.
 * Every character is labelled as a demo; none of this is live data.
 */
import { useRef, useState } from 'react';
import type { AvatarConfig, Pose } from '@/assets/characters';
import { EASE, scrubCopy, scrubTitle } from './motion';
import { Chapter, Stage, useChapterTimeline } from './stage';
import { Bush, Cloud, Defs, Flower, FRIENDS, Kid, LlamaG, PAL, Pet, Tree } from './art';
import { Eyebrow } from './Eyebrow';

const WIN = { x0: 620, x1: 980, top: 330, bottom: 700 }; // the facade's big window
const WCX = (WIN.x0 + WIN.x1) / 2;
const WCY = 520;

/** Pill width for a "Name · demo" tag at 10px/800 Figtree (≈6px per glyph plus padding). */
const tagW = (name: string) => Math.round(`${name} · demo`.length * 6.1 + 18);

interface Seat { cfg: AvatarConfig; name: string; x: number; seatY: number; pose: Pose; facing: 'left' | 'right'; at: number }
const SEATS: Seat[] = [
  { cfg: FRIENDS.mina, name: 'Mina', x: 330, seatY: 742, pose: 'study', facing: 'right', at: 0.58 },
  { cfg: FRIENDS.theo, name: 'Theo', x: 540, seatY: 742, pose: 'read', facing: 'left', at: 0.65 },
  { cfg: FRIENDS.sana, name: 'Sana', x: 930, seatY: 742, pose: 'study', facing: 'right', at: 0.72 },
  { cfg: FRIENDS.kai, name: 'Kai', x: 1140, seatY: 742, pose: 'read', facing: 'left', at: 0.79 },
];
const WALK_SPAN = 0.1;

function Table({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 700)`}>
      <ellipse cx={0} cy={124} rx={110} ry={14} fill="#000" opacity={0.1} />
      <rect x={-8} y={10} width={16} height={110} fill={PAL.woodDeep} />
      <path d="M-50 122 h100 l-10 -10 h-80z" fill={PAL.woodDeep} />
      <ellipse cx={0} cy={8} rx={120} ry={22} fill={PAL.wood} />
      <ellipse cx={0} cy={2} rx={120} ry={20} fill={PAL.woodLight} />
    </g>
  );
}
function Chair({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 744) scale(${flip ? -1 : 1} 1)`}>
      <rect x={-40} y={-112} width={14} height={120} rx={6} fill="#5aa7d4" />
      <rect x={-44} y={-4} width={84} height={16} rx={8} fill="#7fc8f0" />
      <rect x={-36} y={10} width={8} height={70} fill="#5aa7d4" />
      <rect x={28} y={10} width={8} height={70} fill="#5aa7d4" />
    </g>
  );
}
function Mug({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-11 0 V-24 H11 V0 Z" fill="#fff" />
      <path d="M11 -18 a7 7 0 0 1 0 12" stroke="#fff" strokeWidth={4} fill="none" />
      {[0, 1.2].map((d, i) => (
        <path key={i} d={`M${-3 + i * 6} -30 c-5 -6 5 -10 0 -18`} stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.85} className="lw-steam" style={{ animationDelay: `${-d}s` }} />
      ))}
    </g>
  );
}
function Pendant({ x }: { x: number }) {
  return (
    <g data-fx="swing" data-r={260}>
      <path d={`M${x} -200 V150`} stroke="#4d5d66" strokeWidth={3} />
      <path d={`M${x - 42} 196 a42 46 0 0 1 84 0z`} fill="#2f8f6a" />
      <circle cx={x} cy={198} r={10} fill="#fff3c4" />
      <path d={`M${x - 30} 200 L${x - 150} 640 H${x + 150} L${x + 30} 200z`} fill="url(#lw-cone)" className="lw-noink" />
    </g>
  );
}

export function ChapterCafe() {
  const ref = useRef<HTMLElement>(null);
  const clock = useRef<SVGTextElement>(null);
  const [seated, setSeated] = useState(0);

  useChapterTimeline(
    ref,
    (tl, q) => {
      scrubTitle(tl, q('[data-h]')[0], 0.02, 0.1);
      scrubCopy(tl, q('[data-copy]'), 0.1);
      // you + llama stroll to the door outside
      tl.fromTo(q('[data-stroll]'), { x: -900 }, { x: 0, ease: 'power1.inOut', duration: 0.2 }, 0.02);
      // fly through the window
      tl.fromTo(q('[data-facade]'), { scale: 1, svgOrigin: `${WCX} ${WCY}` }, { scale: 9, svgOrigin: `${WCX} ${WCY}`, ease: 'power2.in', duration: 0.22 }, 0.24);
      tl.fromTo(q('[data-interior]'), { scale: 1.7, svgOrigin: `${WCX} ${WCY}` }, { scale: 1, svgOrigin: `${WCX} ${WCY}`, ease: 'power2.inOut', duration: 0.24 }, 0.24);
      tl.to(q('[data-facade]'), { autoAlpha: 0, duration: 0.02 }, 0.45);
      tl.to(q('[data-outcopy]'), { autoAlpha: 0, y: -40, duration: 0.05 }, 0.3);
      tl.from(q('[data-incopy]'), { autoAlpha: 0, y: 30, duration: 0.05 }, 0.48);
      // friends walk in from the door to their chairs
      SEATS.forEach((s, i) => {
        tl.fromTo(q(`[data-walker="${i}"]`), { x: 1800 - s.x }, { x: 0, ease: 'power1.inOut', duration: WALK_SPAN }, s.at - WALK_SPAN);
      });
      // light moves across the floor as the session passes
      tl.fromTo(q('[data-sunpatch]'), { x: -240 }, { x: 260, duration: 0.55 }, 0.45);
      tl.from(q('[data-board]'), { y: -400, autoAlpha: 0, ease: EASE.land, duration: 0.06 }, 0.48);
    },
    {
      onUpdate: (p) => {
        setSeated(SEATS.filter((s) => p >= s.at).length);
        const left = Math.round(25 * 60 - Math.max(0, p - 0.5) * 2 * 600);
        const t = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
        if (clock.current && clock.current.textContent !== t) clock.current.textContent = t;
      },
    },
  );

  return (
    <Chapter ref={ref} id="cafe" label="Chapter five: study together" length={3.6} z={6}>
      <Stage label="Inside a warm study café: friends sit at wooden tables reading and writing under one shared focus timer.">
        <Defs />
        <defs>
          <linearGradient id="lc-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd9b0" />
            <stop offset="1" stopColor="#ffe9cf" />
          </linearGradient>
          <pattern id="lc-floor" width="80" height="80" patternUnits="userSpaceOnUse">
            <rect width="80" height="80" fill="#e8b98a" />
            <rect width="40" height="40" fill="#f3cfa5" />
            <rect x="40" y="40" width="40" height="40" fill="#f3cfa5" />
          </pattern>
          <clipPath id="lc-w1"><path d="M90 560 V290 a110 110 0 0 1 220 0 V560Z" /></clipPath>
          <clipPath id="lc-w2"><path d="M1390 560 V290 a110 110 0 0 1 220 0 V560Z" /></clipPath>
        </defs>

        {/* ───── interior ───── */}
        <g data-interior>
          <rect x={-600} y={-700} width={2800} height={1340} fill="url(#lc-wall)" />
          <rect x={-600} y={620} width={2800} height={90} fill={PAL.wood} />
          <rect x={-600} y={616} width={2800} height={10} fill={PAL.woodLight} />
          <rect x={-600} y={706} width={2800} height={500} fill="url(#lc-floor)" />
          {/* windows with passing clouds */}
          {(['lc-w1', 'lc-w2'] as const).map((id, i) => (
            <g key={id}>
              <g clipPath={`url(#${id})`}>
                <rect x={i ? 1380 : 80} y={150} width={240} height={420} fill="#86d3f6" />
                <g className="lw-drift" style={{ ['--d' as string]: '160px', animationDuration: `${18 + i * 6}s` }}>
                  <path d={`M${i ? 1440 : 140} 300 a20 20 0 0 1 28 -24 a28 28 0 0 1 52 6 a18 18 0 0 1 4 32 h-78z`} fill="#fff" />
                </g>
                <Tree x={i ? 1530 : 180} y={600} s={0.9} kind={i ? 'blossom' : 'round'} fx={false} />
              </g>
              <path d={i ? 'M1390 560 V290 a110 110 0 0 1 220 0 V560Z M1500 180 V560 M1390 400 H1610' : 'M90 560 V290 a110 110 0 0 1 220 0 V560Z M200 180 V560 M90 400 H310'} fill="none" stroke="#fffaf0" strokeWidth={12} />
            </g>
          ))}
          <path data-sunpatch d="M240 740 L520 740 L600 860 L180 860 Z" fill="#fff3c0" opacity={0.45} className="lw-noink" />
          <path data-sunpatch d="M1180 740 L1440 740 L1500 860 L1110 860 Z" fill="#fff3c0" opacity={0.35} className="lw-noink" />

          {/* the shared timer on a chalkboard */}
          <g data-board transform="translate(760 210)">
            <path d="M-40 -70 L0 -110 L40 -70" stroke="#4d5d66" strokeWidth={3} fill="none" />
            <rect x={-190} y={-70} width={380} height={230} rx={18} fill={PAL.wood} />
            <rect x={-174} y={-54} width={348} height={198} rx={10} fill="#2f5d4a" />
            <text y={-14} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={800} fontSize={20} fill="#cfe9d9">
              Group focus · 4 friends
            </text>
            <text ref={clock} y={66} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={600} fontSize={78} fill="#fff8ec">
              25:00
            </text>
            <text y={118} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={800} fontSize={16} fill="#ffd23f">
              demo room · illustrated friends
            </text>
          </g>

          {/* bookshelf + reading corner */}
          <g transform="translate(1080 260)">
            <rect x={0} y={0} width={250} height={360} rx={10} fill={PAL.wood} />
            {[0, 1, 2].map((r) => (
              <g key={r} transform={`translate(12 ${14 + r * 116})`}>
                <rect width={226} height={102} rx={4} fill={PAL.woodDeep} opacity={0.5} />
                {Array.from({ length: 8 }).map((_, i) => (
                  <rect key={i} x={6 + i * 27} y={102 - (66 + ((i * 11 + r * 5) % 28))} width={22} height={66 + ((i * 11 + r * 5) % 28)} rx={3} fill={[PAL.coral, PAL.gold, '#7cc46b', PAL.lavender, '#7fc8f0', PAL.pink, '#fff3d6', '#f2a273'][(i + r) % 8]} />
                ))}
              </g>
            ))}
          </g>
          <g transform="translate(1440 790)">
            <rect x={-110} y={-110} width={220} height={70} rx={30} fill="#f27a99" />
            <rect x={-120} y={-60} width={240} height={60} rx={22} fill="#ff9cb6" />
            <rect x={-136} y={-96} width={40} height={96} rx={18} fill="#f27a99" />
            <rect x={96} y={-96} width={40} height={96} rx={18} fill="#f27a99" />
            <Pet x={0} y={-58} s={2.6} kind="cat" mood="sleep" />
          </g>
          <g transform="translate(-40 840)">
            <path d="M-50 0 l10 -70 h80 l10 70z" fill={PAL.coral} />
            <g className="lw-sway" style={{ animationDuration: '5s' }}>
              <path d="M0 -70 C-10 -150 -70 -180 -90 -150 C-70 -120 -30 -110 0 -70 Z M0 -70 C10 -170 70 -200 90 -170 C70 -130 30 -110 0 -70 Z M0 -70 C-4 -180 14 -230 6 -236 C-14 -210 -16 -150 0 -70Z" fill="#5cbf4a" />
            </g>
          </g>

          <Pendant x={420} />
          <Pendant x={1035} />

          <Table x={435} />
          <Table x={1035} />
          <Chair x={330} />
          <Chair x={540} flip />
          <Chair x={930} />
          <Chair x={1140} flip />
          <Mug x={410} y={700} />
          <Mug x={1070} y={700} />
          <g transform="translate(980 702)">
            <path d="M-34 0 h56 l8 -6 h-56z" fill="#8a9ba5" />
            <path d="M-30 -6 l8 -40 h46 l-8 40z" fill="#c9d6dd" />
          </g>
          <g transform="translate(470 700)">
            <rect x={-26} y={-8} width={52} height={8} rx={2} fill="#fffaf0" />
            <rect x={-20} y={-16} width={40} height={8} rx={2} fill={PAL.lavender} />
          </g>

          {/* demo friends: walk in, sit, study */}
          {SEATS.map((s, i) => (
            <g key={s.name} data-walker={i}>
              {seated > i ? (
                <Kid x={s.x} y={s.seatY} s={2.5} cfg={s.cfg} pose={s.pose} facing={s.facing}>
                  <g transform="translate(0 -66)">
                    {/* sized to the text (a fixed 52px pill let "Mina · demo" spill out) */}
                    <rect x={-tagW(s.name) / 2} y={-11} width={tagW(s.name)} height={20} rx={10} fill="#fff8ec" stroke="#1d2a24" strokeOpacity={0.18} />
                    <text y={4} textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontWeight={800} fontSize={10} fill="#1d2a24">
                      {s.name} · demo
                    </text>
                  </g>
                </Kid>
              ) : (
                <g className="lw-walk">
                  <Kid x={s.x} y={860} s={2.5} cfg={s.cfg} pose="walk" facing="left" look={false} />
                </g>
              )}
            </g>
          ))}
          <Pet x={250} y={860} s={2.2} kind="dog" mood="sleep" />
        </g>

        {/* ───── facade (cut-out window onto the interior) ───── */}
        <g data-facade>
          <path
            fillRule="evenodd"
            fill="#fff1dd"
            d={`M-600 -700 H2200 V1200 H-600Z M${WIN.x0} ${WIN.bottom} V${WIN.top + 180} A${(WIN.x1 - WIN.x0) / 2} 180 0 0 1 ${WIN.x1} ${WIN.top + 180} V${WIN.bottom}Z`}
          />
          {/* sky above the roofline */}
          <rect x={-600} y={-700} width={2800} height={760} fill="#7fcdf6" />
          <Cloud x={260} y={-60} s={0.9} dur={30} />
          <Cloud x={1300} y={-20} s={0.7} dur={26} delay={7} />
          <path d="M-600 60 H2200 V120 H-600Z" fill="#e8846a" />
          {Array.from({ length: 30 }).map((_, i) => (
            <path key={i} d={`M${-600 + i * 100} 120 a50 30 0 0 0 100 0`} fill="#e8846a" />
          ))}
          {/* sign */}
          <g transform="translate(800 210)">
            <rect x={-230} y={-50} width={460} height={96} rx={20} fill="#2f8f6a" />
            <text y={18} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" fontWeight={600} fontSize={60} fill="#fff8ec">
              Study Café
            </text>
          </g>
          {/* striped awning over the window */}
          <g>
            {Array.from({ length: 8 }).map((_, i) => (
              <path key={i} d={`M${560 + i * 60} 300 h60 v40 a30 22 0 0 1 -60 0z`} fill={i % 2 ? '#fff8ec' : '#46a83a'} />
            ))}
          </g>
          <path d={`M${WIN.x0} ${WIN.bottom} V${WIN.top + 180} A${(WIN.x1 - WIN.x0) / 2} 180 0 0 1 ${WIN.x1} ${WIN.top + 180} V${WIN.bottom}`} fill="none" stroke={PAL.wood} strokeWidth={18} />
          <path d={`M${WCX} ${WIN.top} V${WIN.bottom} M${WIN.x0} 560 H${WIN.x1}`} stroke={PAL.wood} strokeWidth={10} />
          <rect x={WIN.x0 - 30} y={WIN.bottom - 6} width={WIN.x1 - WIN.x0 + 60} height={26} rx={8} fill={PAL.wood} />
          {/* flower box under the window */}
          <rect x={WIN.x0 - 10} y={WIN.bottom + 20} width={WIN.x1 - WIN.x0 + 20} height={40} rx={8} fill="#d98966" />
          {Array.from({ length: 10 }).map((_, i) => (
            <Flower key={i} x={WIN.x0 + 10 + i * 36} y={WIN.bottom + 26} s={0.9} kind={(['tulip', 'daisy', 'puff'] as const)[i % 3]} color={[PAL.pink, PAL.gold, '#fff', PAL.coral][i % 4]} />
          ))}
          {/* door */}
          <g transform="translate(1180 800)">
            <path d="M-70 0 V-250 a70 70 0 0 1 140 0 V0Z" fill="#2f8f6a" />
            <path d="M-50 -20 V-240 a50 50 0 0 1 100 0 V-20Z" fill="#ffe2a0" opacity={0.9} />
            <circle cx={44} cy={-120} r={7} fill={PAL.gold} />
          </g>
          {/* hanging blade sign swings from the pointer */}
          <g data-fx="swing" data-r={220}>
            <path d="M1300 330 h70 M1310 330 v26 M1360 330 v26" stroke="#4d5d66" strokeWidth={4} />
            <rect x={1290} y={354} width={90} height={64} rx={12} fill="#fff8ec" />
            <path d="M1320 400 V376 h30 v24 M1350 380 a8 8 0 0 1 0 14" stroke="#1d2a24" strokeWidth={4} fill="none" />
          </g>
          <rect x={-600} y={800} width={2800} height={400} fill="#cfc6b8" />
          {Array.from({ length: 34 }).map((_, i) => (
            <ellipse key={i} cx={-560 + i * 90 + (i % 2) * 40} cy={850 + (i % 3) * 30} rx={36} ry={12} fill="#bcb2a3" />
          ))}
          <Bush x={480} y={806} s={1.2} flowers={PAL.pink} />
          <Bush x={1360} y={806} s={1.1} flowers={PAL.gold} />
          <g data-stroll>
            <Kid x={1000} y={870} s={2.8} cfg={FRIENDS.you} pose="walk" facing="right" look={false} innerClass="lw-walk" />
            <LlamaG x={860} y={880} s={0.3} mood="walk" />
          </g>
        </g>
      </Stage>

      <div data-outcopy className="pointer-events-none absolute inset-x-0 top-[10svh] z-10 px-6 text-center lg:left-[4vw] lg:right-auto lg:top-[34svh] lg:w-[25vw] lg:px-0 lg:text-left">
        <Eyebrow n={5} />
        <h2 data-h className="lw-title lw-h2">
          Studying feels better <span className="lw-title-gold">together.</span>
        </h2>
        <p data-copy className="lw-lede mx-auto mt-4 lg:mx-0">
          Send a link, start one timer, study side by side.
        </p>
      </div>
      <div data-incopy className="pointer-events-none absolute left-1/2 top-[11svh] z-10 w-[min(92vw,27rem)] -translate-x-1/2 text-center lg:top-[45svh]">
        <p className="lw-lede mx-auto max-w-[30rem]">
          Everyone sees the same timer and who&apos;s on a break. No cameras, no voice, just good company.
        </p>
      </div>
    </Chapter>
  );
}
