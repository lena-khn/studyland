/**
 * StudyLand's two guides: the llama and the panda.
 *
 * They are the same companions you can adopt (src/assets/critters.tsx), drawn
 * in the slice-of-life line, placed in the frames the landing, onboarding and
 * empty states were built around. Coordinates: origin at the ground between
 * the feet, y grows downward.
 */
import type { CSSProperties } from 'react';
import { Critter } from '@/assets/critters';

export type LlamaMood = 'idle' | 'happy' | 'walk' | 'cheer';
export type PandaMood = 'wave' | 'happy' | 'peek' | 'idle';

const LINE = '#3b2f29';

/** The llama: cream fleece and its scarf (≈270 tall in this frame). */
export function Llama({ mood = 'idle', sparks = true }: { mood?: LlamaMood; sparks?: boolean }) {
  void sparks;
  return (
    <g transform="translate(6 2) scale(1.25)">
      <Critter kind="llama" mood={mood} />
    </g>
  );
}

/** Classic bush used in front of the panda (and in scenes). */
export function Bush({ x = 0, y = 0, s = 1, tone = 'deep' }: { x?: number; y?: number; s?: number; tone?: 'deep' | 'mid' }) {
  const a = tone === 'deep' ? '#6f8f66' : '#7f9e74'; // body
  const b = tone === 'deep' ? '#7d9c72' : '#8dab82'; // front lobes
  const dk = tone === 'deep' ? '#5b7a54' : '#6a8a61'; // underside / gaps
  const hi = tone === 'deep' ? '#98b48c' : '#a7c19b'; // sunlit leaf tips
  const lobes: Array<[number, number, number, string]> = [
    [-78, -34, 44, a],
    [-20, -62, 62, b],
    [52, -48, 54, a],
    [104, -30, 40, b],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* one soft base under the lobes: dark in the gaps, and the only line along the ground */}
      <path d="M-120 -38 Q-124 12 -84 12 H108 Q146 12 143 -34 Z" fill={dk} />
      {lobes.map(([cx, cy, r, c], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill={c} />
      ))}
      {/* soft shading along the bottom of each lobe */}
      <path d="M-117 -8 Q-70 4 -20 -6 Q40 6 96 -6 Q126 0 141 -10 Q136 11 108 11 H-84 Q-112 11 -117 -8Z" fill={dk} opacity={0.55} />
      {/* scalloped leaf edges on the sunny side */}
      <path d="M-104 -52 q8 -10 18 -8 q6 -10 18 -6" stroke={hi} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.75} />
      <path d="M-62 -100 q10 -14 24 -14 q8 -12 24 -10 q10 -6 22 0" stroke={hi} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.7} />
      <path d="M18 -86 q10 -12 24 -10 q10 -8 22 -2" stroke={hi} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.65} />
      <path d="M86 -56 q10 -8 20 -4" stroke={hi} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.65} />
      {/* a few leaf strokes for texture */}
      {[[-70, -24], [-34, -46], [-4, -70], [40, -30], [70, -52], [108, -12], [-96, -10], [12, -20]].map(([lx, ly], i) => (
        <path key={i} d={`M${lx} ${ly} q5 -6 11 -4`} stroke={i % 2 ? hi : dk} strokeOpacity={i % 2 ? 0.55 : 0.45} strokeWidth={3} fill="none" strokeLinecap="round" />
      ))}
      {/* tiny blossoms */}
      {[[-52, -66, '#fff'], [64, -74, '#efd9d2'], [118, -34, '#fff']].map(([fx, fy, fc], i) => (
        <g key={i} transform={`translate(${fx} ${fy})`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx={0} cy={-3.4} rx={2.6} ry={3.4} fill={fc as string} transform={`rotate(${r})`} />
          ))}
          <circle r={2.2} fill="#e6cf8a" />
        </g>
      ))}
      <path d="M-44 -104 a40 40 0 0 1 34 -16" stroke="#fff" strokeOpacity={0.22} strokeWidth={8} strokeLinecap="round" fill="none" />
    </g>
  );
}

/** The panda, with its sprout (≈240 tall in this frame). */
export function Panda({ mood = 'wave', bush = true, sparks = true }: { mood?: PandaMood; bush?: boolean; sparks?: boolean }) {
  void sparks;
  return (
    <g>
      <g transform="translate(0 4) scale(1.16)">
        <Critter kind="panda" mood={mood === 'peek' ? 'idle' : mood} />
      </g>
      {bush && <Bush x={10} y={34} s={1.05} />}
    </g>
  );
}

/* ───────── Activity vignettes (focus timer) ───────── */

const box = (x: number, y: number, w: number, h: number, fill: string, k?: string) => <rect key={k} x={x} y={y} width={w} height={h} rx={3} fill={fill} stroke={LINE} strokeWidth={3} />;

/** Panda on a floor cushion, reading, with a stack of books. */
export function PandaReading() {
  return (
    <g>
      <ellipse cx={0} cy={6} rx={92} ry={10} fill="#2a1f1a" opacity={0.1} />
      <ellipse cx={0} cy={-6} rx={80} ry={15} fill="#d9c49a" stroke={LINE} strokeWidth={3} />
      <path d="M-74 -9 Q0 4 74 -9" stroke={LINE} strokeOpacity={0.3} strokeWidth={2} fill="none" />
      <g transform="translate(100 0)">
        {box(-22, -14, 44, 14, '#9fb39a', 'a')}
        {box(-19, -26, 40, 12, '#b98a7a', 'b')}
        {box(-21, -36, 42, 10, '#e4cf94', 'c')}
        <path d="M-10 -36 h20 l-3 -14 h-14z" fill="#c08b6e" stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
        <path d="M0 -50 v-10" stroke="#6f8c62" strokeWidth={3} strokeLinecap="round" />
        <path d="M0 -58 C-6 -64 -12 -62 -12 -59 C-8 -56 -4 -56 0 -58Z M0 -60 C5 -67 12 -65 12 -62 C8 -58 4 -58 0 -60Z" fill="#93ab83" stroke={LINE} strokeWidth={2} />
      </g>
      <g transform="translate(0 -8) scale(1.05)">
        <Critter kind="panda" mood="read" />
      </g>
    </g>
  );
}

/** Llama resting with a mug of cocoa (breaks). */
export function LlamaTea() {
  return (
    <g>
      <ellipse cx={0} cy={6} rx={96} ry={10} fill="#2a1f1a" opacity={0.1} />
      <g transform="translate(94 0)">
        {box(-30, -46, 60, 9, '#b98a62', 't')}
        {box(-24, -38, 7, 38, '#a47b55', 'l1')}
        {box(17, -38, 7, 38, '#a47b55', 'l2')}
        <rect x={-11} y={-68} width={22} height={22} rx={5} fill="#e9e0d1" stroke={LINE} strokeWidth={3} />
        <path d="M11 -62 a6 6 0 0 1 0 11" stroke={LINE} strokeWidth={3} fill="none" />
        {[-4, 4].map((dx, i) => (
          <path key={dx} d={`M${dx} -74 q-4 -6 0 -12 q4 -6 0 -12`} stroke="#c9c2b6" strokeWidth={3} fill="none" strokeLinecap="round" className="anim-steam" style={{ animationDelay: `${i * -1.4}s` }} />
        ))}
      </g>
      <g transform="translate(-14 0)">
        <Critter kind="llama" mood="break" />
      </g>
    </g>
  );
}

/* ───────── Standalone wrappers ───────── */

export function LlamaArt({ mood = 'idle', className, style, sparks }: { mood?: LlamaMood; className?: string; style?: CSSProperties; sparks?: boolean }) {
  return (
    <svg viewBox="-110 -290 240 304" className={className} style={style} aria-hidden overflow="visible">
      <Llama mood={mood} sparks={sparks} />
    </svg>
  );
}

export function PandaArt({ mood = 'wave', className, style, bush = true, sparks }: { mood?: PandaMood; className?: string; style?: CSSProperties; bush?: boolean; sparks?: boolean }) {
  return (
    <svg viewBox="-150 -245 300 290" className={className} style={style} aria-hidden overflow="visible">
      <Panda mood={mood} bush={bush} sparks={sparks} />
    </svg>
  );
}
