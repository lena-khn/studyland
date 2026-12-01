/**
 * Original StudyLand avatars and companions (procedural SVG, feet anchored at 0,0).
 *
 * Style guide §3/§4/§7: chibi proportions (avatar ≈ 58 px tall, head ≈ 45%;
 * companions 22–30 px, head ≈ 55%), outlines tinted from each fill (never
 * black), light from the upper-left with one highlight per surface, vertical
 * oval eyes with white catch-lights and 50% blush. Idle life (blink, breathe,
 * wag, twitch, hop) is done with CSS classes on plain <g> wrappers — never on
 * an element that also carries a `transform` attribute.
 */
import type { CSSProperties } from 'react';
import { shade, tol } from './draw';

/* ───────── shared bits ───────── */
const INK = '#3d3430';
const BLUSH = '#f7a8b8';
const MOUTH = '#b4505f';
const TONGUE = '#f58ea0';

/** A limb or tail drawn as a round-capped stroke with a tinted outline ring. */
function Limb({ d, c, w = 4.6 }: { d: string; c: string; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={shade(c, -0.45)} strokeOpacity={0.7} strokeWidth={w + 1.6} />
      <path d={d} stroke={c} strokeWidth={w} />
    </g>
  );
}

/** Four-point sparkle. */
function Sparkle({ x, y, s = 2.4, c = '#ffd86b', className, style }: { x: number; y: number; s?: number; c?: string; className?: string; style?: CSSProperties }) {
  return (
    <path
      d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
      fill={c}
      className={className}
      style={style}
    />
  );
}

function Zzz({ x, y, size = 8 }: { x: number; y: number; size?: number }) {
  return (
    <g fill="#9d86d6" fontWeight={800} fontFamily="Fredoka Variable, Nunito Variable, sans-serif" aria-hidden>
      <text x={x} y={y} fontSize={size} className="anim-zzz">
        z
      </text>
      <text x={x + 3} y={y - 3} fontSize={size * 0.75} className="anim-zzz" style={{ animationDelay: '0.8s' }}>
        z
      </text>
      <text x={x + 5} y={y - 6} fontSize={size * 0.6} className="anim-zzz" style={{ animationDelay: '1.6s' }}>
        z
      </text>
    </g>
  );
}

/* ═════════════════════════ Avatar ═════════════════════════ */

export type HairStyle = 'bob' | 'long' | 'buns' | 'short' | 'curly' | 'pony' | 'braids' | 'puffs';
export type Outfit = 'hoodie' | 'dress' | 'overalls' | 'sweater' | 'cardigan' | 'pajamas';
export type Accessory = 'none' | 'glasses' | 'bow' | 'beanie' | 'headphones' | 'flower' | 'sprout' | 'scarf';
export type Expression = 'smile' | 'grin' | 'calm' | 'wink' | 'joy' | 'shy';

export interface AvatarConfig {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  outfit: Outfit;
  outfitColor: string;
  accessory: Accessory;
  expression: Expression;
}

export const SKIN_TONES = ['#ffe3cf', '#f6cfae', '#e4b08a', '#c98e66', '#9c6a4b', '#6f4a35'];
export const HAIR_COLORS = ['#5b4036', '#2f2626', '#c98b5a', '#f1d28b', '#e98aa9', '#9d86d6', '#7fb3a5', '#8a5a3c', '#e6e0d6'];
export const OUTFIT_COLORS = ['#f5b9cc', '#b9d8b5', '#d8c9f1', '#ffe5a3', '#bfdff0', '#ffd8c2', '#fffaf3', '#f2a7a0'];
export const HAIR_STYLES: HairStyle[] = ['bob', 'long', 'buns', 'short', 'curly', 'pony', 'braids', 'puffs'];
export const OUTFITS: Outfit[] = ['hoodie', 'dress', 'overalls', 'sweater', 'cardigan', 'pajamas'];
export const ACCESSORIES: Accessory[] = ['none', 'glasses', 'bow', 'beanie', 'headphones', 'flower', 'sprout', 'scarf'];
export const EXPRESSIONS: Expression[] = ['smile', 'grin', 'calm', 'wink', 'joy', 'shy'];

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: SKIN_TONES[1],
  hair: 'bob',
  hairColor: HAIR_COLORS[0],
  outfit: 'hoodie',
  outfitColor: OUTFIT_COLORS[0],
  accessory: 'none',
  expression: 'smile',
};

export type Pose = 'stand' | 'sit' | 'study' | 'wave' | 'sleep' | 'walk' | 'read' | 'cheer' | 'eat';
export const POSES: Pose[] = ['stand', 'walk', 'wave', 'cheer', 'read', 'eat', 'sit', 'study', 'sleep'];

type ArmKind = 'down' | 'hold' | 'hug' | 'up' | 'eat';
const POSE_INFO: Record<Pose, { sitting: boolean; tilt: number; l: ArmKind; r: ArmKind }> = {
  stand: { sitting: false, tilt: 0, l: 'down', r: 'down' },
  walk: { sitting: false, tilt: 0, l: 'down', r: 'down' },
  wave: { sitting: false, tilt: -5, l: 'down', r: 'up' },
  cheer: { sitting: false, tilt: 0, l: 'up', r: 'up' },
  read: { sitting: false, tilt: 3, l: 'hold', r: 'hold' },
  eat: { sitting: false, tilt: -4, l: 'down', r: 'eat' },
  sleep: { sitting: false, tilt: 9, l: 'hug', r: 'hug' },
  sit: { sitting: true, tilt: 0, l: 'down', r: 'down' },
  study: { sitting: true, tilt: 4, l: 'hold', r: 'hold' },
};

/** Arm path in torso-local coordinates (shoulders at (±8, 2)). s = -1 left, 1 right. */
function armPath(kind: ArmKind, s: number, sitting: boolean): { d: string; hand: [number, number] } {
  const m = (x: number) => x * s;
  switch (kind) {
    case 'hold':
      return sitting ? { d: `M${m(8)} 2 Q${m(10.6)} 7 ${m(5.8)} 9.6`, hand: [m(5.8), 9.8] } : { d: `M${m(8)} 2 Q${m(11)} 8 ${m(6.4)} 9.4`, hand: [m(6.4), 9.6] };
    case 'hug':
      return { d: `M${m(8)} 2 Q${m(11)} 8 ${m(4.6)} 8.4`, hand: [m(4.6), 8.6] };
    case 'up':
      return { d: `M${m(8)} 2 Q${m(14.6)} 1 ${m(17)} -6.4`, hand: [m(17.2), -7.1] };
    case 'eat':
      return { d: `M${m(8)} 2 Q${m(12.6)} 5 ${m(7.6)} -2.2`, hand: [m(7.6), -2.6] };
    default:
      return sitting ? { d: `M${m(8)} 2 Q${m(11)} 7 ${m(8.6)} 11`, hand: [m(8.6), 11.3] } : { d: `M${m(8)} 2 Q${m(11.8)} 8 ${m(10.8)} 13.4`, hand: [m(10.8), 13.8] };
  }
}

const PANTS: Record<Outfit, string> = { hoodie: '#8098c0', dress: '', overalls: '#8eaad0', sweater: '#b08a6c', cardigan: '#7d8fae', pajamas: '' };
const SHOES: Record<Outfit, string> = { hoodie: '#fffaf3', dress: '#ef6f86', overalls: '#b98458', sweater: '#8b6a55', cardigan: '#c6b3f2', pajamas: '#f7a7bf' };

function Shoe({ x, outfit, accent }: { x: number; outfit: Outfit; accent: string }) {
  const c = SHOES[outfit];
  const boot = outfit === 'overalls';
  const top = boot ? -5 : -3.6;
  return (
    <g>
      <path d={`M${x - 3.8} -0.2 C${x - 4.3} ${top + 1} ${x - 2.4} ${top - 0.2} ${x - 0.2} ${top} C${x + 2.4} ${top} ${x + 4.3} ${top + 1.3} ${x + 3.9} -0.2 Z`} fill={c} {...tol(c)} />
      <path d={`M${x - 3.5} -0.7 H${x + 3.6}`} stroke={shade(c, -0.2)} strokeWidth={1.1} strokeLinecap="round" />
      <path d={`M${x - 2} ${top + 0.7} q1 -0.6 2.2 -0.4`} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} fill="none" strokeLinecap="round" />
      {outfit === 'hoodie' && <path d={`M${x - 1.4} ${top + 0.9} l2.6 1.4`} stroke={accent} strokeWidth={0.9} strokeLinecap="round" />}
      {(outfit === 'dress' || outfit === 'cardigan') && <path d={`M${x - 2.6} ${top + 0.5} L${x + 2} ${top + 0.1}`} stroke={shade(c, -0.3)} strokeWidth={0.8} strokeLinecap="round" />}
      {outfit === 'pajamas' && <circle cx={x + 0.4} cy={top + 0.4} r={1.4} fill="#fffaf3" {...tol('#fffaf3', 0.5)} />}
    </g>
  );
}

/** Torso shape in torso-local coordinates: shoulders at y=0, hem at y=L. */
const torsoPath = (L: number, w0 = 8, w1 = 10.6) =>
  `M${-w0} 0.5 C${-w0 - 1.6} 0.5 ${-w0 - 2} 2.5 ${-w0 - 2.1} 4 L${-w1} ${L - 1.6} Q${-w1} ${L + 0.4} ${-w1 + 2} ${L + 0.4} L${w1 - 2} ${L + 0.4} Q${w1} ${L + 0.4} ${w1} ${L - 1.6} L${w0 + 2.1} 4 C${w0 + 2} 2.5 ${w0 + 1.6} 0.5 ${w0} 0.5 Z`;

function OutfitBody({ outfit, c, L }: { outfit: Outfit; c: string; L: number }) {
  const dk = shade(c, -0.15);
  const hl = <path d="M-9 3.4 Q-9.6 6 -9.9 8.6" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />;
  switch (outfit) {
    case 'hoodie':
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d={`M-10.2 ${L - 1.2} H10.2`} stroke={dk} strokeWidth={2} strokeLinecap="round" />
          <path d={`M-5.4 ${L - 8} H5.4 L6.8 ${L - 2.8} H-6.8 Z`} fill={shade(c, -0.06)} {...tol(c, 0.45)} />
          <path d="M-8 1 C-6.6 5.4 6.6 5.4 8 1" stroke={dk} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <path d="M-2.2 4 v4.2 M2.2 4 v4.2" stroke="#fffaf3" strokeWidth={0.9} strokeLinecap="round" />
          <circle cx={-2.2} cy={8.6} r={0.75} fill="#fffaf3" />
          <circle cx={2.2} cy={8.6} r={0.75} fill="#fffaf3" />
          {hl}
        </g>
      );
    case 'sweater': {
      let zig = 'M-9.8 7';
      for (let i = 0; i < 12; i++) zig += ` l1.633 ${i % 2 ? 1.5 : -1.5}`;
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d="M-6 0.9 C-4 4 4 4 6 0.9" stroke={dk} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <path d={zig} stroke="#fff" strokeOpacity={0.75} strokeWidth={1} fill="none" strokeLinejoin="round" />
          <path d="M0 10.6 c-1.2 -1.6 -3 -0.4 -1.6 1 l1.6 1.4 1.6 -1.4 c1.4 -1.4 -0.4 -2.6 -1.6 -1z" fill="#fff" opacity={0.85} />
          <path d={Array.from({ length: 10 }, (_, i) => `M${-8.1 + i * 1.8} ${L - 2} v2`).join(' ')} stroke={dk} strokeOpacity={0.7} strokeWidth={0.7} />
          {hl}
        </g>
      );
    }
    case 'dress': {
      let scal = `M-11.6 ${L - 0.6}`;
      for (let i = 0; i < 9; i++) scal += ` q1.29 1.4 2.58 0`;
      return (
        <g>
          <path d={`M-7.5 0.5 C-9.4 0.5 -9.6 2.4 -9.4 4 L-13 ${L - 0.6} Q-13 ${L + 1} -11 ${L + 1} H11 Q13 ${L + 1} 13 ${L - 0.6} L9.4 4 C9.6 2.4 9.4 0.5 7.5 0.5Z`} fill={c} {...tol(c)} />
          <path d={scal} stroke="#fff" strokeOpacity={0.85} strokeWidth={1} fill="none" />
          <path d="M-9.2 7.4 Q0 8.6 9.2 7.4" stroke={shade(c, -0.2)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d="M0 8 l-2.4 -1.6 v3.2z M0 8 l2.4 -1.6 v3.2z" fill={shade(c, -0.25)} />
          <ellipse cx={-2.9} cy={1.8} rx={3.3} ry={2.1} fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
          <ellipse cx={2.9} cy={1.8} rx={3.3} ry={2.1} fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
          <path d={`M-4 ${L - 5} q2 -2.4 0 -5`} stroke={shade(c, -0.18)} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
          <path d={`M4.6 ${L - 4} q-1.6 -2.6 0.4 -5.4`} stroke={shade(c, -0.18)} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
          {hl}
        </g>
      );
    }
    case 'overalls': {
      const den = PANTS.overalls;
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d={`M-10.3 ${L - 5} H10.3 L10.6 ${L - 1.6} Q10.6 ${L + 0.4} 8.6 ${L + 0.4} H-8.6 Q-10.6 ${L + 0.4} -10.6 ${L - 1.6} Z`} fill={den} {...tol(den)} />
          <path d={`M-6.2 5.4 Q-6.2 4.4 -5.2 4.4 H5.2 Q6.2 4.4 6.2 5.4 V${L - 4.6} H-6.2Z`} fill={den} {...tol(den)} />
          <path d="M-8 0.8 L-5.4 5 M8 0.8 L5.4 5" stroke={den} strokeWidth={1.8} strokeLinecap="round" />
          <circle cx={-4.7} cy={5.9} r={0.95} fill="#f2bd4b" />
          <circle cx={4.7} cy={5.9} r={0.95} fill="#f2bd4b" />
          <rect x={-3} y={7.6} width={6} height={4} rx={1} fill={shade(den, 0.12)} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.5} strokeDasharray="0.8 0.6" />
          {hl}
        </g>
      );
    }
    case 'cardigan': {
      const tee = '#fffaf3';
      return (
        <g>
          <path d={torsoPath(L)} fill={tee} {...tol(c)} />
          <path d={`M-8 0.5 C-9.6 0.5 -10 2.5 -10.1 4 L-10.6 ${L - 1.6} Q-10.6 ${L + 0.4} -8.6 ${L + 0.4} H-1.2 L-3.6 1.2 Z`} fill={c} {...tol(c)} />
          <path d={`M8 0.5 C9.6 0.5 10 2.5 10.1 4 L10.6 ${L - 1.6} Q10.6 ${L + 0.4} 8.6 ${L + 0.4} H1.2 L3.6 1.2 Z`} fill={c} {...tol(c)} />
          {[0.35, 0.6, 0.85].map((f) => (
            <circle key={f} cx={-2.4 + f * 0.6} cy={L * f} r={0.85} fill={shade(c, -0.3)} />
          ))}
          <rect x={4} y={L - 6.4} width={4.6} height={3.6} rx={1} fill={shade(c, -0.08)} {...tol(c, 0.4)} />
          <path d={`M-8.4 ${L - 0.8} H-1.6 M1.6 ${L - 0.8} H8.4`} stroke={dk} strokeWidth={1.4} strokeLinecap="round" />
          {hl}
        </g>
      );
    }
    case 'pajamas':
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          {[
            [-6, 7],
            [5.6, 5.4],
            [-2.6, 12],
            [7.4, 12.6],
            [-7.6, 15],
            [2.6, 16.4],
          ]
            .filter(([, y]) => y < L - 1)
            .map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r={0.95} fill="#fff" opacity={0.8} />
            ))}
          <path d="M-6.4 0.8 L0 5 L-1.4 0.8 Z M6.4 0.8 L0 5 L1.4 0.8 Z" fill={shade(c, 0.45)} {...tol(c, 0.5)} />
          <path d={`M0 5 V${L}`} stroke={shade(c, -0.18)} strokeWidth={0.7} />
          {[8, 12, 16].filter((y) => y < L).map((y) => (
            <circle key={y} cx={0} cy={y} r={0.7} fill={shade(c, -0.3)} />
          ))}
          {hl}
        </g>
      );
  }
}

/* ── hair (head-local coordinates: head centre at 0,0, radius ≈ 13) ── */
const CAP_BACK = 'M-14.2 3 C-15.4 -9.6 -8.6 -15.6 0 -15.6 C8.6 -15.6 15.4 -9.6 14.2 3 Z';
const FRONT: Record<HairStyle, string> = {
  bob: 'M-14.5 3 C-16 -9 -9 -15.6 0 -15.6 C9 -15.6 16 -9 14.5 3 C13.4 -2 11.4 -5 9.2 -6 C7.4 -3.4 4.4 -3.2 2.4 -6 C0.4 -3.2 -3.8 -3.2 -5.8 -6.2 C-8 -4.2 -11 -3 -12.6 0.2 C-13.2 1.2 -14 2 -14.5 3Z',
  long: 'M-14.6 6 C-16 -10 -8 -16 0 -16 C8 -16 16 -10 14.6 6 C13.4 0 10 -5.6 1.4 -7.6 L0 -5.8 L-1.4 -7.6 C-10 -5.6 -13.4 0 -14.6 6Z',
  buns: 'M-13.6 0.4 C-14.6 -10 -8 -15.2 0 -15.2 C8 -15.2 14.6 -10 13.6 0.4 C12.2 -3.8 9.2 -6 6 -5.4 C4 -7 1.2 -7 0 -5 C-2 -7.4 -6 -7 -7.2 -5 C-9.2 -6 -12.2 -4 -13.6 0.4Z',
  short:
    'M-13.6 1 C-15 -11 -7 -16 1 -15.6 C9 -15.2 15 -10 13.6 1 C12.6 -3 11 -5 9 -6 C8 -4 6 -3 4 -3.6 C5 -5 5 -6 4 -7 C1 -4 -3 -3 -6 -4 C-6 -5 -5.6 -6 -5 -7 C-8 -5 -11 -3 -13.6 1Z',
  curly: '',
  pony: 'M-14 2 C-15 -10 -8 -15.6 0 -15.6 C9 -15.6 15 -10 14 2 C13 -3 11 -6 8 -7 C3 -5 -4 -3 -10 -2.2 C-12 -1.4 -13.2 0 -14 2Z',
  braids: 'M-14.6 5 C-16 -10 -8 -16 0 -16 C8 -16 16 -10 14.6 5 C13.4 -0.6 10 -5.6 1.4 -7.2 L0 -5.6 L-1.4 -7.2 C-10 -5.6 -13.4 -0.6 -14.6 5Z',
  puffs: 'M-13.6 0.4 C-14.6 -10 -8 -15.2 0 -15.2 C8 -15.2 14.6 -10 13.6 0.4 C12.4 -3.4 10 -5.6 7 -5.8 C5 -4 2 -4.2 1 -6.6 C-1 -4.2 -5 -4 -7 -6 C-9.4 -5.4 -12.4 -3.6 -13.6 0.4Z',
};
const CURLS_BACK: Array<[number, number, number]> = [
  [-13, 5, 4.6],
  [-15.4, -2, 5],
  [-13.6, -9.6, 5],
  [-8, -15, 5.2],
  [0, -17, 5.4],
  [8, -15, 5.2],
  [13.6, -9.6, 5],
  [15.4, -2, 5],
  [13, 5, 4.6],
];
const CURLS_FRONT: Array<[number, number, number]> = [
  [-12, -2.6, 3.2],
  [-9, -8, 4],
  [-4, -10, 4],
  [1, -10.6, 4],
  [6, -9.6, 4],
  [10, -7, 4],
  [12.2, -2.4, 3.2],
];

function HairBack({ style, c }: { style: HairStyle; c: string }) {
  const o = tol(c);
  switch (style) {
    case 'bob':
      return <path d="M-15.6 7 C-17 -6 -13 -15.6 0 -15.6 C13 -15.6 17 -6 15.6 7 C15 10 11.6 10.6 10 8 L-10 8 C-11.6 10.6 -15 10 -15.6 7Z" fill={c} {...o} />;
    case 'long':
      return (
        <g>
          <path d="M-15 -2 C-16 -14 -9 -16 0 -16 C9 -16 16 -14 15 -2 L16.2 18 C16.4 22 12.4 23 10.4 21 C8.4 24 4.4 23 3.2 21 L-3.2 21 C-4.4 23 -8.4 24 -10.4 21 C-12.4 23 -16.4 22 -16.2 18Z" fill={c} {...o} />
          <path d="M-13.4 6 q0.6 7 -0.6 12 M13.4 6 q-0.6 7 0.6 12" stroke={shade(c, -0.25)} strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
        </g>
      );
    case 'buns':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 10.4} cy={-13.4} r={5.6} fill={c} {...o} />
              <path d={`M${s * 8.2} -16.8 q${s * 2.6} 1.6 ${s * 4.4} -0.2`} stroke={shade(c, -0.25)} strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
              <circle cx={s * 9.2} cy={-15.4} r={1} fill="#fff" opacity={0.55} />
            </g>
          ))}
          <path d={CAP_BACK} fill={c} {...o} />
        </g>
      );
    case 'curly':
      return (
        <g>
          {CURLS_BACK.map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={c} {...o} />
          ))}
        </g>
      );
    case 'pony':
      return (
        <g>
          <g className="anim-sway">
            <path d="M6 -13 C16.4 -18.4 22.4 -8 18.4 4 C17.4 9 14.2 12.4 12 13 C14 7 14.2 1 10 -5Z" fill={c} {...o} />
            <path d="M14 -10 q3.4 5 1.2 12" stroke={shade(c, -0.25)} strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
          </g>
          <path d={CAP_BACK} fill={c} {...o} />
          <circle cx={8.6} cy={-12.6} r={1.8} fill="#ef6f86" {...tol('#ef6f86')} />
        </g>
      );
    case 'puffs':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 13.6} cy={-8.4} r={6.4} fill={c} {...o} />
              <path d={`M${s * 12.4} -12.6 q${s * 2.4} -1.4 ${s * 4.2} 0.4`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.9} fill="none" strokeLinecap="round" />
              <path d={`M${s * 9.6} -12 l${s * 1.2} 6.4`} stroke="#f2bd4b" strokeWidth={1.6} strokeLinecap="round" />
            </g>
          ))}
          <path d={CAP_BACK} fill={c} {...o} />
        </g>
      );
    default:
      return <path d={CAP_BACK} fill={c} {...o} />;
  }
}

function HairFront({ style, c }: { style: HairStyle; c: string }) {
  const o = tol(c);
  const hi = <path d="M-9.6 -10.4 Q-6 -14 -1.4 -14.4" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} fill="none" strokeLinecap="round" />;
  if (style === 'curly') {
    return (
      <g>
        {CURLS_FRONT.map(([x, y, r]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={c} {...o} />
        ))}
        <path d="M-10.6 -9.6 q1.4 -1.6 3 -1.2 M-1 -12.4 q1.4 -1.4 3 -0.8" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      <path d={FRONT[style]} fill={c} {...o} />
      {style === 'short' && <path d="M0 -15.2 q2 -4 5 -3 q-3 0.4 -3 3.4z" fill={c} {...o} />}
      {(style === 'bob' || style === 'buns' || style === 'puffs') && (
        <path d="M-4 -12 q1 3 0 6 M5 -12 q-0.6 3 -2.6 5.8" stroke={shade(c, -0.25)} strokeOpacity={0.45} strokeWidth={0.7} fill="none" />
      )}
      {style === 'braids' &&
        [-1, 1].map((s) => (
          <g key={s}>
            {[6.2, 10.4, 14.4].map((y, i) => (
              <ellipse key={y} cx={s * (11.8 + i * 0.3)} cy={y} rx={2.9} ry={2.5} fill={c} {...o} />
            ))}
            <path d={`M${s * 10.6} 18.6 l${s * 2.4} 0 l${s * 0.6} 3 l${s * -1.6} -0.8 l${s * -1.6} 0.8z`} fill={c} {...o} />
            <circle cx={s * 12.1} cy={17.4} r={1.4} fill="#ef6f86" {...tol('#ef6f86')} />
          </g>
        ))}
      {hi}
    </g>
  );
}

function HeadAccessory({ a }: { a: Accessory }) {
  switch (a) {
    case 'glasses':
      return (
        <g>
          <g fill="#ffffff" fillOpacity={0.18} stroke="#7a5a4f" strokeWidth={0.95}>
            <circle cx={-5} cy={1.8} r={3.7} />
            <circle cx={5} cy={1.8} r={3.7} />
          </g>
          <path d="M-1.3 1.3 Q0 0.4 1.3 1.3 M-8.7 1 L-12.8 0.2 M8.7 1 L12.8 0.2" stroke="#7a5a4f" strokeWidth={0.95} fill="none" strokeLinecap="round" />
          <path d="M-7 0 l1.2 -1.2 M3 0 l1.2 -1.2" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" opacity={0.85} />
        </g>
      );
    case 'bow':
      return (
        <g>
          <path d="M8 -13 C4 -18.4 0.6 -14.4 2.8 -11.2 C4.8 -10 7 -12 8 -13Z M8 -13 C12 -18.4 15.4 -14.4 13.2 -11.2 C11.2 -10 9 -12 8 -13Z" fill="#ef6f86" {...tol('#ef6f86')} />
          <circle cx={8} cy={-13} r={1.6} fill={shade('#ef6f86', -0.12)} {...tol('#ef6f86')} />
          <path d="M3.6 -14.4 q1.2 -1.4 2.4 -0.8" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'beanie': {
      const b = '#c6b3f2';
      return (
        <g>
          <path d="M-14.6 -1.4 C-15.4 -13 -8.4 -19.4 0 -19.4 C8.4 -19.4 15.4 -13 14.6 -1.4 Z" fill={b} {...tol(b)} />
          <path d="M-15 -4.6 C-6 -7.6 6 -7.6 15 -4.6 L15 -0.6 C6 -3.6 -6 -3.6 -15 -0.6Z" fill={shade(b, -0.1)} {...tol(b)} />
          <path d={Array.from({ length: 9 }, (_, i) => `M${-12 + i * 3} ${-5.6 + Math.abs(i - 4) * 0.25} v3`).join(' ')} stroke={shade(b, -0.35)} strokeOpacity={0.4} strokeWidth={0.7} />
          <path d="M-10 -12 Q-6 -16.4 -1 -17" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <circle cx={0} cy={-20.4} r={3.2} fill="#fffaf3" {...tol('#fffaf3')} />
        </g>
      );
    }
    case 'headphones':
      return (
        <g>
          <Limb d="M-14.6 -1 C-15.8 -21.4 15.8 -21.4 14.6 -1" c="#8eaad0" w={2.2} />
          {[-1, 1].map((s) => (
            <g key={s}>
              <rect x={s * 15.4 - 2.8} y={-3.4} width={5.6} height={9} rx={2.6} fill="#f7a7bf" {...tol('#f7a7bf')} />
              <rect x={s * 15.4 - 1.4} y={-1.6} width={2.8} height={5.4} rx={1.4} fill={shade('#f7a7bf', 0.4)} />
            </g>
          ))}
        </g>
      );
    case 'flower':
      return (
        <g>
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={9.5 + Math.cos((a * Math.PI) / 180) * 2.9} cy={-11 + Math.sin((a * Math.PI) / 180) * 2.9} r={2.3} fill="#fff6e9" {...tol('#f7a7bf', 0.6)} />
          ))}
          <circle cx={9.5} cy={-11} r={1.7} fill="#f2bd4b" />
        </g>
      );
    case 'sprout':
      return (
        <g className="anim-sway">
          <path d="M0.4 -15 Q0 -18.6 1.2 -21" stroke="#57ad82" strokeWidth={1.2} fill="none" strokeLinecap="round" />
          <path d="M1 -19.6 C-1.6 -21.8 -4.6 -20.6 -4.8 -19 C-2.8 -17.8 -0.6 -18.4 1 -19.6Z" fill="#8fd18a" {...tol('#8fd18a')} />
          <path d="M1.2 -20.6 C2.6 -23.6 6 -23.6 6.6 -22 C5.4 -20 2.8 -19.6 1.2 -20.6Z" fill="#a8dc9c" {...tol('#a8dc9c')} />
        </g>
      );
    default:
      return null;
  }
}

function Scarf() {
  const c = '#ef6f86';
  return (
    <g>
      <path d="M3.2 3.4 L6 3.2 L6.8 10.4 L3.8 10.8Z" fill={shade(c, -0.08)} {...tol(c)} />
      <path d="M4 10.8 v1.4 M5.2 10.7 v1.4 M6.4 10.5 v1.4" stroke={c} strokeWidth={0.7} strokeLinecap="round" />
      <path d="M-8.8 -0.4 C-6 3.6 6 3.6 8.8 -0.4 L9 2.6 C6 6.4 -6 6.4 -9 2.6Z" fill={c} {...tol(c)} />
      <path d="M-6 3.4 l0.6 -3 M-2 4.4 l0.4 -3 M2 4.4 l-0.4 -3 M6 3.4 l-0.6 -3" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
    </g>
  );
}

/* ── face (head-local) ── */
type EyeKind = 'open' | 'side' | 'down' | 'happy' | 'closed' | 'wink';
type MouthKind = 'smile' | 'grin' | 'calm' | 'smirk' | 'joy' | 'wobble' | 'o' | 'chew' | 'flat';

function AvatarFace({ cfg, pose }: { cfg: AvatarConfig; pose: Pose }) {
  let eyes: EyeKind = 'open';
  let mouth: MouthKind = 'smile';
  let blush = 0.5;
  let brow: 'soft' | 'up' | 'worry' | 'focus' = 'soft';
  if (pose === 'sleep') [eyes, mouth, brow] = ['closed', 'o', 'soft'];
  else if (pose === 'cheer') [eyes, mouth, brow, blush] = ['happy', 'grin', 'up', 0.7];
  else if (pose === 'eat') [eyes, mouth, blush] = ['happy', 'chew', 0.7];
  else if (pose === 'read' || pose === 'study') [eyes, mouth, brow] = ['down', 'flat', 'focus'];
  else {
    switch (cfg.expression) {
      case 'grin':
        [eyes, mouth, brow] = ['open', 'grin', 'up'];
        break;
      case 'calm':
        [eyes, mouth] = ['closed', 'calm'];
        break;
      case 'wink':
        [eyes, mouth] = ['wink', 'smirk'];
        break;
      case 'joy':
        [eyes, mouth, brow, blush] = ['happy', 'joy', 'up', 0.65];
        break;
      case 'shy':
        [eyes, mouth, brow, blush] = ['side', 'wobble', 'worry', 0.8];
        break;
    }
  }
  const ey = eyes === 'down' ? 2.6 : 1.8;
  const openEye = (x: number, dx = 0, ry = 2.7) => (
    <g key={x}>
      <ellipse cx={x + dx} cy={ey} rx={2.05} ry={ry} fill={INK} />
      <circle cx={x + dx - 0.7} cy={ey - ry * 0.42} r={0.85} fill="#fff" />
      <circle cx={x + dx + 0.75} cy={ey + ry * 0.33} r={0.4} fill="#fff" opacity={0.8} />
    </g>
  );
  const arc = (x: number, up: boolean) => (
    <path key={`a${x}`} d={up ? `M${x - 2.3} ${ey + 0.8} Q${x} ${ey - 2.2} ${x + 2.3} ${ey + 0.8}` : `M${x - 2.3} ${ey} Q${x} ${ey + 2.1} ${x + 2.3} ${ey}`} stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />
  );
  const browC = shade(cfg.hairColor, -0.15);
  const browD = {
    soft: 'M-6.8 -2.4 Q-5 -3.3 -3.2 -2.6 M3.2 -2.6 Q5 -3.3 6.8 -2.4',
    up: 'M-6.8 -3.2 Q-5 -4.4 -3.2 -3.6 M3.2 -3.6 Q5 -4.4 6.8 -3.2',
    worry: 'M-6.8 -2.2 Q-5 -2.6 -3.4 -3.6 M3.4 -3.6 Q5 -2.6 6.8 -2.2',
    focus: 'M-6.8 -2.6 Q-5 -2.8 -3.2 -2.2 M3.2 -2.2 Q5 -2.8 6.8 -2.6',
  }[brow];
  return (
    <g>
      <path d={browD} stroke={browC} strokeOpacity={0.75} strokeWidth={0.9} fill="none" strokeLinecap="round" />
      {eyes === 'open' && <g className="anim-blink">{[openEye(-5), openEye(5)]}</g>}
      {eyes === 'side' && <g className="anim-blink">{[openEye(-5, 0.7), openEye(5, 0.7)]}</g>}
      {eyes === 'down' && (
        <g>
          {openEye(-5, 0, 2.1)}
          {openEye(5, 0, 2.1)}
          <path d={`M-7.3 ${ey - 1.3} Q-5 ${ey - 2.6} -2.7 ${ey - 1.3} M2.7 ${ey - 1.3} Q5 ${ey - 2.6} 7.3 ${ey - 1.3}`} stroke={INK} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        </g>
      )}
      {eyes === 'happy' && [arc(-5, true), arc(5, true)]}
      {eyes === 'closed' && [arc(-5, false), arc(5, false)]}
      {eyes === 'wink' && (
        <g>
          {openEye(-5)}
          {arc(5, true)}
        </g>
      )}
      {/* nose + blush */}
      <ellipse cx={0} cy={4.6} rx={0.75} ry={0.5} fill={shade(cfg.skin, -0.3)} opacity={0.7} />
      <ellipse cx={-8.4} cy={5.4} rx={2.5} ry={1.6} fill={BLUSH} opacity={blush} />
      <ellipse cx={8.4} cy={5.4} rx={2.5} ry={1.6} fill={BLUSH} opacity={blush} />
      {cfg.expression === 'shy' && pose !== 'sleep' && <path d="M-9.8 4.6 l-0.8 1.4 M-8.2 4.6 l-0.8 1.4 M8.6 4.6 l-0.8 1.4 M10.2 4.6 l-0.8 1.4" stroke="#e58aab" strokeWidth={0.6} strokeLinecap="round" />}
      {/* mouth */}
      {mouth === 'smile' && <path d="M-2.2 6.7 Q0 8.9 2.2 6.7" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'calm' && <path d="M-1.6 7 Q0 8.3 1.6 7" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'smirk' && <path d="M-2.2 6.9 Q0.4 9 2.6 6.2" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'flat' && <path d="M-1.4 7.4 Q0 8 1.4 7.4" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'wobble' && <path d="M-2 7.4 q1 -0.8 2 0 q1 0.8 2 0" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'chew' && <path d="M-2 6.9 q1 1.2 2 0 q1 1.2 2 0" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'o' && <ellipse cx={0.4} cy={7.6} rx={0.9} ry={1.1} fill={MOUTH} />}
      {(mouth === 'grin' || mouth === 'joy') && (
        <g>
          <path d={mouth === 'grin' ? 'M-3 6.2 H3 Q3 10.2 0 10.2 Q-3 10.2 -3 6.2Z' : 'M-2.3 6.4 H2.3 Q2.3 9.4 0 9.4 Q-2.3 9.4 -2.3 6.4Z'} fill={MOUTH} {...tol(MOUTH, 0.5)} />
          <path d={mouth === 'grin' ? 'M-1.7 9.3 Q0 7.7 1.7 9.3 Q0 10.3 -1.7 9.3Z' : 'M-1.2 8.7 Q0 7.7 1.2 8.7 Q0 9.4 -1.2 8.7Z'} fill={TONGUE} />
        </g>
      )}
    </g>
  );
}

/** `snack` picks what an `eat` pose holds: a cookie (default) or a warm mug. */
export function Avatar({ cfg, pose = 'stand', scale = 1, snack = 'cookie' }: { cfg: AvatarConfig; pose?: Pose; scale?: number; snack?: 'cookie' | 'mug' }) {
  const P = POSE_INFO[pose] ?? POSE_INFO.stand;
  const sitting = P.sitting;
  const hy = sitting ? -36 : -44; // head centre
  const sy = hy + 13; // shoulders
  const L = sitting ? 14 : 20; // torso length
  const oc = cfg.outfitColor;
  const skin = cfg.skin;
  const hc = cfg.hairColor;
  const outfit: Outfit = OUTFITS.includes(cfg.outfit) ? cfg.outfit : 'hoodie';
  const legC = outfit === 'dress' ? skin : outfit === 'pajamas' ? oc : PANTS[outfit];
  const sleeve = outfit === 'dress' ? skin : oc;
  const headT = `translate(0 ${hy}) rotate(${P.tilt})`;
  const walking = pose === 'walk';

  const arm = (kind: ArmKind, s: number) => armPath(kind, s, sitting);
  const L_ARM = arm(P.l, -1);
  const R_ARM = arm(P.r, 1);
  const hand = ([x, y]: [number, number]) => <circle cx={x} cy={y} r={2.3} fill={skin} {...tol(skin)} />;
  const armNode = (a: { d: string }, s: number) => (
    <g>
      <Limb d={a.d} c={sleeve} w={4.4} />
      {outfit === 'dress' && <circle cx={s * 8.4} cy={2.6} r={3.1} fill={oc} {...tol(oc)} />}
    </g>
  );

  const leg = (x: number, cls?: string) => (
    <g className={cls}>
      <Limb d={`M${x} -13 L${x * 1.03} -2.8`} c={legC} w={4.8} />
      {outfit === 'dress' && <Limb d={`M${x * 1.02} -5.4 L${x * 1.03} -2.8`} c="#fffaf3" w={4.6} />}
      {outfit === 'overalls' && <Limb d={`M${x * 1.02} -4.8 L${x * 1.03} -4`} c={shade(legC, 0.25)} w={5.6} />}
      <Shoe x={x * 1.08} outfit={outfit} accent={oc} />
    </g>
  );

  return (
    <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
      <ellipse cx={0} cy={0} rx={10.5} ry={3.6} fill="#2f4a3a" opacity={0.13} />
      <g className={pose === 'cheer' ? 'anim-hop' : undefined}>
        {/* back layer: hair behind head, hood */}
        <g transform={headT}>
          <HairBack style={cfg.hair} c={hc} />
        </g>
        {outfit === 'hoodie' && <path d={`M-9.4 ${sy + 2} C-12.4 ${sy - 6.4} 12.4 ${sy - 6.4} 9.4 ${sy + 2}Z`} fill={shade(oc, -0.12)} {...tol(oc)} />}

        {/* legs */}
        {sitting ? (
          <g>
            {[-1, 1].map((s) => (
              <g key={s}>
                <Limb d={`M${s * 4.3} -8 L${s * 4.1} -2.8`} c={outfit === 'pajamas' ? oc : legC} w={4.6} />
                {outfit === 'dress' && <Limb d={`M${s * 4.12} -5.2 L${s * 4.1} -2.8`} c="#fffaf3" w={4.4} />}
                <Shoe x={s * 4.3} outfit={outfit} accent={oc} />
              </g>
            ))}
          </g>
        ) : (
          <g>
            {leg(-3.5, walking ? 'anim-step' : undefined)}
            {leg(3.5, walking ? 'anim-step anim-step-b' : undefined)}
          </g>
        )}

        {/* torso, arms, props */}
        <g transform={`translate(0 ${sy})`}>
          <g className="anim-breathe" style={pose === 'sleep' ? { animationDuration: '5s' } : undefined}>
            <OutfitBody outfit={outfit} c={oc} L={L} />
            {/* form shading: away-from-light side of the torso + soft shadow under the chin */}
            {outfit !== 'dress' && (
              <path d={`M8 0.5 C9.6 0.5 10 2.5 10.1 4 L10.6 ${L - 1.6} Q10.6 ${L + 0.4} 8.6 ${L + 0.4} L4.6 ${L + 0.4} Q7.4 ${L * 0.55} 5 2.2 Z`} fill={shade(oc, -0.4)} opacity={0.16} />
            )}
            <ellipse cx={0} cy={1.3} rx={4.8} ry={1.5} fill={shade(outfit === 'dress' ? skin : oc, -0.4)} opacity={0.22} />
            {sitting && (
              <g>
                {[-1, 1].map((s) => (
                  <ellipse key={s} cx={s * 4.4} cy={L - 0.6} rx={4.5} ry={3.3} fill={outfit === 'dress' ? oc : legC} {...tol(outfit === 'dress' ? oc : legC)} />
                ))}
              </g>
            )}
            {cfg.accessory === 'scarf' && <Scarf />}
            {/* arms */}
            {walking ? (
              <>
                <g className="anim-swing">{armNode(L_ARM, -1)}{hand(L_ARM.hand)}</g>
                <g className="anim-swing anim-swing-b">{armNode(R_ARM, 1)}{hand(R_ARM.hand)}</g>
              </>
            ) : (
              <>
                {armNode(L_ARM, -1)}
                {P.r === 'up' && pose === 'wave' ? (
                  <g className="anim-wave">
                    {armNode(R_ARM, 1)}
                    {hand(R_ARM.hand)}
                  </g>
                ) : P.r !== 'eat' ? (
                  armNode(R_ARM, 1)
                ) : null}
                {/* props held in front of the body */}
                {(pose === 'read' || pose === 'study') && <OpenBook y={pose === 'study' ? 8.8 : 6.6} />}
                {pose === 'sleep' && (
                  <g>
                    <rect x={-8.6} y={2.8} width={17.2} height={10} rx={4} fill="#dcd1f6" {...tol('#dcd1f6')} />
                    <path d="M1.6 5.6 a2.6 2.6 0 1 0 2.2 4 a2 2 0 1 1 -2.2 -4z" fill="#ffe08a" />
                    <path d="M-6 4.6 q2 -1 4 -0.6" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" strokeLinecap="round" />
                  </g>
                )}
                {hand(L_ARM.hand)}
                {P.r !== 'eat' && !(P.r === 'up' && pose === 'wave') && hand(R_ARM.hand)}
                {pose === 'study' && (
                  <g>
                    <path d="M5.8 9.6 L9.4 4.4" stroke="#ffd86b" strokeWidth={1.4} strokeLinecap="round" />
                    <path d="M9 5 L9.6 4.1" stroke="#f7a7bf" strokeWidth={1.4} strokeLinecap="round" />
                    {hand(R_ARM.hand)}
                  </g>
                )}
              </>
            )}
          </g>
        </g>

        {/* head */}
        <g transform={headT}>
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 12.9} cy={2.4} r={2.7} fill={skin} {...tol(skin)} />
              <path d={`M${s * 12.6} 1.4 q${s * 1} 1 0 2.2`} stroke={shade(skin, -0.25)} strokeWidth={0.7} fill="none" strokeLinecap="round" />
            </g>
          ))}
          <ellipse cx={0} cy={0} rx={13.4} ry={12.6} fill={skin} {...tol(skin)} />
          <AvatarFace cfg={cfg} pose={pose} />
          <HairFront style={cfg.hair} c={hc} />
          <HeadAccessory a={cfg.accessory} />
        </g>

        {/* snack arm goes over the chin */}
        {P.r === 'eat' && (
          <g transform={`translate(0 ${sy})`}>
            {armNode(R_ARM, 1)}
            {snack === 'mug' ? (
              <g>
                <path d="M8.4 -6.4 a2.2 2.2 0 1 1 0 3.6" stroke="#f7a7bf" strokeWidth={1.1} fill="none" />
                <path d="M2.8 -8.6 h5.8 v5.2 q0 1.8 -1.8 1.8 h-2.2 q-1.8 0 -1.8 -1.8z" fill="#f7a7bf" {...tol('#f7a7bf')} />
                <ellipse cx={5.7} cy={-8.6} rx={2.9} ry={0.9} fill="#b98458" />
                <path d="M4.6 -10.4 q-1 -1.4 0 -2.8 M6.8 -10.6 q-1 -1.4 0 -2.8" stroke="#fff" strokeOpacity={0.75} strokeWidth={0.8} fill="none" strokeLinecap="round" className="anim-steam" />
              </g>
            ) : (
              <g>
                <circle cx={5.6} cy={-5.4} r={3.3} fill="#e0ad7c" {...tol('#e0ad7c')} />
                <circle cx={4.6} cy={-6.2} r={0.6} fill="#7a5a4f" />
                <circle cx={6.6} cy={-4.6} r={0.6} fill="#7a5a4f" />
                <circle cx={5.4} cy={-3.8} r={0.5} fill="#7a5a4f" />
                <path d="M3.8 -7.6 q1.2 -1 2.6 -0.8" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} fill="none" strokeLinecap="round" />
              </g>
            )}
            {hand(R_ARM.hand)}
          </g>
        )}

        {/* effects */}
        {pose === 'sleep' && <Zzz x={12} y={hy - 12} size={8} />}
        {pose === 'cheer' && (
          <g>
            <Sparkle x={-17} y={hy - 8} s={2.6} className="anim-twinkle" />
            <Sparkle x={18} y={hy - 12} s={2.2} c="#f7a7bf" className="anim-twinkle" style={{ animationDelay: '-1.2s' }} />
            <Sparkle x={-12} y={hy - 18} s={1.6} c="#9fd3f0" className="anim-twinkle" style={{ animationDelay: '-0.6s' }} />
          </g>
        )}
      </g>
    </g>
  );
}

function OpenBook({ y }: { y: number }) {
  const cover = '#c6b3f2';
  return (
    <g transform={`translate(0 ${y})`}>
      <path d="M0 -3 C-3 -4.6 -6.6 -4.4 -9 -3.4 V4.8 C-6.6 3.8 -3 3.8 0 5.4 C3 3.8 6.6 3.8 9 4.8 V-3.4 C6.6 -4.4 3 -4.6 0 -3Z" fill={cover} {...tol(cover)} />
      <path d="M0 -2.4 C-2.8 -3.8 -5.8 -3.6 -8 -2.8 V4 C-5.8 3.2 -2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
      <path d="M0 -2.4 C2.8 -3.8 5.8 -3.6 8 -2.8 V4 C5.8 3.2 2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
      <path d="M-6.6 -1 q2.4 -0.8 5 0 M-6.6 1 q2.4 -0.8 5 0 M1.6 -1 q2.4 -0.8 5 0 M1.6 1 q2.4 -0.8 3.4 -0.2" stroke="#9aa59d" strokeOpacity={0.6} strokeWidth={0.5} fill="none" />
      <path d="M2.4 4.2 v3 l0.8 -0.8 0.8 0.8 v-3.2" fill="#ef6f86" />
    </g>
  );
}

/* ═════════════════════════ Companions ═════════════════════════ */

export type CompanionKind = 'cat' | 'bunny' | 'penguin' | 'bear' | 'star' | 'cloud' | 'dog' | 'fox' | 'duckling';
export type Mood = 'idle' | 'sleep' | 'happy' | 'focus' | 'break' | 'cheer' | 'walk';
export const MOODS: Mood[] = ['idle', 'walk', 'focus', 'break', 'sleep', 'happy', 'cheer'];

export const COMPANIONS: Array<{ kind: CompanionKind; name: string; color: string; price: number; blurb: string }> = [
  { kind: 'cat', name: 'Mochi the Cat', color: '#ffd2ad', price: 0, blurb: 'Naps in sunbeams, purrs at good notes.' },
  { kind: 'bunny', name: 'Puff the Bunny', color: '#fff1e6', price: 0, blurb: 'Hops over to cheer every finished task.' },
  { kind: 'penguin', name: 'Pip the Penguin', color: '#7d93c4', price: 0, blurb: 'Waddles beside you during breaks.' },
  { kind: 'bear', name: 'Bun the Bear', color: '#d9a77c', price: 120, blurb: 'Gives the coziest hugs after long days.' },
  { kind: 'star', name: 'Twinkle the Star', color: '#ffe08a', price: 0, blurb: 'Glows a little brighter when you focus.' },
  { kind: 'cloud', name: 'Nimbus the Cloud', color: '#eef3fb', price: 150, blurb: 'Floats softly and hums rainy lullabies.' },
  { kind: 'dog', name: 'Biscuit the Puppy', color: '#f1cf9f', price: 100, blurb: 'Wags so hard at every streak, the whole room wiggles.' },
  { kind: 'fox', name: 'Maple the Fox', color: '#f4a066', price: 180, blurb: 'Curls up by the window and guards your quiet hours.' },
  { kind: 'duckling', name: 'Sunny the Duckling', color: '#ffe08a', price: 80, blurb: 'Still wearing its eggshell — learning right alongside you.' },
];

type Anchor = { top: [number, number]; bow: [number, number]; neck: [number, number] };
const ANCHORS: Record<CompanionKind, Anchor> = {
  cat: { top: [0, -22.6], bow: [5.4, -21.6], neck: [-8.6, 6] },
  bunny: { top: [0, -22.4], bow: [-3.8, -21.6], neck: [-8.4, 6] },
  penguin: { top: [0, -24.2], bow: [4.6, -22.6], neck: [-10.2, 8.6] },
  bear: { top: [0, -23.4], bow: [6.8, -21.4], neck: [-8.6, 6.6] },
  star: { top: [0, -26.6], bow: [6.4, -21], neck: [-11, 5] },
  cloud: { top: [2, -23.4], bow: [-7, -20.6], neck: [-8.2, 8] },
  dog: { top: [0, -22.8], bow: [4.6, -22], neck: [-8.4, 6] },
  fox: { top: [0, -23], bow: [5.2, -22], neck: [-8.6, 5.8] },
  duckling: { top: [0.6, -22.8], bow: [4.4, -21.4], neck: [-9, 5.8] },
};

/** Companion eyes for a mood, centred at (0, y). */
function CEyes({ mood, y, gap = 3.6, k = 1 }: { mood: Mood; y: number; gap?: number; k?: number }) {
  if (mood === 'sleep' || mood === 'break') {
    return (
      <path
        d={`M${-gap - 1.6 * k} ${y} Q${-gap} ${y + 1.6 * k} ${-gap + 1.6 * k} ${y} M${gap - 1.6 * k} ${y} Q${gap} ${y + 1.6 * k} ${gap + 1.6 * k} ${y}`}
        stroke={INK}
        strokeWidth={1}
        fill="none"
        strokeLinecap="round"
      />
    );
  }
  if (mood === 'happy') {
    return (
      <path
        d={`M${-gap - 1.6 * k} ${y + 0.6} Q${-gap} ${y - 1.6 * k} ${-gap + 1.6 * k} ${y + 0.6} M${gap - 1.6 * k} ${y + 0.6} Q${gap} ${y - 1.6 * k} ${gap + 1.6 * k} ${y + 0.6}`}
        stroke={INK}
        strokeWidth={1.1}
        fill="none"
        strokeLinecap="round"
      />
    );
  }
  const big = mood === 'cheer' ? 1.15 : 1;
  const dy = mood === 'focus' ? 0.6 : 0;
  const eye = (x: number) => (
    <g key={x}>
      <ellipse cx={x} cy={y + dy} rx={1.35 * k * big} ry={1.75 * k * big} fill={INK} />
      {/* warm lower glow gives the eye depth without adding a gradient */}
      <ellipse cx={x} cy={y + dy + 0.75 * k * big} rx={0.85 * k * big} ry={0.6 * k * big} fill="#7a5f52" opacity={0.75} />
      <circle cx={x - 0.42 * k} cy={y + dy - 0.72 * k} r={0.68 * k} fill="#fff" />
      <circle cx={x + 0.5 * k} cy={y + dy + 0.55 * k} r={0.3 * k} fill="#fff" opacity={0.9} />
    </g>
  );
  return <g className="anim-blink">{[eye(-gap), eye(gap)]}</g>;
}

function Cheeks({ y, gap = 6, o = 0.55, r = 1.7 }: { y: number; gap?: number; o?: number; r?: number }) {
  return (
    <g>
      <ellipse cx={-gap} cy={y} rx={r} ry={r * 0.68} fill={BLUSH} opacity={o} />
      <ellipse cx={gap} cy={y} rx={r} ry={r * 0.68} fill={BLUSH} opacity={o} />
    </g>
  );
}

/** Mouth for furry companions. `style` is the resting shape. */
function CMouth({ mood, y, style }: { mood: Mood; y: number; style: 'w' | 'y' | 'smile' }) {
  if (mood === 'happy' || mood === 'cheer') {
    const w = mood === 'cheer' ? 1.8 : 1.4;
    return (
      <g>
        <path d={`M${-w} ${y - 0.2} H${w} Q${w} ${y + 2.2 * (w / 1.4)} 0 ${y + 2.2 * (w / 1.4)} Q${-w} ${y + 2.2 * (w / 1.4)} ${-w} ${y - 0.2}Z`} fill={MOUTH} />
        <ellipse cx={0} cy={y + 1.5 * (w / 1.4)} rx={w * 0.55} ry={0.55} fill={TONGUE} />
      </g>
    );
  }
  if (mood === 'sleep') return <ellipse cx={0.3} cy={y + 0.5} rx={0.6} ry={0.7} fill={MOUTH} opacity={0.8} />;
  const s = { stroke: INK, strokeWidth: 0.8, fill: 'none', strokeLinecap: 'round' as const };
  if (style === 'w') return <path d={`M-1.8 ${y} Q-0.9 ${y + 1} 0 ${y} Q0.9 ${y + 1} 1.8 ${y}`} {...s} />;
  if (style === 'y') return <path d={`M0 ${y - 0.6} v0.7 M0 ${y + 0.1} q-0.9 0.9 -1.7 0.2 M0 ${y + 0.1} q0.9 0.9 1.7 0.2`} {...s} />;
  return <path d={`M-1.4 ${y} Q0 ${y + 1.4} 1.4 ${y}`} {...s} />;
}

/** Front paws: resting on the ground, holding a book, or raised in a cheer. */
function Paws({ c, mood, rest = [3, -1.4] }: { c: string; mood: Mood; rest?: [number, number] }) {
  if (mood === 'cheer') {
    return (
      <g>
        {[-1, 1].map((s) => (
          <g key={s}>
            <Limb d={`M${s * 6} -8 Q${s * 9} -9 ${s * 10} -12.4`} c={c} w={3} />
            <circle cx={s * 10.1} cy={-12.8} r={1.9} fill={c} {...tol(c)} />
          </g>
        ))}
      </g>
    );
  }
  const [gx, y] = mood === 'focus' ? [4.8, -6.2] : rest;
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s}>
          <ellipse cx={s * gx} cy={y} rx={2.3} ry={1.7} fill={c} {...tol(c)} />
          <path d={`M${s * gx - 0.6} ${y + 0.2} v1.1 M${s * gx + 0.6} ${y + 0.2} v1.1`} stroke={shade(c, -0.4)} strokeOpacity={0.5} strokeWidth={0.5} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

function MiniBook() {
  const cover = '#9fd3f0';
  return (
    <g>
      <path d="M0 -8.6 C-2.4 -9.6 -5.2 -9.4 -7 -8.8 V-3.2 C-5.2 -3.8 -2.4 -3.8 0 -2.8 C2.4 -3.8 5.2 -3.8 7 -3.2 V-8.8 C5.2 -9.4 2.4 -9.6 0 -8.6Z" fill={cover} {...tol(cover)} />
      <path d="M0 -8 C-2 -9 -4.4 -8.8 -6 -8.2 V-3.8 C-4.4 -4.4 -2 -4.4 0 -3.4Z M0 -8 C2 -9 4.4 -8.8 6 -8.2 V-3.8 C4.4 -4.4 2 -4.4 0 -3.4Z" fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
      <path d="M-4.8 -6.8 h3.4 M-4.8 -5.4 h3 M1.4 -6.8 h3.4 M1.4 -5.4 h2.4" stroke="#9aa59d" strokeOpacity={0.6} strokeWidth={0.45} />
    </g>
  );
}

const STAR_PATH = (() => {
  const cx = 0;
  const cy = -15.6;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 12.4 : 6.6;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  const f = (n: number) => n.toFixed(2);
  let d = '';
  pts.forEach((p, i) => {
    const prev = pts[(i + 9) % 10];
    const next = pts[(i + 1) % 10];
    const k = i % 2 === 0 ? 0.26 : 0.14;
    const a = [p[0] + (prev[0] - p[0]) * k, p[1] + (prev[1] - p[1]) * k];
    const b = [p[0] + (next[0] - p[0]) * k, p[1] + (next[1] - p[1]) * k];
    d += `${i === 0 ? 'M' : 'L'}${f(a[0])} ${f(a[1])} Q${f(p[0])} ${f(p[1])} ${f(b[0])} ${f(b[1])} `;
  });
  return `${d}Z`;
})();

function CompanionBody({ kind, c, mood, accessory }: { kind: CompanionKind; c: string; mood: Mood; accessory?: string }) {
  const o = tol(c);
  const cheer = mood === 'cheer';
  switch (kind) {
    case 'cat': {
      const stripe = shade(c, -0.22);
      return (
        <g>
          <g className="anim-wag" style={{ animationDuration: '2.6s' }}>
            <Limb d="M5 -3.6 C11 -3 13.6 -8 11.4 -13.4" c={c} w={3.2} />
            <path d="M12.6 -10.6 l-2.4 0.4 M12.2 -12.8 l-2.2 0.6" stroke={stripe} strokeWidth={1} strokeLinecap="round" />
          </g>
          <path d="M-7.8 -2 C-8.8 -8 -5 -11.6 0 -11.6 C5 -11.6 8.8 -8 7.8 -2 C7.4 0.2 4 0.6 0 0.6 C-4 0.6 -7.4 0.2 -7.8 -2Z" fill={c} {...o} />
          <ellipse cx={0} cy={-4.6} rx={4} ry={3.4} fill="#fff3e6" />
          <path d="M-7.6 -18.4 L-7.2 -25.6 Q-6.8 -26.4 -6.1 -25.9 L-1.6 -22.4Z" fill={c} {...o} />
          <path d="M-6.4 -20.6 L-6.3 -24.2 L-3.6 -22.2Z" fill={BLUSH} />
          <g className="anim-twitch">
            <path d="M7.6 -18.4 L7.2 -25.6 Q6.8 -26.4 6.1 -25.9 L1.6 -22.4Z" fill={c} {...o} />
            <path d="M6.4 -20.6 L6.3 -24.2 L3.6 -22.2Z" fill={BLUSH} />
          </g>
          <ellipse cx={0} cy={-15.2} rx={9} ry={8.2} fill={c} {...o} />
          <path d="M-1.6 -22.8 v2 M0 -23.2 v2.4 M1.6 -22.8 v2" stroke={stripe} strokeWidth={1} strokeLinecap="round" />
          <path d="M-6.6 -19.6 Q-4.6 -21.8 -1.6 -22.2" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <ellipse cx={0} cy={-12.2} rx={3.2} ry={2.2} fill="#fff3e6" />
          <CEyes mood={mood} y={-15.6} gap={3.8} />
          <Cheeks y={-12.6} gap={5.8} />
          <path d="M-0.9 -13.2 H0.9 L0 -12.3Z" fill="#f08aa6" />
          <CMouth mood={mood} y={-11.8} style="w" />
          <path d="M-5 -12.6 l-3.6 -0.6 M-5 -11.6 l-3.6 0.4 M5 -12.6 l3.6 -0.6 M5 -11.6 l3.6 0.4" stroke={shade(c, -0.4)} strokeOpacity={0.55} strokeWidth={0.5} strokeLinecap="round" />
          <Paws c={c} mood={mood} />
        </g>
      );
    }
    case 'bunny': {
      const inner = '#f7c1d3';
      return (
        <g>
          <circle cx={7.8} cy={-3.4} r={2.8} fill="#fff" {...tol('#e9e2d6')} />
          <path d="M-4.8 -21 C-6.8 -26 -6.6 -30.4 -4.2 -30.4 C-1.8 -30.4 -1.4 -26 -2.2 -21.4Z" fill={c} {...tol('#e9e2d6')} />
          <path d="M-4.2 -22 C-5.2 -25.6 -5 -28.4 -4 -28.4 C-3 -28.4 -2.8 -25.6 -3.2 -22Z" fill={inner} />
          <g className="anim-twitch">
            <path d="M2.2 -21.6 C1.8 -26 3.4 -28.8 6 -29.2 C9 -29.6 10.6 -27.6 9.4 -26.2 C8.4 -25 6.2 -25.6 4.8 -21.2Z" fill={c} {...tol('#e9e2d6')} />
            <path d="M3.2 -22 C3.2 -25 4.4 -27 6.2 -27.6 C7.4 -27.8 8 -27.2 7.6 -26.6 C6.4 -26.4 5.2 -25 4.4 -22Z" fill={inner} />
          </g>
          <ellipse cx={0} cy={-5.8} rx={8.6} ry={6.4} fill={c} {...tol('#e9e2d6')} />
          <ellipse cx={0} cy={-15} rx={8.6} ry={8} fill={c} {...tol('#e9e2d6')} />
          <path d="M-1 -22.6 q1 -1.8 2.4 -0.6" stroke={shade('#e9e2d6', -0.3)} strokeOpacity={0.6} strokeWidth={0.7} fill="none" strokeLinecap="round" />
          <path d="M-6.4 -19.2 Q-4.4 -21.6 -1.4 -22" stroke="#fff" strokeOpacity={0.9} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <CEyes mood={mood} y={-15.4} gap={3.6} />
          <Cheeks y={-12.6} gap={5.6} o={0.7} r={1.9} />
          <ellipse cx={0} cy={-12.9} rx={0.9} ry={0.65} fill="#f08aa6" />
          <CMouth mood={mood} y={-11.8} style="y" />
          {mood !== 'happy' && mood !== 'cheer' && mood !== 'sleep' && <rect x={-0.7} y={-11} width={1.4} height={1.1} rx={0.3} fill="#fff" {...tol('#e9e2d6', 0.6)} />}
          {[-1, 1].map((s) => (
            <ellipse key={s} cx={s * 4.4} cy={-0.5} rx={3.2} ry={1.8} fill={c} {...tol('#e9e2d6')} />
          ))}
          <Paws c={c} mood={mood} rest={[2.6, -2.6]} />
        </g>
      );
    }
    case 'penguin': {
      const belly = '#fffaf3';
      const beak = '#f6a84b';
      const flipper = (s: number) =>
        cheer ? (
          <path key={s} d={`M${s * 9.4} -15 C${s * 13} -18 ${s * 14.6} -22 ${s * 13.6} -23.4 C${s * 12.4} -23 ${s * 10.6} -20 ${s * 9.6} -17.6Z`} fill={shade(c, -0.1)} {...o} />
        ) : (
          <g key={s} className="anim-paddle" style={{ transformOrigin: s < 0 ? 'top right' : 'top left', animationDelay: s > 0 ? '-0.8s' : undefined }}>
            <path d={`M${s * 9.6} -13 C${s * 13.2} -10 ${s * 13.6} -6 ${s * 12.4} -4.4 C${s * 11.4} -4.8 ${s * 10} -7 ${s * 9.4} -9Z`} fill={shade(c, -0.1)} {...o} />
          </g>
        );
      return (
        <g>
          {[-1, 1].map(flipper)}
          <path d="M0 -24.6 C7.6 -24.6 10.4 -17 10.2 -10 C10 -3.4 6.6 0.2 0 0.2 C-6.6 0.2 -10 -3.4 -10.2 -10 C-10.4 -17 -7.6 -24.6 0 -24.6Z" fill={c} {...o} />
          <path d="M0 -19.2 C-1.6 -21.6 -7.6 -21.4 -7.6 -15.6 C-7.6 -12.4 -6.6 -9.6 -6.8 -6 C-6.6 -2.4 -3.8 -0.8 0 -0.8 C3.8 -0.8 6.6 -2.4 6.8 -6 C6.6 -9.6 7.6 -12.4 7.6 -15.6 C7.6 -21.4 1.6 -21.6 0 -19.2Z" fill={belly} />
          <path d="M-1.2 -24.4 q-0.6 -2.6 1 -3.4 M0.6 -24.4 q0.6 -2 2 -2.4" stroke={c} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <path d="M-6.6 -20.4 Q-4.4 -23.2 -1 -23.8" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
          <CEyes mood={mood} y={-15.2} gap={3.5} />
          <Cheeks y={-12.4} gap={5.2} o={0.65} />
          {mood === 'happy' || cheer ? (
            <g>
              <path d="M-1.9 -12.9 Q0 -13.9 1.9 -12.9 L0 -11.7Z" fill={beak} {...tol(beak)} />
              <path d="M-1.4 -11.4 L1.4 -11.4 L0 -9.8Z" fill={shade(beak, -0.1)} {...tol(beak)} />
            </g>
          ) : (
            <path d="M-1.9 -12.8 Q0 -13.8 1.9 -12.8 L0 -10.8Z" fill={beak} {...tol(beak)} />
          )}
          <ellipse cx={-3.4} cy={-0.1} rx={2.7} ry={1.2} fill={beak} {...tol(beak)} />
          <ellipse cx={3.4} cy={-0.1} rx={2.7} ry={1.2} fill={beak} {...tol(beak)} />
        </g>
      );
    }
    case 'bear': {
      const cream = '#f6e3c6';
      const ear = (s: number) => (
        <g key={s} className={s > 0 ? 'anim-twitch' : undefined}>
          <circle cx={s * 6.8} cy={-21.6} r={3.4} fill={c} {...o} />
          <circle cx={s * 6.8} cy={-21.4} r={1.8} fill={shade(cream, -0.05)} />
        </g>
      );
      return (
        <g>
          {[-1, 1].map(ear)}
          <ellipse cx={0} cy={-5.8} rx={9.2} ry={6.6} fill={c} {...o} />
          <ellipse cx={0} cy={-4.8} rx={4.6} ry={3.8} fill={cream} />
          {mood !== 'cheer' && mood !== 'focus' && [-1, 1].map((s) => <ellipse key={s} cx={s * 7.8} cy={-6.4} rx={2} ry={3} fill={c} {...o} />)}
          <ellipse cx={0} cy={-15.4} rx={9.4} ry={8.4} fill={c} {...o} />
          <path d="M-7 -19.8 Q-4.8 -22.6 -1.4 -23" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <ellipse cx={0} cy={-12.2} rx={3.8} ry={2.8} fill={cream} />
          <CEyes mood={mood} y={-16} gap={4} />
          <Cheeks y={-12.8} gap={6.2} />
          <ellipse cx={0} cy={-13.3} rx={1.5} ry={1.05} fill="#5b4036" />
          <circle cx={-0.5} cy={-13.6} r={0.35} fill="#fff" />
          <CMouth mood={mood} y={-11.4} style="w" />
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 5} cy={-2} r={2.7} fill={c} {...o} />
              <circle cx={s * 5} cy={-1.8} r={1.4} fill={cream} />
            </g>
          ))}
          {(mood === 'cheer' || mood === 'focus') && <Paws c={c} mood={mood} />}
        </g>
      );
    }
    case 'star':
      return (
        <g>
          <circle cx={0} cy={-15.6} r={14} fill="#fff3b0" opacity={mood === 'focus' ? 0.55 : 0.3} className="anim-glow" />
          <path d={STAR_PATH} fill={c} {...tol(c)} />
          <path d="M-3.4 -23.4 L-1.4 -26.4" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.1} strokeLinecap="round" />
          <CEyes mood={mood} y={-16} gap={3.2} />
          <Cheeks y={-13.4} gap={5.2} o={0.6} />
          <CMouth mood={mood} y={-12.8} style="smile" />
          <Sparkle x={-11} y={-25} s={1.6} c="#fff3b0" className="anim-twinkle" />
          <Sparkle x={11.4} y={-8} s={1.3} c="#fff3b0" className="anim-twinkle" style={{ animationDelay: '-1.3s' }} />
        </g>
      );
    case 'cloud': {
      const rainy = mood === 'sleep' || mood === 'break';
      return (
        <g>
          {(mood === 'happy' || cheer) && (
            <g opacity={0.9}>
              <path d="M-16 -6 A9 9 0 0 1 -4 -16" stroke="#f7a7bf" strokeWidth={1.6} fill="none" strokeLinecap="round" />
              <path d="M-14 -6 A7 7 0 0 1 -4.6 -14" stroke="#ffe08a" strokeWidth={1.6} fill="none" strokeLinecap="round" />
              <path d="M-12 -6 A5 5 0 0 1 -5.2 -12" stroke="#a8dcb6" strokeWidth={1.6} fill="none" strokeLinecap="round" />
            </g>
          )}
          <path
            d="M-11.6 -7.4 C-15.6 -7.6 -16.2 -13.6 -12 -14.4 C-12.4 -19.6 -6.4 -21.8 -3.6 -18.4 C-1.6 -23.8 7 -23.4 7.8 -17.4 C12.2 -18.2 15 -13.4 12.4 -10.6 C15 -9 13.6 -5 10.6 -5.2 C8.6 -3 4.4 -3.2 3.2 -4.6 C1.2 -2.8 -3.2 -2.8 -4.6 -4.6 C-6.4 -3 -10.2 -3.4 -11.6 -7.4Z"
            fill={c}
            {...tol('#c9d4e6')}
          />
          <path d="M-10.6 -14.6 Q-9 -18 -5.6 -18.2 M-1.4 -19.8 Q1 -21.8 4 -21" stroke="#fff" strokeWidth={1.2} fill="none" strokeLinecap="round" />
          <CEyes mood={mood} y={-12.4} gap={3.6} />
          <Cheeks y={-9.8} gap={6} o={0.7} />
          <CMouth mood={mood} y={-9.4} style="smile" />
          {rainy && (
            <g fill="#9fd3f0">
              <path d="M-5 0 q-1 1.4 0 2 q1 -0.6 0 -2z" className="anim-twinkle" />
              <path d="M1 1.4 q-1 1.4 0 2 q1 -0.6 0 -2z" className="anim-twinkle" style={{ animationDelay: '-0.9s' }} />
              <path d="M6 0 q-1 1.4 0 2 q1 -0.6 0 -2z" className="anim-twinkle" style={{ animationDelay: '-1.7s' }} />
            </g>
          )}
        </g>
      );
    }
    case 'dog': {
      const ear = '#b98458';
      const muzzle = '#fffaf3';
      return (
        <g>
          <g className="anim-wag" style={{ animationDuration: mood === 'happy' || cheer ? '0.35s' : '0.9s' }}>
            <Limb d="M6 -5.6 C9.6 -6.6 11 -10 10.6 -13" c={c} w={3} />
          </g>
          <ellipse cx={0} cy={-5.8} rx={8.4} ry={6.4} fill={c} {...o} />
          <path d="M-3.4 -10.6 Q0 -5 3.4 -10.6 Q4.2 -3.6 0 -2.2 Q-4.2 -3.6 -3.4 -10.6Z" fill={muzzle} />
          <ellipse cx={0} cy={-15.2} rx={8.8} ry={8} fill={c} {...o} />
          <ellipse cx={3.8} cy={-16.6} rx={3} ry={2.6} fill={shade(c, -0.14)} />
          <path d="M-6.4 -19.6 Q-4.4 -22 -1.4 -22.4" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <ellipse cx={0} cy={-12} rx={3.6} ry={2.6} fill={muzzle} />
          <CEyes mood={mood} y={-15.6} gap={3.8} />
          <Cheeks y={-12.4} gap={6.2} />
          <ellipse cx={0} cy={-13.2} rx={1.5} ry={1.05} fill="#5b4036" />
          <circle cx={-0.5} cy={-13.5} r={0.35} fill="#fff" />
          {mood === 'happy' || cheer ? (
            <CMouth mood={mood} y={-11.6} style="w" />
          ) : (
            <g>
              <CMouth mood={mood} y={-11.4} style="w" />
              {mood !== 'sleep' && <path d="M-0.8 -10.8 q0.8 2 1.6 0" fill={TONGUE} />}
            </g>
          )}
          {/* floppy ears hang over the head */}
          <path d="M-6.4 -21 C-10.6 -22 -12.6 -17 -11.6 -12.4 C-11 -10 -8.6 -10.2 -8.2 -12.4 C-7.8 -15 -7 -17.6 -5 -19.8Z" fill={ear} {...tol(ear)} />
          <g className="anim-twitch" style={{ transformOrigin: 'top center' }}>
            <path d="M6.4 -21 C10.6 -22 12.6 -17 11.6 -12.4 C11 -10 8.6 -10.2 8.2 -12.4 C7.8 -15 7 -17.6 5 -19.8Z" fill={ear} {...tol(ear)} />
          </g>
          {accessory !== 'scarf' && (
            <g>
              <path d="M-6 -8.8 Q0 -6.6 6 -8.8 L6 -7.4 Q0 -5.2 -6 -7.4Z" fill="#ef6f86" {...tol('#ef6f86')} />
              <circle cx={0} cy={-5.4} r={1.3} fill="#f2bd4b" {...tol('#f2bd4b')} />
            </g>
          )}
          <Paws c={c} mood={mood} />
        </g>
      );
    }
    case 'fox': {
      const white = '#fffaf3';
      const dark = '#7a5a4f';
      return (
        <g>
          <g className="anim-wag" style={{ animationDuration: '3.2s' }}>
            <path d="M5.6 -3 C12 -2 16.6 -7 15.4 -14 C14.6 -18.6 11 -19.6 9.6 -17.4 C11.6 -13 10.4 -8 5 -6.4Z" fill={c} {...o} />
            <path d="M15.4 -14 C14.6 -18.6 11 -19.6 9.6 -17.4 C11 -15.6 12.6 -14.2 15.4 -14Z" fill={white} {...tol(c)} />
          </g>
          <ellipse cx={0} cy={-5.6} rx={7.6} ry={6.2} fill={c} {...o} />
          <path d="M-3.6 -11 Q0 -6 3.6 -11 Q4 -4 0 -2.6 Q-4 -4 -3.6 -11Z" fill={white} />
          {[-1, 1].map((s) => (
            <g key={s} className={s > 0 ? 'anim-twitch' : undefined}>
              <path d={`M${s * 8.2} -17.6 L${s * 7.6} -27 Q${s * 7.2} -28 ${s * 6.4} -27.4 L${s * 1.8} -21.4Z`} fill={c} {...o} />
              <path d={`M${s * 7} -19.6 L${s * 6.9} -24.6 L${s * 3.6} -21.4Z`} fill={white} />
              <path d={`M${s * 7.7} -25.4 L${s * 7.6} -27 Q${s * 7.2} -28 ${s * 6.4} -27.4 L${s * 5.4} -26.2Z`} fill={dark} />
            </g>
          ))}
          <path d="M-9.2 -14 C-9.6 -20 -5 -23.4 0 -23.4 C5 -23.4 9.6 -20 9.2 -14 C10.6 -12.6 9.4 -10.2 7.6 -9.6 C5.4 -7.6 -5.4 -7.6 -7.6 -9.6 C-9.4 -10.2 -10.6 -12.6 -9.2 -14Z" fill={c} {...o} />
          <path d="M-9.4 -13.6 C-7 -14.6 -3.4 -13.6 0 -11.6 C3.4 -13.6 7 -14.6 9.4 -13.6 C10.4 -12.2 9.2 -10.2 7.6 -9.6 C5.4 -7.6 -5.4 -7.6 -7.6 -9.6 C-9.2 -10.2 -10.4 -12.2 -9.4 -13.6Z" fill={white} />
          <path d="M-6.4 -19.8 Q-4.4 -22.2 -1.4 -22.6" stroke="#fff" strokeOpacity={0.55} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <CEyes mood={mood} y={-15.8} gap={3.8} />
          <Cheeks y={-12.4} gap={6.4} />
          <ellipse cx={0} cy={-12.2} rx={1.15} ry={0.8} fill="#4b3a36" />
          <CMouth mood={mood} y={-10.9} style="w" />
          {[-1, 1].map((s) => (
            <ellipse key={s} cx={s * 3.6} cy={-0.5} rx={2.4} ry={1.6} fill={dark} {...tol(dark)} />
          ))}
          {(mood === 'cheer' || mood === 'focus') && <Paws c={dark} mood={mood} />}
        </g>
      );
    }
    case 'duckling': {
      const bill = '#f6a84b';
      const shell = '#fffaf3';
      const wing = (s: number) =>
        cheer ? (
          <path key={s} d={`M${s * 7.4} -11 C${s * 11} -12 ${s * 12.6} -16 ${s * 11.6} -18 C${s * 10} -17 ${s * 8.4} -14.6 ${s * 7.2} -13Z`} fill={shade(c, -0.08)} {...o} />
        ) : (
          <g key={s} className="anim-paddle" style={{ transformOrigin: s < 0 ? 'top right' : 'top left', animationDelay: s > 0 ? '-0.8s' : undefined }}>
            <path d={`M${s * 7.4} -9.6 C${s * 11} -9 ${s * 11.6} -5 ${s * 10} -3.2 C${s * 8.6} -4 ${s * 7.6} -6 ${s * 7.2} -7.6Z`} fill={shade(c, -0.08)} {...o} />
          </g>
        );
      return (
        <g>
          {[-1, 1].map(wing)}
          <ellipse cx={0} cy={-6.8} rx={8.4} ry={6.8} fill={c} {...o} />
          <circle cx={0} cy={-15.6} r={7.8} fill={c} {...o} />
          <path d="M-0.6 -23 C-2 -25.8 0.2 -27 1 -25 C1.6 -26.8 3.8 -26 2.6 -23.4" fill={c} {...o} />
          <path d="M-5.6 -19.8 Q-3.6 -22.4 -0.6 -22.8" stroke="#fff" strokeOpacity={0.65} strokeWidth={0.9} fill="none" strokeLinecap="round" />
          <CEyes mood={mood} y={-16.4} gap={3.3} k={1.08} />
          <Cheeks y={-13.4} gap={5} o={0.7} />
          {mood === 'happy' || cheer ? (
            <g>
              <path d="M-2.7 -13.2 Q0 -14.8 2.7 -13.2 Q0 -12.2 -2.7 -13.2Z" fill={bill} {...tol(bill)} />
              <path d="M-2 -12.4 Q0 -11.6 2 -12.4 Q0 -10.2 -2 -12.4Z" fill={shade(bill, -0.1)} {...tol(bill)} />
            </g>
          ) : (
            <path d="M-2.7 -12.9 Q0 -14.6 2.7 -12.9 Q0 -10.9 -2.7 -12.9Z" fill={bill} {...tol(bill)} />
          )}
          {/* the eggshell it still wears */}
          <path d="M-9.6 -6.4 L-7.6 -8 L-5.4 -6 L-3 -8.2 L-0.6 -6 L1.8 -8.2 L4.2 -6 L6.6 -8 L9.6 -6.4 C9.8 -1.6 6 0.4 0 0.4 C-6 0.4 -9.8 -1.6 -9.6 -6.4Z" fill={shell} {...tol('#e9dcc6')} />
          <circle cx={-4.6} cy={-3.2} r={0.7} fill="#e9dcc6" />
          <circle cx={3.4} cy={-2.2} r={0.55} fill="#e9dcc6" />
          <circle cx={6.2} cy={-4.4} r={0.45} fill="#e9dcc6" />
          <path d="M-8.2 -4.6 q0.4 2 2 3" stroke="#fff" strokeWidth={0.9} fill="none" strokeLinecap="round" />
        </g>
      );
    }
  }
}

function CompanionAccessory({ kind, accessory }: { kind: CompanionKind; accessory?: string }) {
  const A = ANCHORS[kind];
  if (accessory === 'bow') {
    const [x, y] = A.bow;
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d="M0 0 C-3 -3.6 -5.4 -0.8 -3.8 1.4 C-2.4 2.2 -0.8 0.8 0 0Z M0 0 C3 -3.6 5.4 -0.8 3.8 1.4 C2.4 2.2 0.8 0.8 0 0Z" fill="#ef6f86" {...tol('#ef6f86')} />
        <circle r={1.2} fill={shade('#ef6f86', -0.12)} />
      </g>
    );
  }
  if (accessory === 'hat') {
    const [x, y] = A.top;
    const h = '#9fd3f0';
    return (
      <g transform={`translate(${x} ${y})`}>
        <ellipse cx={0} cy={0} rx={6.4} ry={1.7} fill={h} {...tol(h)} />
        <path d="M-3.8 -0.2 C-3.8 -5.6 3.8 -5.6 3.8 -0.2Z" fill={h} {...tol(h)} />
        <path d="M-3.7 -1.4 H3.7" stroke="#ef6f86" strokeWidth={1.2} />
        <circle cx={2.6} cy={-1.8} r={1} fill="#ffe08a" />
        <path d="M-2.4 -3.4 q1 -1.2 2.4 -1.2" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (accessory === 'scarf') {
    const [y, w] = A.neck;
    const c = '#ef6f86';
    return (
      <g>
        <path d={`M${w * 0.4} ${y + 1} l2.6 0 l0.6 5 l-2.8 0.4z`} fill={shade(c, -0.08)} {...tol(c)} />
        <path d={`M${-w} ${y - 1.2} Q0 ${y + 1.4} ${w} ${y - 1.2} L${w} ${y + 1.2} Q0 ${y + 3.8} ${-w} ${y + 1.2}Z`} fill={c} {...tol(c)} />
        <path d={`M${-w * 0.5} ${y + 1.2} l0.4 -2 M0 ${y + 1.8} v-2 M${w * 0.5} ${y + 1.2} l-0.4 -2`} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.7} strokeLinecap="round" />
      </g>
    );
  }
  return null;
}

export function Companion({ kind, mood = 'idle', color, accessory }: { kind: CompanionKind; mood?: Mood; color?: string; accessory?: string }) {
  const info = COMPANIONS.find((k) => k.kind === kind) ?? COMPANIONS[0];
  const k = info.kind;
  const c = color ?? info.color;
  const floats = k === 'star' || k === 'cloud';
  const mover =
    mood === 'cheer' ? 'anim-hop' : mood === 'happy' ? 'anim-hop' : mood === 'walk' ? (floats ? 'anim-bob' : 'anim-waddle') : floats ? 'anim-bob' : undefined;
  const moverStyle: CSSProperties | undefined = mood === 'happy' ? { animationDuration: '1.6s' } : undefined;
  const breathe: CSSProperties | undefined = mood === 'sleep' ? { animationDuration: '5s' } : undefined;
  return (
    <g>
      <ellipse cx={0} cy={0} rx={floats ? 7 : 9.5} ry={floats ? 2.2 : 3} fill="#2f4a3a" opacity={floats ? 0.09 : 0.13} />
      <g className={mover} style={moverStyle}>
        <g className="anim-breathe" style={breathe}>
          <CompanionBody kind={k} c={c} mood={mood} accessory={accessory} />
          <CompanionAccessory kind={k} accessory={accessory} />
          {mood === 'focus' && (
            <g>
              <MiniBook />
              {(k === 'cat' || k === 'bunny' || k === 'dog' || k === 'bear') && <Paws c={c} mood="focus" />}
              {k === 'fox' && <Paws c="#7a5a4f" mood="focus" />}
            </g>
          )}
        </g>
      </g>
      {mood === 'break' && (
        <g>
          <path d="M-14.6 -4.4 h4.6 v3.4 a1.6 1.6 0 0 1 -1.6 1.6 h-1.4 a1.6 1.6 0 0 1 -1.6 -1.6z" fill="#f7a7bf" {...tol('#f7a7bf')} />
          <path d="M-10 -3.6 a1.3 1.3 0 0 1 0 2.4" stroke={shade('#f7a7bf', -0.3)} strokeWidth={0.8} fill="none" />
          <path d="M-13 -6 q-0.8 -1.2 0 -2.4 M-11.4 -6.4 q-0.8 -1.2 0 -2.4" stroke="#c9d4e6" strokeWidth={0.8} fill="none" strokeLinecap="round" className="anim-steam" />
        </g>
      )}
      {mood === 'sleep' && <Zzz x={9} y={-22} size={7} />}
      {mood === 'happy' && (
        <g className="anim-pop">
          <path d="M-13 -27 c-1 -1.4 -3 -0.4 -1.6 1 l1.6 1.4 1.6 -1.4 c1.4 -1.4 -0.6 -2.4 -1.6 -1z" fill="#f7a7bf" />
          <Sparkle x={13} y={-28} s={2} />
        </g>
      )}
      {mood === 'cheer' && (
        <g>
          <Sparkle x={-14} y={-26} s={2.2} className="anim-twinkle" />
          <Sparkle x={14} y={-29} s={1.8} c="#f7a7bf" className="anim-twinkle" style={{ animationDelay: '-1s' }} />
          <rect x={-10} y={-31} width={1.6} height={1} rx={0.3} fill="#9fd3f0" transform="rotate(25 -9 -30.5)" />
          <rect x={8} y={-33} width={1.6} height={1} rx={0.3} fill="#a8dcb6" transform="rotate(-20 9 -32.5)" />
          <rect x={-2} y={-34} width={1.6} height={1} rx={0.3} fill="#ffd86b" transform="rotate(40 -1 -33.5)" />
        </g>
      )}
    </g>
  );
}

/** Helper for UIs: renders a single portrait of a companion inside its own SVG. */
export function CompanionPortrait({ kind, mood = 'idle', accessory, size = 96, className }: { kind: CompanionKind; mood?: Mood; accessory?: string; size?: number; className?: string }) {
  return (
    <svg viewBox="-20 -34 40 38" width={size} height={(size * 38) / 40} className={className} aria-hidden>
      <Companion kind={kind} mood={mood} accessory={accessory} />
    </svg>
  );
}
