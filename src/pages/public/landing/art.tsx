/**
 * StudyLand landing — environment art kit.
 *
 * Follows the mascot art direction (src/world/mascots.tsx): flat soft fills,
 * one lighter highlight and one shade per form, light from the upper left,
 * no dark outlines. Colour is deliberately *vivid*: saturated greens, true sky
 * blue, golden yellow, with coral / pink / lavender only as accents.
 *
 * Every piece is an SVG <g> whose origin is where it touches the ground, so
 * scenes place things by their footing. Interactive pieces carry `data-fx`
 * (see field.ts); ambient loops use the `.lw-*` classes in landing.css.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Avatar, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind, type Mood, type Pose } from '@/assets/characters';
import { Llama, Panda, type LlamaMood, type PandaMood } from '@/world/mascots';
import { spriteMeta, spriteUrl, type SpriteName } from '@/assets/sprites';

export const PAL = {
  skyHaze: '#dde8ec',
  farHill: '#bfcfae',
  farHillShade: '#b0c2a0',
  midHill: '#a8bf98',
  midHillShade: '#98b089',
  nearHill: '#8daa7f',
  nearHillShade: '#7d9a70',
  grassLight: '#d2dfc3',
  deep: '#5f7f5a',
  path: '#efe4ca',
  pathEdge: '#dccca7',
  water: '#94bccb',
  waterLight: '#c9dfe6',
  waterDeep: '#729fb2',
  cream: '#faf5ea',
  gold: '#ecc877',
  goldDeep: '#d2a656',
  coral: '#d78a75',
  pink: '#e3b6c1',
  lavender: '#bdb3da',
  wood: '#a9765a',
  woodLight: '#c79878',
  woodDeep: '#80553d',
  ink: '#303832',
  trunk: '#8d6650',
};

/* ───────── terrain ───────── */

export type Wave = [amp: number, period: number, phase: number];
export const ridgeY = (base: number, waves: Wave[], x: number) => waves.reduce((y, [a, p, ph]) => y + a * Math.sin(x / p + ph), base);

/** Smooth ridge from x0..x1 filled down to `bottom` (Catmull-Rom → Bézier). */
export function ridge(base: number, waves: Wave[], x0 = -500, x1 = 2100, bottom = 1100, step = 50) {
  const pts: Array<[number, number]> = [];
  for (let x = x0 - step; x <= x1 + step * 2.01; x += step) pts.push([x, ridgeY(base, waves, x)]);
  let d = `M${pts[1][0]} ${pts[1][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1].toFixed(1)}`;
  }
  return `${d} L${x1 + 100} ${bottom} L${x0 - 100} ${bottom} Z`;
}

/** A hill band with a sunlit lip and a shaded underside. */
export function HillBand({ base, waves, fill, shade, lip, className, style }: { base: number; waves: Wave[]; fill: string; shade: string; lip?: string; className?: string; style?: CSSProperties }) {
  return (
    <g className={className} style={style}>
      <path d={ridge(base, waves)} fill={fill} />
      <path d={ridge(base + 46, waves.map(([a, p, ph]) => [a * 0.8, p, ph + 0.4] as Wave))} fill={shade} opacity={0.55} />
      {lip && <path d={ridge(base, waves)} fill="none" stroke={lip} strokeWidth={5} opacity={0.65} />}
    </g>
  );
}

/* ───────── vegetation ───────── */

type TreeKind = 'round' | 'tall' | 'blossom' | 'fruit' | 'pine';
const TREE: Record<TreeKind, { a: string; b: string; c: string }> = {
  round: { a: '#7f9f72', b: '#9db78f', c: '#6a8a5f' },
  tall: { a: '#6f9470', b: '#8eae8c', c: '#5b7f5d' },
  blossom: { a: '#e2b3bd', b: '#efcfd5', c: '#cf96a3' },
  fruit: { a: '#7c9d6d', b: '#9cb88d', c: '#66875a' },
  pine: { a: '#5e866a', b: '#7a9f84', c: '#4b7058' },
};

/** Rounded storybook tree. Canopy sways (CSS) and bends from the pointer (field). */
export function Tree({ x, y, s = 1, kind = 'round', delay = 0, fx = true }: { x: number; y: number; s?: number; kind?: TreeKind; delay?: number; fx?: boolean }) {
  const t = TREE[kind];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={4} cy={2} rx={46} ry={9} fill="#2f6b2a" opacity={0.16} />
      <g data-fx={fx ? 'bend' : undefined} data-depth={0.35} data-r={220}>
        <g className="lw-sway" style={{ animationDelay: `${-delay}s` }}>
          <path d="M-7 0 C-6 -30 -8 -52 -3 -74 L5 -74 C8 -50 6 -28 8 0 Z" fill={PAL.trunk} />
          <path d="M1 -40 q10 -8 16 -20" stroke={PAL.trunk} strokeWidth={5} strokeLinecap="round" fill="none" />
          {kind === 'pine' ? (
            <>
              <path d="M0 -150 L40 -78 Q0 -66 -40 -78 Z" fill={t.a} />
              <path d="M0 -122 L50 -40 Q0 -26 -50 -40 Z" fill={t.a} />
              <path d="M0 -150 L-40 -78 Q-20 -74 -6 -76 Z M0 -122 L-50 -40 Q-28 -34 -10 -34 Z" fill={t.b} opacity={0.7} />
              <path d="M0 -122 L50 -40 Q30 -32 14 -32 Z" fill={t.c} opacity={0.6} />
            </>
          ) : kind === 'tall' ? (
            <>
              <ellipse cx={0} cy={-104} rx={34} ry={66} fill={t.a} />
              <ellipse cx={-10} cy={-124} rx={18} ry={36} fill={t.b} opacity={0.8} />
              <path d="M30 -110 a34 66 0 0 1 -34 72 a40 70 0 0 0 34 -72z" fill={t.c} opacity={0.55} />
            </>
          ) : (
            <>
              <circle cx={-26} cy={-82} r={34} fill={t.a} />
              <circle cx={24} cy={-86} r={36} fill={t.a} />
              <circle cx={0} cy={-112} r={40} fill={t.a} />
              <circle cx={-12} cy={-122} r={22} fill={t.b} opacity={0.85} />
              <circle cx={-34} cy={-90} r={14} fill={t.b} opacity={0.7} />
              <path d="M58 -84 a36 36 0 0 1 -66 22 a70 40 0 0 0 66 -22z" fill={t.c} opacity={0.5} />
              {kind === 'fruit' && [[-20, -96], [18, -104], [30, -80], [-2, -84], [-36, -74]].map(([fx2, fy], i) => <circle key={i} cx={fx2} cy={fy} r={5.5} fill={i % 2 ? PAL.coral : PAL.gold} />)}
              {kind === 'blossom' && [[-20, -100], [16, -118], [32, -90], [-4, -80], [-40, -84], [8, -140]].map(([fx2, fy], i) => <circle key={i} cx={fx2} cy={fy} r={4} fill="#fff" opacity={0.9} />)}
            </>
          )}
        </g>
      </g>
    </g>
  );
}

export function Bush({ x, y, s = 1, tone = PAL.nearHill, flowers }: { x: number; y: number; s?: number; tone?: string; flowers?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-fx="nudge" data-r={110}>
        <path d="M-44 0 a22 22 0 0 1 10 -30 a26 26 0 0 1 44 -10 a22 22 0 0 1 34 22 a14 14 0 0 1 0 18z" fill={tone} />
        <path d="M-30 -26 a20 20 0 0 1 30 -12" stroke="#fff" strokeOpacity={0.35} strokeWidth={6} strokeLinecap="round" fill="none" />
        <path d="M-44 0 h88 a10 10 0 0 0 -2 -10 q-40 10 -84 2z" fill="#000" opacity={0.1} />
        {flowers && [[-22, -24], [4, -34], [24, -18], [-6, -14]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={4.5} fill={flowers} />)}
      </g>
    </g>
  );
}

type FlowerKind = 'daisy' | 'tulip' | 'bell' | 'puff';
/** A single flower on a stem; bends away from the pointer like Ponpon's balloons collide. */
export function Flower({ x, y, s = 1, color = PAL.pink, kind = 'daisy', bloom, className }: { x: number; y: number; s?: number; color?: string; kind?: FlowerKind; bloom?: string; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <g data-fx="bend" data-r={120} data-depth={1.4}>
        <path d="M0 0 C1 -12 -2 -22 0 -34" stroke="#3f9e3a" strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <path d="M0 -12 c-8 -2 -12 -8 -12 -12 c6 0 11 4 12 12z" fill="#5cbf4a" />
        <g transform="translate(0 -36)" className={bloom}>
          {kind === 'daisy' && (
            <>
              {[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cx={0} cy={-7} rx={4.6} ry={7.5} fill={color} transform={`rotate(${r})`} />)}
              <circle r={4.6} fill={PAL.gold} />
            </>
          )}
          {kind === 'tulip' && <path d="M-8 -2 C-10 -12 -6 -18 -4 -16 L0 -10 L4 -16 C6 -18 10 -12 8 -2 Q0 4 -8 -2z" fill={color} />}
          {kind === 'bell' && <path d="M-7 2 C-8 -10 8 -10 7 2 L4 0 L1 3 L-2 0 Z" fill={color} />}
          {kind === 'puff' && (
            <>
              <circle r={8} fill={color} />
              <circle cx={-2.5} cy={-2.5} r={3.4} fill="#fff" opacity={0.45} />
            </>
          )}
        </g>
      </g>
    </g>
  );
}

/** Tuft of grass blades. */
export function Tuft({ x, y, s = 1, c = PAL.deep }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-fx="bend" data-r={100} data-depth={1.2}>
        <path d="M-8 0 Q-10 -12 -14 -18 Q-4 -10 -2 0 Z M-2 0 Q0 -18 2 -24 Q4 -12 4 0 Z M3 0 Q8 -10 14 -14 Q8 -4 8 0 Z" fill={c} />
      </g>
    </g>
  );
}

/* ───────── sky creatures ───────── */

/** Puffy cumulus. Outer group drifts (CSS), inner group is pushed by the pointer. */
export function Cloud({ x, y, s = 1, drift = 60, dur = 38, delay = 0, tone = '#ffffff', className }: { x: number; y: number; s?: number; drift?: number; dur?: number; delay?: number; tone?: string; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <g className="lw-drift" style={{ '--d': `${drift}px`, animationDuration: `${dur}s`, animationDelay: `${-delay}s` } as CSSProperties}>
        <g data-fx="repel" data-r={260} data-depth={1 / s}>
          <path d="M-80 0 a30 30 0 0 1 14 -46 a40 40 0 0 1 70 -18 a34 34 0 0 1 58 18 a26 26 0 0 1 20 46 z" fill={tone} />
          <path d="M-80 0 h162 a26 26 0 0 0 4 -10 q-80 16 -170 0 a22 22 0 0 0 4 10z" fill="#d8ebf6" opacity={0.85} />
          <circle cx={-10} cy={-50} r={14} fill="#fff" opacity={0.6} />
        </g>
      </g>
    </g>
  );
}

export function Butterfly({ color = PAL.pink, x, y, path = 'a', delay = 0, s = 1 }: { color?: string; x: number; y: number; path?: 'a' | 'b'; delay?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={path === 'a' ? 'lw-fly-a' : 'lw-fly-b'} style={{ animationDelay: `${-delay}s` }}>
        <g className="lw-flutter">
          <path d="M0 0 c-8 -10 -15 -5 -12 1 c-5 5 0 10 7 5z" fill={color} />
          <path d="M0 0 c8 -10 15 -5 12 1 c5 5 0 10 -7 5z" fill={color} />
          <circle cx={-6} cy={-3} r={2} fill="#fff" opacity={0.6} />
        </g>
        <ellipse cx={0} cy={1.5} rx={1.3} ry={4.5} fill={PAL.ink} />
      </g>
    </g>
  );
}

/** Small flock crossing the sky. */
export function Birds({ y, dur = 26, delay = 0, s = 1 }: { y: number; dur?: number; delay?: number; s?: number }) {
  return (
    <g transform={`translate(0 ${y}) scale(${s})`}>
      <g className="lw-bird" style={{ animationDuration: `${dur}s`, animationDelay: `${-delay}s` }}>
        {[[0, 0], [26, 10], [-22, 14]].map(([bx, by], i) => (
          <g key={i} transform={`translate(${bx} ${by})`}>
            <path className="lw-flap" style={{ animationDelay: `${-i * 0.12}s` }} d="M-10 0 q5 -7 10 0 q5 -7 10 0" fill="none" stroke="#35505c" strokeWidth={2.4} strokeLinecap="round" />
          </g>
        ))}
      </g>
    </g>
  );
}

/* ───────── built things ───────── */

/** Sprites with the comic contour baked in (tools/sprites/outline.mjs). */
export const INK_PAD = 5;
export const inkUrl = (name: SpriteName) => spriteUrl(name).replace('/sprites/', '/sprites-ink/');

/** Pre-rendered StudyLand sprite (the in-app town art), placed by its bottom centre. */
export function Spr({ name, x, y, w, className, style, flip }: { name: SpriteName; x: number; y: number; w: number; className?: string; style?: CSSProperties; flip?: boolean }) {
  const m = spriteMeta(name);
  const h = (w * m.h) / m.w;
  // inked copy is padded by INK_PAD source pixels (sources are 2x the manifest size)
  const k = w / (m.w * 2);
  const p = INK_PAD * k;
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`} className={className} style={style}>
      <image href={inkUrl(name)} x={-w / 2 - p} y={-h - p} width={w + p * 2} height={h + p * 2} />
    </g>
  );
}

export function Flag({ x, y, s = 1, color = PAL.coral, className }: { x: number; y: number; s?: number; color?: string; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <rect x={-2} y={-86} width={4} height={86} rx={2} fill={PAL.woodDeep} />
      <circle cx={0} cy={-88} r={4} fill={PAL.gold} />
      <g className="lw-flag">
        <path d="M2 -82 C18 -88 30 -76 46 -80 L44 -56 C30 -52 18 -64 2 -58 Z" fill={color} />
        <path d="M14 -74 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1z" fill="#fff" opacity={0.9} />
      </g>
    </g>
  );
}

export function Fence({ x, y, n = 4, s = 1 }: { x: number; y: number; n?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-4} y={-26} width={n * 30 + 8} height={6} rx={3} fill={PAL.woodLight} />
      <rect x={-4} y={-14} width={n * 30 + 8} height={6} rx={3} fill={PAL.woodLight} />
      {Array.from({ length: n + 1 }).map((_, i) => (
        <path key={i} d={`M${i * 30 - 5} 0 v-30 l5 -6 l5 6 v30z`} fill={PAL.cream} />
      ))}
    </g>
  );
}

/** Street lamp; `glow` is the night light layer the town fades in. */
export function Lamp({ x, y, s = 1, glowClass }: { x: number; y: number; s?: number; glowClass?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={10} ry={3} fill="#000" opacity={0.12} />
      <rect x={-2.5} y={-70} width={5} height={70} rx={2} fill="#4d5d66" />
      <path d="M-9 -70 h18 l-3 -14 h-12z" fill="#4d5d66" />
      <rect x={-6} y={-82} width={12} height={11} rx={2} fill="#fff3c4" />
      <g className={glowClass} opacity={0}>
        <circle cx={0} cy={-76} r={34} fill="url(#lw-lampglow)" />
        <path d="M-6 -70 L-36 0 H36 L6 -70z" fill="url(#lw-cone)" />
      </g>
    </g>
  );
}

export function Coin({ x = 0, y = 0, s = 1, className }: { x?: number; y?: number; s?: number; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <circle r={13} fill={PAL.gold} />
      <circle r={13} fill="none" stroke={PAL.goldDeep} strokeWidth={2.4} />
      <circle r={8.5} fill="#ffe089" />
      <path d="M0 -6 l1.9 3.8 4.2 .6 -3 2.9 .7 4.1 -3.8 -2 -3.8 2 .7 -4.1 -3 -2.9 4.2 -.6z" fill="#fff6d6" />
      <circle cx={-5} cy={-6} r={2.4} fill="#fff" opacity={0.75} />
    </g>
  );
}

export function Sparkle({ x, y, s = 1, color = '#fff', className, style }: { x: number; y: number; s?: number; color?: string; className?: string; style?: CSSProperties }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className={className} style={style} d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10z" fill={color} />
    </g>
  );
}

/* ───────── characters (wrappers around the app's own character system) ───────── */

export const FRIENDS: Record<string, AvatarConfig> = {
  you: { ...DEFAULT_AVATAR, skin: '#f2d5c0', hair: 'wavy', hairColor: '#4a3329', outfit: 'sweater', outfitColor: '#aec7d4', accessory: 'none', expression: 'smile', bottom: 'skirt', bottomColor: '#c9b896', shoes: 'loafers', bag: 'tote', bagColor: '#e7dac2' },
  mina: { ...DEFAULT_AVATAR, skin: '#c98e66', hair: 'hijab', hairColor: '#c7a59b', outfit: 'denim', outfitColor: '#7f97ad', bottom: 'skirt', bottomColor: '#ebe3d3', shoes: 'sneakers', bag: 'backpack', bagColor: '#a87b57', expression: 'grin' },
  theo: { ...DEFAULT_AVATAR, skin: '#9c6a4b', hair: 'curtain', hairColor: '#2b2422', outfit: 'cardigan', outfitColor: '#d8cab0', bottom: 'wide', bottomColor: '#4b504c', shoes: 'loafers', glasses: 'round', expression: 'calm' },
  sana: { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'buns', hairColor: '#6b4a35', outfit: 'varsity', outfitColor: '#6e7d5c', bottom: 'wide', bottomColor: '#ebe3d3', shoes: 'sneakers', expression: 'joy' },
  kai: { ...DEFAULT_AVATAR, skin: '#e4b08a', hair: 'messy', hairColor: '#2b2422', outfit: 'hoodie', outfitColor: '#9fb39a', bottom: 'cargo', bottomColor: '#6e6a5a', shoes: 'sneakers', accessory: 'headphones', expression: 'smile' },
};

/** One of the app's avatars, placed by its feet. `look` makes it glance at the pointer. */
export function Kid({ x, y, s = 2, cfg = FRIENDS.you, pose = 'stand', facing, look = true, className, innerClass, children }: { x: number; y: number; s?: number; cfg?: AvatarConfig; pose?: Pose; facing?: 'left' | 'right'; look?: boolean; className?: string; innerClass?: string; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <ellipse cx={0} cy={1.5} rx={11} ry={2.6} fill="#1d3a20" opacity={0.16} />
      <g data-fx={look ? 'look' : undefined} data-r={600} className={innerClass}>
        <Avatar cfg={cfg} pose={pose} facing={facing} />
      </g>
      {children}
    </g>
  );
}

export function PandaG({ x, y, s = 0.5, mood = 'wave', bush = false, flip, className }: { x: number; y: number; s?: number; mood?: PandaMood; bush?: boolean; flip?: boolean; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} className={className}>
      <ellipse cx={0} cy={6} rx={70} ry={12} fill="#1d3a20" opacity={0.15} />
      <g data-fx="look" data-r={600} data-depth={0.7}>
        <Panda mood={mood} bush={bush} sparks={false} />
      </g>
    </g>
  );
}

export function LlamaG({ x, y, s = 0.5, mood = 'idle', flip, className }: { x: number; y: number; s?: number; mood?: LlamaMood; flip?: boolean; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} className={className}>
      <ellipse cx={0} cy={8} rx={80} ry={12} fill="#1d3a20" opacity={0.15} />
      <g data-fx="look" data-r={600} data-depth={0.6}>
        <Llama mood={mood} sparks={false} />
      </g>
    </g>
  );
}

/** Small companion critter from the app (cats, bunnies, …) placed by its feet. */
export function Pet({ x, y, s = 1.6, kind, mood = 'idle', flip, className }: { x: number; y: number; s?: number; kind: CompanionKind; mood?: Mood; flip?: boolean; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} className={className}>
      <ellipse cx={0} cy={3} rx={13} ry={3} fill="#1d3a20" opacity={0.16} />
      <Companion kind={kind} mood={mood} />
    </g>
  );
}

/** Gradients and filters reused by several scenes (render once per <svg>). */
export function Defs() {
  return (
    <defs>
      <radialGradient id="lw-lampglow">
        <stop offset="0" stopColor="#ffe9a8" stopOpacity={0.95} />
        <stop offset="1" stopColor="#ffe9a8" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="lw-cone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9a8" stopOpacity={0.55} />
        <stop offset="1" stopColor="#ffe9a8" stopOpacity={0} />
      </linearGradient>
      <linearGradient id="lw-river" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={PAL.waterLight} />
        <stop offset="1" stopColor={PAL.water} />
      </linearGradient>
      <radialGradient id="lw-window">
        <stop offset="0" stopColor="#ffe48a" stopOpacity={1} />
        <stop offset="0.5" stopColor="#ffb44a" stopOpacity={0.55} />
        <stop offset="1" stopColor="#ffb44a" stopOpacity={0} />
      </radialGradient>
    </defs>
  );
}
