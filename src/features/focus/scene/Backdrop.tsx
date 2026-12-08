/**
 * The illustrated places behind the Focus timer, split into parallax layers.
 *
 *   sky · sun/moon · clouds · far · mid · near   ← <SceneBack>
 *                       (3D companion goes here)
 *   foreground framing                           ← <SceneFront>
 *
 * Each layer is its own full-bleed SVG (viewBox 1600×1000, anchored to the
 * bottom) moving at its own depth, so the scene opens up as you move the
 * cursor. Ambient motion is slow and quiet; the whole lot freezes under
 * Reduce motion (`.fx-still`).
 */
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { DayPhase } from '@/world/daynight';
import { Bush, Celestial, Cloud, Fireflies, Flowers, Grass, Ground, H, Mountains, Pine, Ridge, RoundTree, Stars, W, rng, smooth } from './art';
import type { Place } from './activities';
import { PALETTES, type ScenePalette } from './palette';
import { depth } from './pointer';
import './scene.css';

const GROUND = 742; // where the 3D companion stands, in viewBox units

function Layer({ d, children, className }: { d: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute -inset-[70px] will-change-transform', className)} style={depth(d)} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        {children}
      </svg>
    </div>
  );
}

/* ───────────────────────── shared pieces ───────────────────────── */

function Sky({ pal, id, horizon = 660 }: { pal: ScenePalette; id: string; horizon?: number }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2={horizon} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={pal.sky[0]} />
          <stop offset="0.55" stopColor={pal.sky[1]} />
          <stop offset="1" stopColor={pal.sky[2]} />
        </linearGradient>
      </defs>
      <rect x={-100} y={-100} width={W + 200} height={H + 200} fill={`url(#${id}sky)`} />
    </>
  );
}

function Clouds({ pal, seed, n = 4, y0 = 90, y1 = 380 }: { pal: ScenePalette; seed: number; n?: number; y0?: number; y1?: number }) {
  const r = rng(seed);
  return (
    <g opacity={pal.night ? 0.55 : 1}>
      {Array.from({ length: n }, (_, i) => {
        // keep the middle third (where the timer sits) mostly clear
        const side = i % 2 ? 0.62 + r() * 0.3 : 0.02 + r() * 0.26;
        return <Cloud key={i} x={side * W} y={y0 + r() * (y1 - y0)} w={150 + r() * 170} fill={pal.cloud} shade={pal.cloudShade} drift={70 + r() * 60} delay={r() * 60} />;
      })}
    </g>
  );
}

/** A window onto this time of day, for the rooms. */
function WindowView({ pal, id, x, y, w, h, arch = true, curtains = true }: { pal: ScenePalette; id: string; x: number; y: number; w: number; h: number; arch?: boolean; curtains?: boolean }) {
  const r = arch ? w / 2 : 18;
  const shape = arch ? `M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z` : `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h} H${x} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
  return (
    <g>
      <defs>
        <clipPath id={`${id}win`}>
          <path d={shape} />
        </clipPath>
        <linearGradient id={`${id}wsky`} x1="0" y1={y} x2="0" y2={y + h} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={pal.sky[0]} />
          <stop offset="1" stopColor={pal.sky[2]} />
        </linearGradient>
      </defs>
      <path d={shape} transform={`translate(0 0)`} fill={pal.trim} stroke={pal.trim} strokeWidth={34} strokeLinejoin="round" />
      <g clipPath={`url(#${id}win)`}>
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}wsky)`} />
        {pal.night ? <Stars n={14} seed={x} /> : null}
        <Celestial x={x + w * 0.72} y={y + h * 0.3} night={pal.night} sun={pal.sun} glow={pal.sunGlow} sky={pal.sky[0]} />
        <g transform={`translate(${x} ${y + h * 0.55}) scale(${w / W} ${h / 900})`}>
          <Ridge y={260} amp={120} n={5} seed={7} fill={pal.far} />
          <Ridge y={380} amp={90} n={4} seed={9} fill={pal.mid} />
          <Ridge y={470} amp={50} n={3} seed={11} fill={pal.near} />
        </g>
      </g>
      {/* mullions and sill */}
      <path d={`M${x + w / 2} ${y} V${y + h} M${x} ${y + h * 0.55} H${x + w}`} stroke={pal.trim} strokeWidth={12} />
      <rect x={x - 34} y={y + h + 6} width={w + 68} height={20} rx={8} fill={pal.trim} />
      <rect x={x - 26} y={y + h + 24} width={w + 52} height={10} rx={5} fill={pal.wallShade} />
      {curtains && (
        <>
          <path className="fx-curtain" style={{ transformOrigin: `${x - 30}px ${y - 40}px` }} d={`M${x - 70} ${y - 40} H${x + 30} C${x + 10} ${y + h * 0.4} ${x - 4} ${y + h * 0.8} ${x + 14} ${y + h + 40} H${x - 80} C${x - 66} ${y + h * 0.6} ${x - 84} ${y + h * 0.3} ${x - 70} ${y - 40} Z`} fill={pal.fabric} />
          <path className="fx-curtain" style={{ transformOrigin: `${x + w + 30}px ${y - 40}px`, animationDelay: '-3s' }} d={`M${x + w + 70} ${y - 40} H${x + w - 30} C${x + w - 10} ${y + h * 0.4} ${x + w + 4} ${y + h * 0.8} ${x + w - 14} ${y + h + 40} H${x + w + 80} C${x + w + 66} ${y + h * 0.6} ${x + w + 84} ${y + h * 0.3} ${x + w + 70} ${y - 40} Z`} fill={pal.fabric} />
          <rect x={x - 100} y={y - 56} width={w + 200} height={14} rx={7} fill={pal.woodDark} />
        </>
      )}
    </g>
  );
}

/** Sunlight falling from a window across the floor, with a few motes of dust. */
function LightShaft({ pal, id, from, to }: { pal: ScenePalette; id: string; from: [number, number, number]; to: [number, number, number] }) {
  if (pal.night) return null;
  const [x0, x1, y0] = from;
  const [x2, x3, y1] = to;
  const r = rng(x0);
  return (
    <g style={{ mixBlendMode: 'soft-light' }}>
      <defs>
        <linearGradient id={`${id}shaft`} x1="0" y1={y0} x2="0" y2={y1} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fffaf0" stopOpacity={0.55} />
          <stop offset="1" stopColor="#fffaf0" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`M${x0} ${y0} L${x1} ${y0} L${x3} ${y1} L${x2} ${y1} Z`} fill={`url(#${id}shaft)`} />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={x0 + (x3 - x0) * r()} cy={y0 + (y1 - y0) * r() * 0.7} r={2 + r() * 2} fill="#fffaf0" className="fx-mote" style={{ animationDelay: `${-r() * 12}s` }} />
      ))}
    </g>
  );
}

function Glow({ id, x, y, r, color, opacity = 0.6, flicker }: { id: string; x: number; y: number; r: number; color: string; opacity?: number; flicker?: boolean }) {
  return (
    <g className={flicker ? 'fx-flicker' : undefined}>
      <defs>
        <radialGradient id={`${id}g${x}${y}`}>
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r} fill={`url(#${id}g${x}${y})`} />
    </g>
  );
}

function Floor({ pal, rug }: { pal: ScenePalette; rug?: string }) {
  const seams = [GROUND + 28, GROUND + 70, GROUND + 126, GROUND + 196];
  return (
    <g>
      <rect x={-100} y={GROUND - 12} width={W + 200} height={H} fill={pal.floor} />
      <rect x={-100} y={GROUND - 22} width={W + 200} height={14} fill={pal.trim} />
      <g stroke={pal.floorShade} strokeWidth={3} opacity={0.7}>
        {seams.map((y, i) => (
          <g key={y}>
            <path d={`M-100 ${y} H${W + 100}`} />
            {Array.from({ length: 6 }, (_, k) => {
              const x = ((k + (i % 2) * 0.5) * W) / 5;
              return <path key={k} d={`M${x} ${y} V${seams[i + 1] ?? H}`} />;
            })}
          </g>
        ))}
      </g>
      {rug && (
        <g>
          <ellipse cx={800} cy={GROUND + 120} rx={560} ry={96} fill={rug} />
          <ellipse cx={800} cy={GROUND + 120} rx={510} ry={80} fill="none" stroke={pal.trim} strokeOpacity={0.5} strokeWidth={4} strokeDasharray="2 14" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

function Wall({ pal, id, pattern = 'stripe' }: { pal: ScenePalette; id: string; pattern?: 'stripe' | 'sprig' | 'tile' | 'plain' }) {
  return (
    <g>
      <defs>
        <pattern id={`${id}wp`} width={pattern === 'sprig' ? 90 : 56} height={pattern === 'sprig' ? 90 : 56} patternUnits="userSpaceOnUse">
          {pattern === 'stripe' && <rect x={0} y={0} width={18} height={56} fill={pal.wallShade} opacity={0.45} />}
          {pattern === 'sprig' && (
            <g fill={pal.wallShade}>
              <path d="M20 30 q6 -10 0 -18 q-6 8 0 18z M60 75 q6 -10 0 -18 q-6 8 0 18z" />
              <circle cx={66} cy={22} r={3} />
              <circle cx={24} cy={68} r={3} />
            </g>
          )}
        </pattern>
        <linearGradient id={`${id}wallv`} x1="0" y1="0" x2="0" y2={GROUND} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={pal.wallShade} />
          <stop offset="0.35" stopColor={pal.wall} />
        </linearGradient>
      </defs>
      <rect x={-100} y={-100} width={W + 200} height={GROUND + 100} fill={`url(#${id}wallv)`} />
      {pattern !== 'plain' && pattern !== 'tile' && <rect x={-100} y={-100} width={W + 200} height={GROUND - 120} fill={`url(#${id}wp)`} />}
      {/* wainscot */}
      <rect x={-100} y={GROUND - 210} width={W + 200} height={190} fill={pal.wallShade} />
      <rect x={-100} y={GROUND - 222} width={W + 200} height={16} rx={4} fill={pal.trim} />
      <g stroke={pal.wall} strokeOpacity={0.6} strokeWidth={4}>
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={-40 + i * 200} y={GROUND - 186} width={160} height={140} rx={10} fill="none" />
        ))}
      </g>
    </g>
  );
}

function Frame({ x, y, w, h, pal, art }: { x: number; y: number; w: number; h: number; pal: ScenePalette; art: string }) {
  return (
    <g>
      <rect x={x - 10} y={y - 10} width={w + 20} height={h + 20} rx={6} fill={pal.woodDark} />
      <rect x={x} y={y} width={w} height={h} rx={3} fill={pal.trim} />
      <path d={`M${x + 6} ${y + h - 6} L${x + w * 0.35} ${y + h * 0.5} L${x + w * 0.55} ${y + h * 0.7} L${x + w * 0.75} ${y + h * 0.42} L${x + w - 6} ${y + h - 6} Z`} fill={art} />
      <circle cx={x + w * 0.3} cy={y + h * 0.3} r={Math.min(w, h) * 0.1} fill={pal.bloom[1]} />
    </g>
  );
}

function Books({ x, y, w, pal, seed }: { x: number; y: number; w: number; pal: ScenePalette; seed: number }) {
  const r = rng(seed);
  const colors = pal.night ? ['#5b5f78', '#6f5d63', '#4f6560', '#7a6e58', '#5f5670'] : ['#a9b8c6', '#d9b9a3', '#b9c7b5', '#e3d2a8', '#c6a9a3', '#9fae9c'];
  const out: ReactNode[] = [];
  let cx = x;
  while (cx < x + w - 20) {
    const bw = 16 + r() * 14;
    const bh = 70 + r() * 38;
    const lean = r() > 0.88;
    out.push(<rect key={cx} x={cx} y={y - bh} width={bw} height={bh} rx={3} fill={colors[Math.floor(r() * colors.length)]} transform={lean ? `rotate(-12 ${cx + bw} ${y})` : undefined} />);
    out.push(<rect key={`b${cx}`} x={cx + 3} y={y - bh + 12} width={bw - 6} height={4} rx={2} fill="#fff" opacity={0.35} />);
    cx += bw + 2 + (lean ? 10 : 0);
    if (r() > 0.85) cx += 30;
  }
  return <g>{out}</g>;
}

function Plant({ x, y, s = 1, pal, pot }: { x: number; y: number; s?: number; pal: ScenePalette; pot: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="fx-sway" style={{ transformOrigin: '0 -40px' }}>
        {[-40, -14, 12, 38, -26, 26].map((a, i) => (
          <path key={i} d={`M0 -40 C${a * 0.4} -80 ${a} -110 ${a * 1.2} ${-130 - (i % 3) * 18} C${a * 0.6} -110 ${a * 0.1} -80 0 -40 Z`} fill={i % 2 ? pal.mid : pal.near} />
        ))}
      </g>
      <path d="M-34 -44 H34 L26 0 H-26 Z" fill={pot} />
      <rect x={-38} y={-50} width={76} height={12} rx={6} fill={pot} />
    </g>
  );
}

function HangingPlant({ x, pal, len = 200 }: { x: number; pal: ScenePalette; len?: number }) {
  return (
    <g>
      <path d={`M${x} -40 V${len - 30}`} stroke={pal.woodDark} strokeWidth={3} />
      <g className="fx-sway-slow" style={{ transformOrigin: `${x}px -40px` }}>
        <path d={`M${x - 46} ${len - 30} H${x + 46} L${x + 34} ${len + 22} H${x - 34} Z`} fill={pal.bloom[0]} opacity={0.85} />
        {[-36, -12, 14, 38].map((dx, i) => (
          <path key={i} d={`M${x + dx} ${len - 26} C${x + dx - 10} ${len + 60} ${x + dx + 12} ${len + 110} ${x + dx - 6} ${len + 150 + i * 30}`} stroke={i % 2 ? pal.mid : pal.near} strokeWidth={7} fill="none" strokeLinecap="round" />
        ))}
        {[-36, -12, 14, 38].flatMap((dx, i) => [40, 90, 130].map((dy) => <ellipse key={`${i}${dy}`} cx={x + dx + (dy % 20) - 8} cy={len + dy - 20} rx={12} ry={7} transform={`rotate(${dy - 60} ${x + dx} ${len + dy - 20})`} fill={i % 2 ? pal.midLight : pal.mid} />))}
      </g>
    </g>
  );
}

/* ───────────────────────── the places ───────────────────────── */

interface Layers {
  sky: ReactNode;
  far: ReactNode;
  mid: ReactNode;
  near: ReactNode;
  fg: ReactNode;
}

function outdoorSky(pal: ScenePalette, id: string, sun: [number, number], seed: number) {
  return (
    <>
      <Sky pal={pal} id={id} />
      {pal.night && <Stars n={70} seed={seed} />}
      {!pal.night && <SunRays x={sun[0]} y={sun[1]} color={pal.sunGlow} id={id} />}
      <Celestial x={sun[0]} y={sun[1]} night={pal.night} sun={pal.sun} glow={pal.sunGlow} sky={pal.sky[0]} />
    </>
  );
}

/** Long soft rays turning very slowly around the sun, breathing in and out. */
function SunRays({ x, y, color, id }: { x: number; y: number; color: string; id: string }) {
  const r = rng(Math.round(x));
  const rays = Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * 360 + r() * 14, w: 3 + r() * 5, l: 620 + r() * 420 }));
  return (
    <g className="fx-breathe" style={{ mixBlendMode: 'screen' }}>
      <defs>
        <radialGradient id={`${id}rays`} cx={x} cy={y} r={1000} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={color} stopOpacity={0.34} />
          <stop offset="0.6" stopColor={color} stopOpacity={0.08} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <g className="fx-rays" style={{ transformOrigin: `${x}px ${y}px` }}>
        {rays.map((k, i) => {
          const a0 = ((k.a - k.w / 2) * Math.PI) / 180;
          const a1 = ((k.a + k.w / 2) * Math.PI) / 180;
          return <path key={i} d={`M${x} ${y} L${x + Math.cos(a0) * k.l} ${y + Math.sin(a0) * k.l} L${x + Math.cos(a1) * k.l} ${y + Math.sin(a1) * k.l} Z`} fill={`url(#${id}rays)`} />;
        })}
      </g>
    </g>
  );
}

/** Shadows of passing clouds sliding across the ground, slow enough to only half-notice. */
function CloudShadows() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] overflow-hidden" style={{ mixBlendMode: 'multiply' }} aria-hidden>
      {[
        { top: '18%', w: '46vw', h: '38%', delay: '-40s', dur: '150s' },
        { top: '52%', w: '60vw', h: '50%', delay: '-115s', dur: '190s' },
      ].map((c, i) => (
        <div key={i} className="fx-cloudshadow absolute left-0" style={{ top: c.top, width: c.w, height: c.h, animationDelay: c.delay, animationDuration: c.dur, background: 'radial-gradient(closest-side, rgba(60,72,58,.16), rgba(60,72,58,.07) 55%, transparent)' }} />
      ))}
    </div>
  );
}

function groundPath(y: number, seed: number) {
  const r = rng(seed);
  return smooth(
    [
      [-160, y + 26],
      [240, y + r() * 14],
      [700, y - 8],
      [1100, y - 4 + r() * 10],
      [1500, y + 10],
      [1760, y + 26],
    ],
    H + 80,
  );
}

function compose(place: Place, pal: ScenePalette, id: string): Layers {
  const n = pal.night;
  switch (place) {
    case 'oak':
      return {
        sky: outdoorSky(pal, id, [1230, 230], 3),
        far: (
          <>
            <Ridge y={600} amp={70} n={6} seed={21} fill={pal.far} />
            <Ridge y={650} amp={46} n={5} seed={22} fill={pal.far2} />
          </>
        ),
        mid: (
          <>
            <Ridge y={700} amp={36} n={4} seed={23} fill={pal.mid} />
            <Ridge y={712} amp={22} n={6} seed={24} fill={pal.midLight} />
            <RoundTree x={1190} y={700} s={0.42} fill={pal.mid} light={pal.midLight} trunk={pal.trunk} seed={2} />
            <RoundTree x={1262} y={706} s={0.32} fill={pal.near} light={pal.midLight} trunk={pal.trunk} seed={3} />
            <Bush x={1380} y={714} s={0.6} fill={pal.near} light={pal.midLight} />
          </>
        ),
        near: (
          <>
            <Ground d={groundPath(GROUND, 5)} id={id} top={pal.nearLight} bottom={pal.near} />
            <ellipse cx={820} cy={GROUND + 60} rx={460} ry={60} fill={pal.nearLight} opacity={0.6} />
            <Grass y0={GROUND + 10} y1={H} n={44} seed={6} fill={pal.fg} />
            <Flowers y0={GROUND + 16} y1={H - 30} n={22} seed={7} colors={pal.bloom} />
            {n && <Fireflies n={10} seed={8} />}
          </>
        ),
        fg: (
          <>
            {/* the old oak, framing the left of the scene */}
            <path d="M150 1080 C170 900 190 760 210 640 C150 580 90 560 20 560 C110 540 170 560 226 600 C236 480 230 380 210 300 L270 300 C282 400 290 500 286 620 C330 560 400 520 480 510 C410 550 350 600 300 680 C300 800 320 940 350 1080 Z" fill={pal.trunk} />
            <path d="M226 1080 C234 900 246 760 262 640 C272 520 276 420 270 300 L250 300 C258 420 254 540 244 640 C230 760 214 900 206 1080 Z" fill="#fff" opacity={n ? 0.04 : 0.1} />
            <g className="fx-sway-slow" style={{ transformOrigin: '240px 340px' }}>
              {[
                [80, 160, 190],
                [260, 120, 170],
                [420, 170, 150],
                [-40, 300, 160],
                [170, 300, 170],
                [380, 300, 120],
                [560, 120, 110],
              ].map(([x, y, r], i) => (
                <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 1 ? pal.near : pal.fg} />
              ))}
              <circle cx={200} cy={70} r={110} fill={pal.near} />
              <circle cx={420} cy={90} r={80} fill={pal.nearLight} opacity={0.7} />
            </g>
            <g className="fx-leaf" style={{ animationDelay: '-2s' }}>
              <ellipse cx={520} cy={200} rx={10} ry={5} fill={pal.nearLight} />
            </g>
            <g className="fx-leaf" style={{ animationDelay: '-7s', animationDuration: '14s' }}>
              <ellipse cx={680} cy={150} rx={9} ry={4.5} fill={pal.near} />
            </g>
            <Grass y0={H - 50} y1={H + 10} n={26} seed={9} fill={pal.fg} x0={-60} x1={420} />
            <Grass y0={H - 40} y1={H + 10} n={18} seed={10} fill={pal.fg} x0={1280} x1={1680} />
          </>
        ),
      };
    case 'garden':
      return {
        sky: outdoorSky(pal, id, [1260, 220], 4),
        far: (
          <>
            <Ridge y={590} amp={60} n={6} seed={31} fill={pal.far} />
            <Ridge y={640} amp={40} n={5} seed={32} fill={pal.far2} />
            {Array.from({ length: 9 }, (_, i) => (
              <Pine key={i} x={140 + i * 46} y={650 + (i % 3) * 4} s={0.32} fill={pal.far2} light={pal.far} trunk={pal.far2} />
            ))}
          </>
        ),
        mid: (
          <>
            <Ridge y={704} amp={26} n={4} seed={33} fill={pal.mid} />
            {/* striped crop rows on the hill */}
            {Array.from({ length: 5 }, (_, i) => (
              <path key={i} d={`M${-100} ${676 + i * 10} C400 ${664 + i * 10} 1100 ${668 + i * 10} 1700 ${680 + i * 10}`} stroke={pal.midLight} strokeWidth={5} fill="none" opacity={0.75} />
            ))}
            {/* a little shed */}
            <g transform="translate(1240 712)">
              <rect x={-80} y={-110} width={160} height={110} rx={6} fill={n ? '#4b3d44' : '#cfa594'} />
              <path d="M-100 -104 L0 -178 L100 -104 Z" fill={n ? '#3a3038' : '#9c6f62'} />
              <rect x={-22} y={-66} width={44} height={66} rx={4} fill={pal.woodDark} />
              <rect x={34} y={-86} width={32} height={28} rx={4} fill={n ? pal.glow : pal.sky[1]} opacity={n ? 0.9 : 1} />
              {n && <Glow id={id} x={50} y={-72} r={90} color={pal.glow} opacity={0.35} />}
            </g>
            <RoundTree x={1390} y={716} s={0.55} fill={pal.near} light={pal.midLight} trunk={pal.trunk} seed={5} />
            <RoundTree x={1090} y={714} s={0.38} fill={pal.mid} light={pal.midLight} trunk={pal.trunk} seed={6} />
          </>
        ),
        near: (
          <>
            <Ground d={groundPath(GROUND, 11)} id={id} top={pal.nearLight} bottom={pal.near} />
            {/* garden fence */}
            {[...Array.from({ length: 8 }, (_, i) => -40 + i * 72), ...Array.from({ length: 6 }, (_, i) => 1180 + i * 72)].map((x) => (
              <path key={x} d={`M${x - 9} ${GROUND + 26} V${GROUND - 64} L${x} ${GROUND - 78} L${x + 9} ${GROUND - 64} V${GROUND + 26} Z`} fill={pal.wood} />
            ))}
            <rect x={-60} y={GROUND - 46} width={570} height={11} rx={5} fill={pal.woodDark} />
            <rect x={-60} y={GROUND - 8} width={570} height={11} rx={5} fill={pal.woodDark} />
            <rect x={1160} y={GROUND - 46} width={560} height={11} rx={5} fill={pal.woodDark} />
            <rect x={1160} y={GROUND - 8} width={560} height={11} rx={5} fill={pal.woodDark} />
            <Grass y0={GROUND + 14} y1={H} n={38} seed={12} fill={pal.fg} />
            <Flowers y0={GROUND + 4} y1={GROUND + 40} n={18} seed={13} colors={pal.bloom} x0={0} x1={500} size={8} />
            <Flowers y0={GROUND + 4} y1={GROUND + 40} n={14} seed={14} colors={pal.bloom} x0={1180} x1={1600} size={8} />
            {n && <Fireflies n={8} seed={15} />}
          </>
        ),
        fg: (
          <>
            {/* tall hollyhocks on the right edge */}
            {[1470, 1530, 1585].map((x, i) => (
              <g key={x} className="fx-sway" style={{ transformOrigin: `${x}px ${H}px`, animationDelay: `${-i * 1.7}s` }}>
                <path d={`M${x} ${H + 20} C${x - 6} ${H - 200} ${x + 8} ${H - 330} ${x} ${H - 430 + i * 40}`} stroke={pal.fg} strokeWidth={8} fill="none" />
                {[0, 1, 2, 3, 4].map((k) => (
                  <circle key={k} cx={x + (k % 2 ? 12 : -12)} cy={H - 420 + i * 40 + k * 48} r={20 - k * 1.4} fill={pal.bloom[k % 2 ? 0 : 1]} />
                ))}
              </g>
            ))}
            <path d="M-80 1080 C-40 960 40 900 150 880 C90 920 60 980 60 1080 Z" fill={pal.fg} />
            <path d="M40 1080 C70 960 160 900 250 900 C180 940 150 1000 150 1080 Z" fill={pal.near} />
          </>
        ),
      };
    case 'overlook':
      return {
        sky: outdoorSky(pal, id, [300, 330], 5),
        far: (
          <>
            <Mountains y={600} seed={41} fill={pal.far} light={pal.sky[2]} n={5} h={260} />
            <Mountains y={640} seed={42} fill={pal.far2} light={pal.far} n={4} h={150} />
          </>
        ),
        mid: (
          <>
            <Ridge y={712} amp={40} n={5} seed={43} fill={pal.mid} />
            {/* the river winding through the valley */}
            <path d="M560 668 C640 676 700 690 690 700 C670 716 820 724 900 732 C980 740 1040 746 1120 760 L1040 770 C960 756 880 748 800 742 C700 734 600 722 640 702 C660 692 600 682 540 676 Z" fill={pal.waterLight} opacity={0.85} />
            {[260, 320, 380, 1320, 1380].map((x, i) => (
              <RoundTree key={x} x={x} y={708 + (i % 2) * 6} s={0.26} fill={pal.near} light={pal.midLight} trunk={pal.trunk} seed={x} sway={false} />
            ))}
          </>
        ),
        near: (
          <>
            <Ground d={smooth([[-160, 800], [200, 780], [600, GROUND - 4], [1100, GROUND - 8], [1500, GROUND + 8], [1760, 770]], H + 80)} id={id} top={pal.nearLight} bottom={pal.near} />
            <path d={smooth([[-160, 840], [300, 820], [900, 800], [1760, 830]], H + 80)} fill={pal.nearLight} opacity={0.5} />
            <Grass y0={GROUND + 10} y1={H} n={44} seed={44} fill={pal.fg} />
            <Flowers y0={GROUND + 20} y1={H - 20} n={30} seed={45} colors={pal.bloom} />
            {n && <Fireflies n={10} seed={46} />}
          </>
        ),
        fg: (
          <>
            {[1420, 1500, 1560, 60, 120].map((x, i) => (
              <g key={x} className="fx-grass" style={{ transformOrigin: `${x}px ${H}px`, animationDelay: `${-i}s` }}>
                <path d={`M${x} ${H + 20} C${x + 10} ${H - 120} ${x + 30} ${H - 220} ${x + (i % 2 ? 50 : -30)} ${H - 300}`} stroke={pal.fg} strokeWidth={6} fill="none" strokeLinecap="round" />
                <ellipse cx={x + (i % 2 ? 50 : -30)} cy={H - 306} rx={10} ry={22} fill={pal.trunk} opacity={0.8} />
              </g>
            ))}
            <Grass y0={H - 50} y1={H + 10} n={30} seed={47} fill={pal.fg} />
          </>
        ),
      };
    case 'clearing':
      return {
        sky: outdoorSky(pal, id, [1250, 210], 6),
        far: (
          <>
            <Ridge y={600} amp={60} n={6} seed={51} fill={pal.far} />
            {Array.from({ length: 30 }, (_, i) => (
              <Pine key={i} x={-40 + i * 58} y={660 + ((i * 7) % 3) * 6} s={0.42 + ((i * 5) % 4) * 0.05} fill={pal.far2} light={pal.far} trunk={pal.far2} />
            ))}
          </>
        ),
        mid: (
          <>
            <Ridge y={712} amp={20} n={4} seed={52} fill={pal.mid} />
            {[-20, 60, 150, 240, 1250, 1340, 1430, 1520, 1610].map((x, i) => (
              <Pine key={x} x={x} y={724 + (i % 2) * 10} s={0.8 + (i % 3) * 0.12} fill={pal.mid} light={pal.midLight} trunk={pal.trunk} />
            ))}
            <Bush x={380} y={726} s={0.7} fill={pal.near} light={pal.midLight} />
            <Bush x={1180} y={722} s={0.6} fill={pal.near} light={pal.midLight} />
          </>
        ),
        near: (
          <>
            <Ground d={groundPath(GROUND, 53)} id={id} top={pal.nearLight} bottom={pal.near} />
            <ellipse cx={800} cy={GROUND + 70} rx={480} ry={70} fill={pal.nearLight} opacity={0.5} />
            {/* stump and a log pile */}
            <g transform={`translate(330 ${GROUND + 46})`}>
              <path d="M-50 0 V-50 H50 V0 C30 12 -30 12 -50 0 Z" fill={pal.trunk} />
              <ellipse cx={0} cy={-50} rx={50} ry={14} fill={pal.wood} />
              <ellipse cx={0} cy={-50} rx={30} ry={8} fill="none" stroke={pal.woodDark} strokeWidth={3} />
            </g>
            <g transform={`translate(1270 ${GROUND + 70})`}>
              {[
                [-60, 0],
                [0, 0],
                [60, 0],
                [-30, -50],
                [30, -50],
              ].map(([x, y]) => (
                <g key={`${x}${y}`}>
                  <circle cx={x} cy={y} r={28} fill={pal.trunk} />
                  <circle cx={x} cy={y} r={22} fill={pal.wood} />
                  <circle cx={x} cy={y} r={10} fill="none" stroke={pal.woodDark} strokeWidth={3} />
                </g>
              ))}
            </g>
            <Grass y0={GROUND + 10} y1={H} n={38} seed={54} fill={pal.fg} />
            {n && <Fireflies n={12} seed={55} />}
          </>
        ),
        fg: (
          <>
            <Pine x={-30} y={H + 120} s={3.2} fill={pal.fg} light={pal.near} trunk={pal.trunk} />
            <Pine x={1660} y={H + 140} s={3.4} fill={pal.fg} light={pal.near} trunk={pal.trunk} />
            {/* ferns */}
            {[220, 1400].map((x, i) => (
              <g key={x} className="fx-sway" style={{ transformOrigin: `${x}px ${H}px`, animationDelay: `${-i * 2}s` }}>
                {[-60, -25, 10, 45].map((a) => (
                  <path key={a} d={`M${x} ${H + 10} C${x + a * 0.6} ${H - 80} ${x + a * 1.6} ${H - 120} ${x + a * 2.4} ${H - 110} C${x + a * 1.4} ${H - 100} ${x + a * 0.4} ${H - 60} ${x} ${H + 10} Z`} fill={pal.fg} />
                ))}
              </g>
            ))}
          </>
        ),
      };
    case 'lake':
      return {
        sky: outdoorSky(pal, id, [290, 300], 7),
        far: (
          <>
            <Mountains y={590} seed={61} fill={pal.far} light={pal.sky[2]} n={5} h={240} />
            <Ridge y={600} amp={20} n={8} seed={62} fill={pal.far2} bottom={640} />
            {Array.from({ length: 24 }, (_, i) => (
              <Pine key={i} x={-20 + i * 70} y={612 + (i % 3) * 3} s={0.26} fill={pal.mid} light={pal.far2} trunk={pal.mid} />
            ))}
          </>
        ),
        mid: (
          <>
            <defs>
              <linearGradient id={`${id}lake`} x1="0" y1="610" x2="0" y2={H} gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor={pal.waterLight} />
                <stop offset="0.4" stopColor={pal.water} />
                <stop offset="1" stopColor={pal.water} />
              </linearGradient>
            </defs>
            <rect x={-100} y={612} width={W + 200} height={H} fill={`url(#${id}lake)`} />
            {/* mountain reflection + sun path */}
            <g opacity={0.18} transform="translate(0 1224) scale(1 -1)">
              <Mountains y={600} seed={61} fill={pal.far} light={pal.far} n={5} h={240} />
            </g>
            <path d={`M240 640 L340 640 L${380 + 120} ${H} L${200 - 120} ${H} Z`} fill={pal.sunGlow} opacity={n ? 0.12 : 0.22} />
            {Array.from({ length: 16 }, (_, i) => (
              <rect key={i} x={((i * 263) % 1500) + 40} y={640 + ((i * 37) % 300)} width={60 + (i % 4) * 30} height={3} rx={1.5} fill={pal.waterLight} className="fx-shimmer" style={{ animationDelay: `${-i * 0.7}s` }} />
            ))}
            {/* lily pads */}
            {[
              [1180, 800],
              [1250, 830],
              [1130, 850],
            ].map(([x, y]) => (
              <path key={x} d={`M${x} ${y} m-34 0 a34 12 0 1 0 68 0 a34 12 0 1 0 -68 0 Z M${x} ${y} l30 -6 l-4 8z`} fill={pal.mid} />
            ))}
            <circle cx={1255} cy={826} r={7} fill={pal.bloom[0]} />
          </>
        ),
        near: (
          <>
            {/* banks with reeds */}
            <path d={smooth([[-160, 780], [100, 790], [300, 850], [380, 1080]], H + 80)} fill={pal.near} />
            <path d={smooth([[1400, 1080], [1460, 860], [1600, 800], [1760, 790]], H + 80)} fill={pal.near} />
            {[40, 90, 150, 210, 260, 1450, 1500, 1560].map((x, i) => (
              <g key={x} className="fx-grass" style={{ transformOrigin: `${x}px 900px`, animationDelay: `${-i * 0.6}s` }}>
                <path d={`M${x} 900 C${x + 4} 820 ${x - 6} 760 ${x + (i % 2 ? 10 : -8)} ${700 + (i % 3) * 20}`} stroke={pal.fg} strokeWidth={5} fill="none" strokeLinecap="round" />
                {i % 2 === 0 && <rect x={x + (i % 2 ? 6 : -12)} y={706 + (i % 3) * 20} width={10} height={36} rx={5} fill={pal.trunk} />}
              </g>
            ))}
            {n && <Fireflies n={8} seed={63} y0={640} y1={820} />}
          </>
        ),
        fg: (
          <>
            <Grass y0={H - 60} y1={H + 10} n={24} seed={64} fill={pal.fg} x0={-60} x1={300} />
            <Grass y0={H - 60} y1={H + 10} n={24} seed={65} fill={pal.fg} x0={1350} x1={1680} />
          </>
        ),
      };
    case 'study':
      return {
        sky: <Wall pal={pal} id={id} pattern="stripe" />,
        far: (
          <>
            <WindowView pal={pal} id={id} x={190} y={210} w={320} h={330} />
            {/* a few notes pinned beside the window, kept clear of the clock */}
            {[
              [560, 470, -5, pal.trim],
              [610, 500, 4, '#f1dca2'],
            ].map(([x, y, a, c]) => (
              <g key={`${x}`} transform={`rotate(${a} ${x} ${y})`}>
                <rect x={x as number} y={y as number} width={52} height={56} rx={3} fill={c as string} opacity={n ? 0.7 : 1} />
                <path d={`M${(x as number) + 9} ${(y as number) + 20} h32 M${(x as number) + 9} ${(y as number) + 31} h24`} stroke={pal.woodDark} strokeOpacity={0.35} strokeWidth={3} strokeLinecap="round" />
                <circle cx={(x as number) + 26} cy={(y as number) + 6} r={4.5} fill={pal.bloom[0]} />
              </g>
            ))}
          </>
        ),
        mid: (
          <>
            {/* bookshelf */}
            <g>
              <rect x={1110} y={200} width={360} height={GROUND - 190} rx={8} fill={pal.woodDark} />
              <rect x={1124} y={214} width={332} height={GROUND - 222} rx={4} fill={n ? '#2c2834' : '#8d6b52'} opacity={0.55} />
              {[330, 460, 590].map((y) => (
                <g key={y}>
                  <Books x={1130} y={y} w={320} pal={pal} seed={y} />
                  <rect x={1118} y={y} width={344} height={14} rx={3} fill={pal.wood} />
                </g>
              ))}
              <Plant x={1180} y={200} s={0.7} pal={pal} pot={pal.bloom[0]} />
              <Books x={1300} y={200} w={120} pal={pal} seed={9} />
            </g>
            <Plant x={1000} y={GROUND + 20} s={1.2} pal={pal} pot={n ? '#6a5a58' : '#d8b4a0'} />
            {n && <Glow id={id} x={800} y={560} r={560} color={pal.glow} opacity={0.22} />}
          </>
        ),
        near: (
          <>
            <Floor pal={pal} rug={n ? '#4d4a5e' : '#d9cbb4'} />
            <LightShaft pal={pal} id={id} from={[200, 500, 540]} to={[480, 980, H]} />
          </>
        ),
        fg: (
          <>
            <HangingPlant x={1480} pal={pal} len={150} />
          </>
        ),
      };
    case 'kitchen':
      return {
        sky: (
          <>
            <Wall pal={pal} id={id} pattern="plain" />
            {/* tiled backsplash */}
            <defs>
              <pattern id={`${id}tile`} width={44} height={44} patternUnits="userSpaceOnUse">
                <rect width={44} height={44} fill={n ? '#4a4757' : '#e9e2d4'} />
                <rect x={2} y={2} width={40} height={40} rx={5} fill={n ? '#514e60' : '#f3eee3'} />
              </pattern>
            </defs>
            <rect x={-100} y={360} width={W + 200} height={300} fill={`url(#${id}tile)`} />
          </>
        ),
        far: (
          <>
            <WindowView pal={pal} id={id} x={150} y={130} w={360} h={250} arch={false} curtains={false} />
            {/* herbs drying by the window */}
            {[100, 570].map((x, i) => (
              <g key={x} className="fx-sway-slow" style={{ transformOrigin: `${x}px 120px`, animationDelay: `${-i * 2}s` }}>
                <path d={`M${x} 120 V200`} stroke={pal.woodDark} strokeWidth={2} />
                {[-14, 0, 14].map((d) => (
                  <path key={d} d={`M${x} 200 C${x + d} 230 ${x + d * 1.6} 260 ${x + d * 1.2} 290`} stroke={pal.mid} strokeWidth={10} strokeLinecap="round" fill="none" />
                ))}
              </g>
            ))}
          </>
        ),
        mid: (
          <>
            {/* counters along the back wall */}
            <rect x={-100} y={590} width={W + 200} height={GROUND - 600} fill={pal.wood} />
            <rect x={-100} y={572} width={W + 200} height={24} rx={6} fill={pal.trim} />
            {Array.from({ length: 9 }, (_, i) => (
              <g key={i}>
                <rect x={-60 + i * 200} y={612} width={180} height={GROUND - 640} rx={10} fill={pal.woodDark} opacity={0.35} />
                <rect x={-60 + i * 200 + 80} y={630} width={20} height={6} rx={3} fill={pal.trim} />
              </g>
            ))}
            {/* jars on the counter and a shelf of plates */}
            {[120, 170, 1340, 1400, 1450].map((x, i) => (
              <g key={x}>
                <rect x={x} y={572 - 50 - (i % 2) * 14} width={40} height={50 + (i % 2) * 14} rx={10} fill={n ? '#5c6170' : '#d9e2df'} opacity={0.9} />
                <rect x={x + 6} y={572 - 50 - (i % 2) * 14 - 8} width={28} height={10} rx={4} fill={pal.woodDark} />
                <rect x={x + 6} y={572 - 30} width={28} height={22} rx={6} fill={pal.bloom[i % 3]} opacity={0.6} />
              </g>
            ))}
            <rect x={1180} y={340} width={360} height={14} rx={4} fill={pal.wood} />
            {[1200, 1262, 1324].map((x) => (
              <g key={x}>
                <circle cx={x + 26} cy={302} r={36} fill={pal.trim} />
                <circle cx={x + 26} cy={302} r={22} fill={pal.wallShade} />
              </g>
            ))}
            <rect x={1410} y={284} width={110} height={56} rx={12} fill={pal.bloom[0]} opacity={0.75} />
            {/* utensil rail */}
            <rect x={1170} y={110} width={330} height={8} rx={4} fill={pal.woodDark} />
            {[1210, 1280, 1350, 1430].map((x, i) => (
              <g key={x} className="fx-swing" style={{ transformOrigin: `${x}px 114px`, animationDelay: `${-i * 1.3}s` }}>
                <path d={`M${x} 114 V${180 + (i % 2) * 14}`} stroke={n ? '#8a8a96' : '#9aa29d'} strokeWidth={6} strokeLinecap="round" />
                {i === 0 && <ellipse cx={x} cy={192} rx={16} ry={20} fill={n ? '#8a8a96' : '#9aa29d'} />}
                {i === 1 && <path d={`M${x - 14} 194 C${x - 18} 234 ${x + 18} 234 ${x + 14} 194 Z`} fill="none" stroke={n ? '#8a8a96' : '#9aa29d'} strokeWidth={4} />}
                {i === 3 && <circle cx={x} cy={214} r={32} fill={n ? '#5d5a66' : '#c28466'} />}
              </g>
            ))}
            {n && <Glow id={id} x={800} y={500} r={600} color={pal.glow} opacity={0.24} />}
          </>
        ),
        near: (
          <>
            <rect x={-100} y={GROUND - 12} width={W + 200} height={H} fill={pal.floor} />
            <defs>
              <pattern id={`${id}check`} width={120} height={120} patternUnits="userSpaceOnUse" patternTransform="scale(1 .45) rotate(45)">
                <rect width={60} height={60} fill={pal.floorShade} opacity={0.55} />
                <rect x={60} y={60} width={60} height={60} fill={pal.floorShade} opacity={0.55} />
              </pattern>
            </defs>
            <rect x={-100} y={GROUND - 12} width={W + 200} height={H} fill={`url(#${id}check)`} />
            <LightShaft pal={pal} id={id} from={[160, 500, 420]} to={[260, 820, H]} />
          </>
        ),
        fg: (
          <>
            <g className="fx-sway-slow" style={{ transformOrigin: '70px -20px' }}>
              <path d="M70 -20 V110" stroke={pal.woodDark} strokeWidth={4} />
              <path d="M-10 110 H150 C150 190 120 220 70 220 C20 220 -10 190 -10 110 Z" fill={n ? '#5d5a66' : '#c28466'} />
              <ellipse cx={70} cy={110} rx={80} ry={14} fill={n ? '#4a4752' : '#a8705a'} />
            </g>
          </>
        ),
      };
    case 'bakery':
      return {
        sky: <Wall pal={pal} id={id} pattern="stripe" />,
        far: (
          <>
            <WindowView pal={pal} id={id} x={170} y={170} w={280} h={360} />
            {/* pendant lamp */}
            <path d="M520 -40 V150" stroke={pal.woodDark} strokeWidth={3} />
            <path d="M470 200 C470 156 570 156 570 200 Z" fill={n ? '#d8b77a' : pal.bloom[1]} />
            <ellipse cx={520} cy={200} rx={50} ry={7} fill={pal.glow} opacity={n ? 1 : 0.6} />
            {n && <Glow id={id} x={620} y={420} r={620} color={pal.glow} opacity={0.38} />}
          </>
        ),
        mid: (
          <>
            {/* shelves of loaves */}
            <rect x={960} y={200} width={500} height={GROUND - 200} rx={10} fill={pal.woodDark} />
            <rect x={976} y={216} width={468} height={GROUND - 236} rx={6} fill={n ? '#2c2834' : '#9a7a5f'} opacity={0.45} />
            {[340, 470, 600].map((y, row) => (
              <g key={y}>
                {Array.from({ length: 5 }, (_, i) => {
                  const x = 1010 + i * 88;
                  const kind = (i + row) % 3;
                  return kind === 0 ? (
                    <g key={i}>
                      <ellipse cx={x + 30} cy={y - 26} rx={38} ry={26} fill={n ? '#8c6a4e' : '#d6a066'} />
                      <path d={`M${x + 8} ${y - 36} l14 10 M${x + 24} ${y - 42} l14 10 M${x + 40} ${y - 42} l14 10`} stroke={n ? '#a8835f' : '#f0c78d'} strokeWidth={5} strokeLinecap="round" />
                    </g>
                  ) : kind === 1 ? (
                    <g key={i}>
                      <rect x={x + 6} y={y - 70} width={46} height={70} rx={12} fill={n ? '#5c6170' : '#dfe6e1'} opacity={0.85} />
                      <rect x={x + 12} y={y - 44} width={34} height={40} rx={8} fill={pal.bloom[(i + row) % 3]} opacity={0.7} />
                    </g>
                  ) : (
                    <path key={i} d={`M${x} ${y} C${x} ${y - 40} ${x + 60} ${y - 40} ${x + 60} ${y} Z`} fill={n ? '#7d5e46' : '#c98d5a'} />
                  );
                })}
                <rect x={968} y={y} width={484} height={14} rx={3} fill={pal.wood} />
              </g>
            ))}
            {/* a bowl of flour and a rolling pin on the side table */}
            <rect x={150} y={610} width={300} height={16} rx={6} fill={pal.wood} />
            <rect x={170} y={622} width={14} height={GROUND - 622} fill={pal.woodDark} />
            <rect x={416} y={622} width={14} height={GROUND - 622} fill={pal.woodDark} />
            <path d="M200 610 C200 570 300 570 300 610 Z" fill={pal.trim} />
            <rect x={320} y={594} width={100} height={14} rx={7} fill={pal.wood} />
          </>
        ),
        near: (
          <>
            <Floor pal={pal} rug={n ? '#56484e' : '#dcc7ab'} />
            <LightShaft pal={pal} id={id} from={[180, 440, 530]} to={[400, 900, H]} />
          </>
        ),
        fg: (
          <>
            {/* a garland of dried flowers along the top */}
            <path d="M-40 40 C300 140 600 120 900 60 C1200 0 1400 60 1660 30" stroke={pal.woodDark} strokeWidth={3} fill="none" />
            {Array.from({ length: 14 }, (_, i) => {
              const t = i / 13;
              const x = -40 + t * 1700;
              const y = 40 + Math.sin(t * Math.PI * 1.8) * 60 + 30;
              return (
                <g key={i} className="fx-swing" style={{ transformOrigin: `${x}px ${y - 20}px`, animationDelay: `${-i * 0.5}s` }}>
                  <path d={`M${x} ${y - 20} V${y + 20}`} stroke={pal.mid} strokeWidth={4} />
                  <circle cx={x} cy={y + 24} r={10} fill={pal.bloom[i % 3]} />
                </g>
              );
            })}
          </>
        ),
      };
    case 'parlour':
      return {
        sky: <Wall pal={pal} id={id} pattern="sprig" />,
        far: (
          <>
            <WindowView pal={pal} id={id} x={170} y={170} w={260} h={330} />
            <Frame x={480} y={470} w={70} h={90} pal={pal} art={pal.far2} />
          </>
        ),
        mid: (
          <>
            {/* fireplace */}
            <g>
              <rect x={1020} y={420} width={420} height={GROUND - 420} rx={6} fill={pal.trim} />
              <rect x={1000} y={400} width={460} height={30} rx={8} fill={pal.wood} />
              <path d={`M1090 ${GROUND} V540 C1090 490 1370 490 1370 540 V${GROUND} Z`} fill={n ? '#1f1a22' : '#5b4a45'} />
              <g className="fx-flicker">
                <path d={`M1180 ${GROUND - 20} C1170 ${GROUND - 80} 1210 ${GROUND - 100} 1200 ${GROUND - 150} C1240 ${GROUND - 110} 1250 ${GROUND - 70} 1240 ${GROUND - 20} Z`} fill="#e99a5c" />
                <path d={`M1230 ${GROUND - 20} C1220 ${GROUND - 70} 1260 ${GROUND - 90} 1258 ${GROUND - 130} C1290 ${GROUND - 90} 1296 ${GROUND - 60} 1286 ${GROUND - 20} Z`} fill="#f2c26d" />
                <path d={`M1200 ${GROUND - 20} C1200 ${GROUND - 50} 1230 ${GROUND - 60} 1226 ${GROUND - 90} C1250 ${GROUND - 60} 1256 ${GROUND - 40} 1250 ${GROUND - 20} Z`} fill="#fbe3a3" />
              </g>
              <rect x={1150} y={GROUND - 26} width={160} height={14} rx={7} fill={pal.trunk} />
              {/* mantel things */}
              <rect x={1060} y={340} width={20} height={60} rx={4} fill={pal.trim} />
              <ellipse cx={1070} cy={334} rx={5} ry={9} fill={pal.glow} className="fx-flicker" />
              <path d="M1340 400 C1330 360 1350 340 1360 330 C1370 340 1390 360 1380 400 Z" fill={pal.fabric} />
              <path d="M1360 330 C1350 300 1370 280 1380 270 M1360 330 C1370 300 1350 280 1340 276" stroke={pal.mid} strokeWidth={4} fill="none" />
              <Frame x={1170} y={290} w={120} h={90} pal={pal} art={pal.bloom[0]} />
            </g>
            <Glow id={id} x={1230} y={GROUND - 60} r={n ? 640 : 380} color="#f2b56d" opacity={n ? 0.45 : 0.22} flicker />
            {/* floor lamp */}
            <g>
              <rect x={606} y={440} width={8} height={GROUND - 440} fill={pal.woodDark} />
              <ellipse cx={610} cy={GROUND} rx={40} ry={8} fill={pal.woodDark} />
              <path d="M560 470 L580 410 H640 L660 470 Z" fill={n ? '#e9cf98' : pal.bloom[1]} />
              {n && <Glow id={id} x={610} y={480} r={320} color={pal.glow} opacity={0.4} />}
            </g>
          </>
        ),
        near: (
          <>
            <Floor pal={pal} rug={n ? '#5a4652' : '#d6b9a8'} />
            <LightShaft pal={pal} id={id} from={[180, 420, 500]} to={[360, 820, H]} />
          </>
        ),
        fg: (
          <>
            {/* the arm of a reading chair in the corner */}
            <path d="M-40 1080 V820 C-40 760 40 740 110 760 C180 780 200 840 190 900 L170 1080 Z" fill={n ? '#4a3f4a' : '#b9a08f'} />
            <path d="M-40 820 C-30 770 40 760 100 772" stroke="#fff" strokeOpacity={0.14} strokeWidth={10} fill="none" strokeLinecap="round" />
          </>
        ),
      };
  }
}

/** Haze that settles over the far layers, plus a paper grain over everything. */
function Atmosphere({ pal }: { pal: ScenePalette }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        background: pal.night
          ? 'radial-gradient(120% 70% at 50% 110%, transparent 40%, rgba(10,12,24,.35) 100%)'
          : 'radial-gradient(120% 70% at 50% 110%, transparent 50%, rgba(80,70,50,.10) 100%)',
      }}
    />
  );
}

export function SceneBack({ place, phase, className }: { place: Place; phase: DayPhase; className?: string }) {
  const id = useId().replace(/:/g, '');
  const pal = PALETTES[phase];
  const L = compose(place, pal, id);
  const indoor = place === 'study' || place === 'kitchen' || place === 'bakery' || place === 'parlour';
  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)} aria-hidden>
      <Layer d={indoor ? 8 : 0}>{L.sky}</Layer>
      {!indoor && (
        <Layer d={10}>
          <Clouds pal={pal} seed={place.length * 7} n={place === 'lake' || place === 'overlook' ? 3 : 4} />
        </Layer>
      )}
      <Layer d={indoor ? 12 : 8}>{L.far}</Layer>
      <Layer d={indoor ? 20 : 18}>{L.mid}</Layer>
      <Layer d={30}>{L.near}</Layer>
      {!indoor && !pal.night && <CloudShadows />}
      <Atmosphere pal={pal} />
    </div>
  );
}

export function SceneFront({ place, phase }: { place: Place; phase: DayPhase }) {
  const id = useId().replace(/:/g, '');
  const pal = PALETTES[phase];
  const L = compose(place, pal, id);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <Layer d={64}>{L.fg}</Layer>
      <div className="sl-grain absolute inset-0" />
    </div>
  );
}

/** A still, tiny version for the activity picker. */
export function SceneThumb({ place, phase }: { place: Place; phase: DayPhase }) {
  const id = useId().replace(/:/g, '');
  const pal = PALETTES[phase];
  const L = compose(place, pal, id);
  return (
    <svg viewBox={`200 250 1200 750`} preserveAspectRatio="xMidYMid slice" className="fx-still h-full w-full" aria-hidden>
      {L.sky}
      {L.far}
      {L.mid}
      {L.near}
      {L.fg}
    </svg>
  );
}
