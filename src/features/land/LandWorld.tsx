/**
 * The world around My Land: a full-screen, layered, living landscape.
 *
 *   sky        WebGL (LandSky): light, sun / moon, stars, drifting cloud decks, overcast
 *   far        two mountain ranges dissolving into atmospheric haze, ridges lit on the sun side
 *   lake       a quiet sliver of water catching the sky
 *   forest     layered tree lines (a few crowns sway)
 *   hills      rolling meadows leading the eye to the island
 *   clouds     organic cumulus that drift slowly and part around the pointer
 *   stage      the player's island (children) — the focal point, never moved by parallax
 *   fore       out-of-focus grass and flowers anchored to the screen corners; they bend as
 *              the pointer passes and frame the island
 *   ambient    birds, butterflies, pollen by day, fireflies by night, rain
 *
 * Motion: one damped-spring pointer field (shared with the landing page) drives parallax
 * (data-fx="layer"), clouds (repel), flowers (bend) and characters' eyes (look at the
 * cursor). A GSAP timeline choreographs the entrance back-to-front. Reduced motion or the
 * lightweight setting turns all of it off and keeps a still, fully composed illustration.
 *
 * Everything is procedural SVG in StudyLand's own style (no third-party art).
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { createField } from '@/pages/public/landing/field';
import type { DayPhase } from '@/world/daynight';
import { cn } from '@/lib/utils';
import { HAZE, LandSky, type LandWeather } from './LandSky';

/* ───────── palette per time of day ───────── */
interface Pal {
  mtn: string;
  mtnLit: string;
  snow: string;
  forest: string;
  forestLit: string;
  hill: string;
  hillLit: string;
  near: string;
  nearLit: string;
  fg: string;
  fgLit: string;
  flowers: string[];
  cloud: string;
  cloudShade: string;
  water: string;
}
const PAL: Record<DayPhase, Pal> = {
  morning: { mtn: '#a3a7b0', mtnLit: '#dccdb9', snow: '#f6eee2', forest: '#77897a', forestLit: '#a5a98a', hill: '#a2ae8a', hillLit: '#c9c79f', near: '#8fa47b', nearLit: '#b3bb8d', fg: '#61795a', fgLit: '#89986b', flowers: ['#f4e7d6', '#e8b9a8', '#e9d29a'], cloud: '#fbf1e4', cloudShade: '#e4d3c4', water: '#c9d6d6' },
  afternoon: { mtn: '#90a3ad', mtnLit: '#b8c6c6', snow: '#f3f5f2', forest: '#6c8a77', forestLit: '#8ea78c', hill: '#97ad85', hillLit: '#b4c49b', near: '#86a275', nearLit: '#a6bb89', fg: '#5c7a58', fgLit: '#7b986b', flowers: ['#f6f1e6', '#e2aaa3', '#ecd598'], cloud: '#ffffff', cloudShade: '#dfe6ea', water: '#b9cfd5' },
  sunset: { mtn: '#8a7e95', mtnLit: '#d49e8c', snow: '#f8d9c6', forest: '#6b6b70', forestLit: '#a48474', hill: '#8e8d72', hillLit: '#c69e7f', near: '#7b8264', nearLit: '#ac9873', fg: '#535b4a', fgLit: '#787157', flowers: ['#f2d8c8', '#d98f84', '#e6bf87'], cloud: '#f8cdb3', cloudShade: '#c99d9a', water: '#d7b4a6' },
  night: { mtn: '#2d3856', mtnLit: '#425079', snow: '#8d9bbd', forest: '#222d46', forestLit: '#303d5b', hill: '#2b394a', hillLit: '#394a5a', near: '#283842', nearLit: '#364851', fg: '#1c292d', fgLit: '#2a3a3c', flowers: ['#aab4cf', '#8a8fb0', '#b9b4a0'], cloud: '#66718f', cloudShade: '#4a5574', water: '#34446a' },
};

/* ───────── deterministic helpers ───────── */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth closed band from a list of ridge points down to the bottom of the stage. */
function smooth(pts: Array<[number, number]>, bottom = 1000) {
  let d = `M${pts[0][0]} ${bottom} L${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${(x1 + (x2 - x0) / 6).toFixed(1)} ${(y1 + (y2 - y0) / 6).toFixed(1)} ${(x2 - (x3 - x1) / 6).toFixed(1)} ${(y2 - (y3 - y1) / 6).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return `${d} L${pts[pts.length - 1][0]} ${bottom} Z`;
}
const fill = (c: string): CSSProperties => ({ fill: c, transition: 'fill 1.6s ease' });

/* ───────── mountains ───────── */
interface Peak {
  x: number;
  y: number;
  w: number;
}
function peaks(seed: number, base: number, n: number, hMin: number, hMax: number): Peak[] {
  const r = rng(seed);
  const out: Peak[] = [];
  let x = -260;
  for (let i = 0; i < n; i++) {
    const w = 260 + r() * 260;
    out.push({ x: x + w / 2, y: base - (hMin + r() * (hMax - hMin)), w });
    x += w * (0.55 + r() * 0.25);
  }
  return out;
}
function Range({ ps, base, col, lit, snow, sunLeft, haze, hazeAmt }: { ps: Peak[]; base: number; col: string; lit: string; snow?: string; sunLeft: boolean; haze: string; hazeAmt: number }) {
  const body = useMemo(() => {
    const pts: Array<[number, number]> = [[-300, base]];
    ps.forEach((p) => {
      pts.push([p.x - p.w * 0.32, base - (base - p.y) * 0.45]);
      pts.push([p.x, p.y]);
      pts.push([p.x + p.w * 0.3, base - (base - p.y) * 0.5]);
    });
    pts.push([1900, base]);
    return smooth(pts);
  }, [ps, base]);
  return (
    <g>
      <path d={body} style={fill(col)} />
      {/* sunlit facets: one soft plane per peak, on the side the light comes from */}
      {ps.map((p, i) => {
        const s = sunLeft ? -1 : 1;
        const fx = p.x + s * p.w * 0.36;
        return <path key={i} d={`M${p.x} ${p.y} Q${p.x + s * p.w * 0.12} ${p.y + (base - p.y) * 0.45} ${fx} ${base + 40} L${p.x + s * p.w * 0.04} ${base + 40} Q${p.x - s * 8} ${p.y + (base - p.y) * 0.5} ${p.x} ${p.y}Z`} style={{ ...fill(lit), opacity: 0.55 }} />;
      })}
      {snow &&
        ps
          .filter((p) => base - p.y > 150)
          .map((p, i) => (
            <path key={`s${i}`} d={`M${p.x} ${p.y} q${-p.w * 0.07} ${24} ${-p.w * 0.11} ${38} q${p.w * 0.04} ${-6} ${p.w * 0.06} ${4} q${p.w * 0.03} ${-12} ${p.w * 0.07} ${-2} q${p.w * 0.02} ${-14} ${-p.w * 0.02} ${-40}Z`} style={{ ...fill(snow), opacity: 0.85 }} />
          ))}
      {/* atmospheric haze: distance melts into the horizon colour */}
      <path d={body} style={{ ...fill(haze), opacity: hazeAmt }} />
    </g>
  );
}

/* ───────── trees ───────── */
function Pine({ x, y, s, c, lit }: { x: number; y: number; s: number; c: string; lit: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -62 C5 -46 12 -30 20 -6 Q0 0 -20 -6 C-12 -30 -5 -46 0 -62Z" style={fill(c)} />
      <path d="M0 -62 C-5 -46 -12 -30 -20 -6 Q-9 -3 -2 -4 C-3 -26 -2 -44 0 -62Z" style={{ ...fill(lit), opacity: 0.7 }} />
    </g>
  );
}
function Crown({ x, y, s, c, lit, sway }: { x: number; y: number; s: number; c: string; lit: string; sway?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={sway ? 'w-sway' : undefined} style={sway ? { animationDuration: `${6 + sway}s`, animationDelay: `${-sway}s` } : undefined}>
        <path d="M-26 -16 C-30 -40 -12 -56 2 -52 C20 -60 34 -38 26 -18 C30 -4 -22 -2 -26 -16Z" style={fill(c)} />
        <path d="M-22 -24 C-24 -40 -10 -50 2 -48 C-8 -42 -12 -32 -10 -20Z" style={{ ...fill(lit), opacity: 0.75 }} />
      </g>
    </g>
  );
}
function TreeLine({ seed, y0, n, p, scale, sunLeft, swayEvery = 0 }: { seed: number; y0: number; n: number; p: Pal; scale: number; sunLeft: boolean; swayEvery?: number }) {
  const trees = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => ({ x: -200 + (i / n) * 2000 + r() * 40, y: y0 + r() * 18, s: scale * (0.75 + r() * 0.5), pine: r() < 0.55, i }));
  }, [seed, y0, n, scale]);
  return (
    <g transform={sunLeft ? undefined : 'translate(0 0)'}>
      {trees.map((t) =>
        t.pine ? (
          <Pine key={t.i} x={t.x} y={t.y} s={t.s} c={p.forest} lit={p.forestLit} />
        ) : (
          <Crown key={t.i} x={t.x} y={t.y} s={t.s} c={p.forest} lit={p.forestLit} sway={swayEvery && t.i % swayEvery === 0 ? (t.i % 5) + 1 : undefined} />
        ),
      )}
    </g>
  );
}

/* ───────── clouds ───────── */
/** An organic cumulus built from overlapping lobes: shade first, light on top. */
function Cumulus({ w, p, seed }: { w: number; p: Pal; seed: number }) {
  const lobes = useMemo(() => {
    const r = rng(seed);
    const n = 5 + Math.floor(r() * 3);
    return Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const rad = w * (0.13 + Math.sin(t * Math.PI) * 0.12 + r() * 0.04);
      return { cx: (t - 0.5) * w * 0.82, cy: -rad * 0.55 - Math.sin(t * Math.PI) * w * 0.06, r: rad };
    });
  }, [w, seed]);
  return (
    <g>
      <ellipse cx={0} cy={2} rx={w * 0.5} ry={w * 0.07} style={fill(p.cloudShade)} />
      {lobes.map((l, i) => (
        <circle key={`s${i}`} cx={l.cx} cy={l.cy + l.r * 0.16} r={l.r} style={fill(p.cloudShade)} />
      ))}
      {lobes.map((l, i) => (
        <circle key={`l${i}`} cx={l.cx - l.r * 0.06} cy={l.cy} r={l.r * 0.92} style={fill(p.cloud)} />
      ))}
    </g>
  );
}
const CLOUDS = [
  { x: 180, y: 190, w: 260, d: 140, seed: 3, depth: 0.25 },
  { x: 1240, y: 150, w: 320, d: 170, seed: 7, depth: 0.2 },
  { x: 760, y: 300, w: 180, d: 120, seed: 11, depth: 0.35 },
  { x: 1480, y: 340, w: 200, d: 150, seed: 19, depth: 0.3 },
];

/* ───────── foreground ───────── */
function Stem({ x, h, lean, p, bloom, i }: { x: number; h: number; lean: number; p: Pal; bloom?: string; i: number }) {
  return (
    <g data-fx="bend" data-r="220" data-depth="1" style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
      <path d={`M${x} 300 Q${x + lean * 0.4} ${300 - h * 0.6} ${x + lean} ${300 - h}`} stroke={p.fg} strokeWidth={3} fill="none" strokeLinecap="round" style={{ transition: 'stroke 1.6s' }} />
      <path d={`M${x + lean * 0.3} ${300 - h * 0.45} q${-16} ${-6} ${-22} ${-24} q${14} ${2} ${22} ${18}`} style={fill(i % 2 ? p.fgLit : p.fg)} />
      {bloom && (
        <g transform={`translate(${x + lean} ${300 - h})`}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={0} cy={-7} rx={4.6} ry={7} transform={`rotate(${a})`} style={fill(bloom)} />
          ))}
          <circle r={4} style={fill('#e3b65c')} />
        </g>
      )}
    </g>
  );
}
function Blades({ p, flip }: { p: Pal; flip?: boolean }) {
  const blades = useMemo(() => {
    const r = rng(flip ? 41 : 29);
    return Array.from({ length: 26 }, (_, i) => ({ x: i * 15 + r() * 10, h: 60 + r() * 110, lean: (r() - 0.35) * 50, lit: r() < 0.4 }));
  }, [flip]);
  return (
    <>
      {blades.map((b, i) => (
        <path key={i} d={`M${b.x - 5} 300 Q${b.x + b.lean * 0.3} ${300 - b.h * 0.6} ${b.x + b.lean} ${300 - b.h} Q${b.x + b.lean * 0.2 + 4} ${300 - b.h * 0.5} ${b.x + 6} 300Z`} style={fill(b.lit ? p.fgLit : p.fg)} />
      ))}
    </>
  );
}
function Foreground({ p, side }: { p: Pal; side: 'l' | 'r' }) {
  const flip = side === 'r';
  return (
    <div className={cn('lw-fg pointer-events-none absolute bottom-0 w-[min(36vw,460px)]', flip ? '-right-6' : '-left-6')} data-fx="layer" data-depth="1.3" aria-hidden>
      <svg viewBox="0 0 400 300" className="block h-auto w-full overflow-visible" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
        <ellipse cx={150} cy={318} rx={260} ry={70} style={fill(p.fg)} />
        <Blades p={p} flip={flip} />
        {[
          [70, 150, 18, p.flowers[0]],
          [130, 110, -12, p.flowers[1]],
          [190, 170, 22, undefined],
          [240, 90, 8, p.flowers[2]],
          [40, 95, -6, undefined],
        ].map(([x, h, lean, bloom], i) => (
          <Stem key={i} i={i} x={x as number} h={h as number} lean={lean as number} p={p} bloom={bloom as string | undefined} />
        ))}
      </svg>
    </div>
  );
}

/* ───────── ambient life ───────── */
function Birds() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[12%] h-24 overflow-hidden" aria-hidden>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="-12 -6 24 10" className="lw-bird absolute left-0 w-5" style={{ top: `${i * 18 + (i % 2) * 6}px`, animationDelay: `${-i * 2.4 - 6}s`, animationDuration: `${46 + i * 6}s` }}>
          <path d="M-10 0 Q-5 -5 0 0 Q5 -5 10 0" fill="none" stroke="#4b5a63" strokeWidth={1.4} strokeLinecap="round" className="lw-flap" style={{ animationDelay: `${-i * 0.2}s` }} />
        </svg>
      ))}
    </div>
  );
}
function Butterflies({ colors }: { colors: string[] }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {colors.map((c, i) => (
        <div key={i} className={cn('absolute', i ? 'w-fly-b' : 'w-fly-a')} style={{ left: i ? '78%' : '14%', bottom: i ? '20%' : '24%', animationDuration: `${18 + i * 5}s` }}>
          <svg viewBox="-10 -8 20 16" className="w-4">
            <g className="w-flutter">
              <path d="M0 0 C-6 -9 -10 -3 -8 1 C-10 5 -4 7 0 1Z M0 0 C6 -9 10 -3 8 1 C10 5 4 7 0 1Z" fill={c} />
            </g>
            <ellipse rx={0.9} ry={3.4} fill="#3a3a36" />
          </svg>
        </div>
      ))}
    </div>
  );
}
function Motes({ night }: { night: boolean }) {
  const motes = useMemo(() => {
    const r = rng(night ? 5 : 9);
    return Array.from({ length: night ? 22 : 16 }, () => ({ x: r() * 100, y: 35 + r() * 60, d: 5 + r() * 7, delay: -r() * 8, s: night ? 2.4 + r() * 1.6 : 1.6 + r() * 1.6 }));
  }, [night]);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {motes.map((m, i) => (
        <span
          key={i}
          className="w-firefly absolute rounded-full"
          style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.s, height: m.s, animationDuration: `${m.d}s`, animationDelay: `${m.delay}s`, background: night ? '#f4e6a6' : '#fffaf0', boxShadow: night ? '0 0 8px 2px rgba(244,230,166,.55)' : '0 0 4px rgba(255,250,240,.8)', opacity: night ? 0.9 : 0.6 }}
        />
      ))}
    </div>
  );
}
export function Rain() {
  return (
    <div className="lw-rain pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 80 }, (_, i) => (
        <span key={i} className="absolute block w-px bg-gradient-to-b from-transparent to-[#e8eef2]/70" style={{ left: `${(i * 37) % 100}%`, top: `${-20 + ((i * 53) % 100)}%`, height: 18 + (i % 4) * 6, animationDuration: `${0.6 + (i % 5) * 0.08}s`, animationDelay: `${-(i % 11) * 0.13}s` }} />
      ))}
    </div>
  );
}

/* ───────── the world ───────── */
export interface LandWorldProps {
  phase: DayPhase;
  weather: LandWeather;
  /** reduced motion or the lightweight setting: a still, composed illustration */
  still: boolean;
  children: ReactNode;
  className?: string;
}

const Backdrop = memo(function Backdrop({ phase }: { phase: DayPhase }) {
  const p = PAL[phase];
  const haze = HAZE[phase];
  const sunLeft = phase === 'morning';
  const far = useMemo(() => peaks(4, 540, 9, 130, 260), []);
  const near = useMemo(() => peaks(12, 600, 10, 60, 150), []);
  return (
    <>
      <Layer depth={0.15}>
        <Range ps={far} base={560} col={p.mtn} lit={p.mtnLit} snow={p.snow} sunLeft={sunLeft} haze={haze} hazeAmt={0.42} />
      </Layer>
      <Layer depth={0.25}>
        <Range ps={near} base={620} col={p.mtn} lit={p.mtnLit} sunLeft={sunLeft} haze={haze} hazeAmt={0.22} />
        {/* lake: a strip of sky between the ranges, with a few glints */}
        <path d="M-100 632 C300 618 700 640 1000 628 C1300 616 1600 634 1800 626 L1800 668 L-100 668Z" style={fill(p.water)} />
        {[220, 520, 980, 1330].map((x, i) => (
          <path key={i} d={`M${x} ${640 + (i % 2) * 8} h${40 + i * 6}`} stroke="#ffffff" strokeOpacity={phase === 'night' ? 0.18 : 0.45} strokeWidth={1.4} strokeLinecap="round" className="w-shimmer" style={{ animationDelay: `${-i}s` }} />
        ))}
      </Layer>
      <Layer depth={0.4}>
        <path d={smooth([[-200, 660], [200, 642], [520, 664], [900, 640], [1250, 660], [1600, 646], [1900, 658]])} style={fill(p.forest)} />
        <TreeLine seed={21} y0={660} n={64} p={p} scale={0.55} sunLeft={sunLeft} />
        <path d={smooth([[-200, 700], [180, 680], [600, 708], [980, 684], [1340, 702], [1900, 690]])} style={{ ...fill(haze), opacity: 0.16 }} />
      </Layer>
      <Layer depth={0.6}>
        <path d={smooth([[-200, 760], [160, 720], [560, 748], [980, 716], [1380, 744], [1900, 724]])} style={fill(p.hill)} />
        <path d={smooth([[-200, 770], [160, 732], [420, 744]], 790)} style={{ ...fill(p.hillLit), opacity: 0.7 }} />
        <TreeLine seed={33} y0={736} n={22} p={{ ...p, forest: p.near, forestLit: p.nearLit }} scale={0.9} sunLeft={sunLeft} swayEvery={4} />
        <path d={smooth([[-200, 840], [240, 796], [700, 826], [1100, 800], [1500, 828], [1900, 806]])} style={fill(p.near)} />
        <path d={smooth([[1100, 812], [1500, 836], [1900, 816]], 860)} style={{ ...fill(p.nearLit), opacity: 0.6 }} />
      </Layer>
    </>
  );
});

/**
 * One parallax plane. Each plane is its own SVG in its own composited layer, so the pointer
 * parallax and the entrance only move GPU layers instead of re-rasterising one huge SVG.
 * The planes overscan the screen a little so parallax never reveals an edge.
 */
function Layer({ depth, children }: { depth: number; children: ReactNode }) {
  return (
    <div className="lw-l absolute -inset-[3%] will-change-transform" data-fx="layer" data-depth={depth} aria-hidden>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        {children}
      </svg>
    </div>
  );
}

export function LandWorld({ phase, weather, still, children, className }: LandWorldProps) {
  const root = useRef<HTMLDivElement>(null);
  const p = PAL[phase];
  const night = phase === 'night';

  // pointer field: parallax, cloud repel, flower bend, eyes that follow the cursor
  useEffect(() => {
    if (still || !root.current) return;
    const f = createField(root.current);
    return () => f.destroy();
  }, [still]);

  // entrance choreography: back to front, the island floats up last
  useLayoutEffect(() => {
    if (still || !root.current) return;
    // a context reverts every inline style on cleanup, so StrictMode's double run starts clean
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('.lw-l', { y: 60, opacity: 0, duration: 1.4, stagger: 0.12 }, 0)
        .from('.lw-cloud > div', { y: 30, opacity: 0, duration: 1.6, stagger: 0.1 }, 0.2)
        .from('.lw-stage', { y: 70, opacity: 0, duration: 1.5, ease: 'expo.out' }, 0.35)
        .from('.lw-fg svg', { y: 120, duration: 1.2, stagger: 0.08 }, 0.5);
    }, root);
    return () => ctx.revert();
  }, [still]);

  return (
    <div ref={root} className={cn('lw-root absolute inset-0 overflow-hidden', weather === 'rain' && 'lw-wet', still && 'lw-still', className)}>
      <LandSky phase={phase} weather={weather} still={still} />
      <div className="lw-scenery absolute inset-0">
        <Backdrop phase={phase} />
        {!night && !still && weather === 'clear' && <Birds />}
        {/* illustrated cumulus, each its own drift tempo and pointer spring */}
        {CLOUDS.map((c, i) => (
          <div key={i} className="lw-cloud pointer-events-none absolute" style={{ left: `${(c.x / 1600) * 100}%`, top: `${(c.y / 900) * 100}%`, animationDuration: `${c.d}s`, animationDelay: `${-i * 23}s`, opacity: night ? 0.7 : 1, transition: 'opacity 1.6s' }}>
            <div data-fx="repel" data-r="260" data-depth={c.depth * 3}>
              <svg viewBox={`${-c.w * 0.55} ${-c.w * 0.45} ${c.w * 1.1} ${c.w * 0.5}`} style={{ width: c.w * 0.9 }} className="block overflow-visible" aria-hidden>
                <Cumulus w={c.w} p={p} seed={c.seed} />
              </svg>
            </div>
          </div>
        ))}
      </div>
      {/* the island: the one focal point */}
      <div className="lw-stage absolute inset-0 will-change-transform">{children}</div>
      <div className="lw-scenery pointer-events-none absolute inset-0">
        {!still && <Motes night={night} />}
        {!night && !still && weather === 'clear' && <Butterflies colors={[p.flowers[1], p.flowers[2]]} />}
        <Foreground p={p} side="l" />
        <Foreground p={p} side="r" />
        {weather === 'rain' && !still && <Rain />}
      </div>
    </div>
  );
}
