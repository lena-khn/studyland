/**
 * Original StudyLand avatars and companions (procedural SVG, feet anchored at 0,0).
 *
 * Chibi proportions (avatar ≈ 58 px tall, head ≈ 45%), flat soft fills with
 * one step of shading and NO outlines — the same language as the companions in
 * ./critters.tsx — light from the upper-left, small glossy eyes with two
 * catch-lights and rosy cheeks. The avatar is built from independent layers
 * (hair, top, bottoms, shoes, hat, glasses, bag, accessory) so every
 * combination renders without a dedicated image. Idle life (blink, breathe,
 * wag, twitch, hop) is done with CSS classes on plain <g> wrappers — never on
 * an element that also carries a `transform` attribute.
 */
import type { CSSProperties } from 'react';
import { Critter, type CritterKind, type CritterMood } from './critters';
import { shade } from './draw';
import { coatColor } from '@/features/plus/coats';

/* ───────── shared bits ───────── */
const INK = '#3a2b28';
const BLUSH = '#f79f9c';
/**
 * The avatar follows the companion art direction: no outlines, one step of
 * shading. `tol` used to add a tinted outline ring to every shape; it is kept
 * as a no-op so shapes stay readable at a glance in this file.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const tol = (_fill?: string, _opacity?: number) => ({});
const MOUTH = '#b4505f';
const TONGUE = '#f58ea0';

/** A limb or tail drawn as a round-capped stroke with a tinted outline ring. */
function Limb({ d, c, w = 4.6 }: { d: string; c: string; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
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
    <g fill="#9d86d6" fontWeight={800} fontFamily="Bricolage Grotesque Variable, Figtree Variable, sans-serif" aria-hidden>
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
export type Outfit = 'hoodie' | 'tee' | 'dress' | 'overalls' | 'sweater' | 'cardigan' | 'pajamas';
export type Bottom = 'auto' | 'pants' | 'shorts' | 'skirt';
export type ShoeStyle = 'auto' | 'sneakers' | 'boots' | 'maryjanes' | 'slippers';
export type Hat = 'none' | 'beanie' | 'sunhat' | 'cap' | 'beret' | 'bucket';
export type Glasses = 'none' | 'round' | 'square' | 'heart';
export type Bag = 'none' | 'backpack' | 'tote' | 'satchel';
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
  /* Optional layers (older saved avatars simply don't have them). */
  bottom?: Bottom;
  bottomColor?: string;
  shoes?: ShoeStyle;
  shoeColor?: string;
  hat?: Hat;
  hatColor?: string;
  glasses?: Glasses;
  bag?: Bag;
  bagColor?: string;
  /** 3D doll face: eye style and colour (older avatars fall back to the default lashes, near-black) */
  eyes?: EyeStyle;
  eyeColor?: string;
}

export type EyeStyle = 'lashes' | 'round' | 'sparkle' | 'gentle';
export const EYE_STYLES: EyeStyle[] = ['lashes', 'round', 'sparkle', 'gentle'];
export const EYE_COLORS = ['#231c22', '#4a3028', '#2f4a6b', '#355c45', '#5a3d6e', '#7a4a2a'];

export const SKIN_TONES = ['#ffe3cf', '#f6cfae', '#e4b08a', '#c98e66', '#9c6a4b', '#6f4a35'];
export const HAIR_COLORS = ['#5b4036', '#2f2626', '#c98b5a', '#f1d28b', '#e98aa9', '#9d86d6', '#7fb3a5', '#8a5a3c', '#e6e0d6'];
export const OUTFIT_COLORS = ['#f5b9cc', '#b9d8b5', '#d8c9f1', '#ffe5a3', '#bfdff0', '#ffd8c2', '#fffaf3', '#f2a7a0'];
export const HAIR_STYLES: HairStyle[] = ['bob', 'long', 'buns', 'short', 'curly', 'pony', 'braids', 'puffs'];
export const OUTFITS: Outfit[] = ['hoodie', 'tee', 'sweater', 'cardigan', 'dress', 'overalls', 'pajamas'];
export const BOTTOMS: Bottom[] = ['auto', 'pants', 'shorts', 'skirt'];
export const SHOE_STYLES: ShoeStyle[] = ['auto', 'sneakers', 'boots', 'maryjanes', 'slippers'];
export const HATS: Hat[] = ['none', 'beanie', 'sunhat', 'cap', 'beret', 'bucket'];
export const GLASSES: Glasses[] = ['none', 'round', 'square', 'heart'];
export const BAGS: Bag[] = ['none', 'backpack', 'tote', 'satchel'];
export const BOTTOM_COLORS = ['#8098c0', '#6f86b3', '#b08a6c', '#f5b9cc', '#b9d8b5', '#d8c9f1', '#fffaf3', '#5d6b62'];
export const ACCENT_COLORS = ['#f4735d', '#f7a7bf', '#ffd86b', '#8fd18a', '#9ed8f7', '#c6b3f2', '#fffaf3', '#8a5a3c'];
/** Older avatars stored glasses/beanie as the single "accessory"; read them as layers. */
export function wornHat(cfg: AvatarConfig): Hat {
  return cfg.hat ?? (cfg.accessory === 'beanie' ? 'beanie' : 'none');
}
export function wornGlasses(cfg: AvatarConfig): Glasses {
  return cfg.glasses ?? (cfg.accessory === 'glasses' ? 'round' : 'none');
}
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

export type Pose = 'stand' | 'sit' | 'study' | 'wave' | 'sleep' | 'walk' | 'read' | 'cheer' | 'eat' | 'wake' | 'cook' | 'garden' | 'build' | 'paint' | 'play' | 'type' | 'write' | 'think';
export const POSES: Pose[] = ['stand', 'walk', 'wave', 'cheer', 'play', 'read', 'study', 'eat', 'cook', 'garden', 'build', 'paint', 'sit', 'sleep', 'wake'];

type ArmKind = 'down' | 'hold' | 'hug' | 'up' | 'eat' | 'reach' | 'raise' | 'brush' | 'type' | 'chin';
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
  wake: { sitting: false, tilt: -4, l: 'up', r: 'up' },
  cook: { sitting: false, tilt: 3, l: 'hold', r: 'reach' },
  garden: { sitting: false, tilt: 4, l: 'down', r: 'reach' },
  build: { sitting: false, tilt: 2, l: 'hold', r: 'raise' },
  paint: { sitting: false, tilt: -3, l: 'hold', r: 'brush' },
  play: { sitting: false, tilt: -2, l: 'up', r: 'up' },
  // study-room desk poses (always seated)
  type: { sitting: true, tilt: 3, l: 'type', r: 'type' },
  write: { sitting: true, tilt: 6, l: 'hold', r: 'hold' },
  think: { sitting: true, tilt: -7, l: 'hold', r: 'chin' },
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
    case 'reach':
      return { d: `M${m(8)} 2 Q${m(13)} 5 ${m(14.4)} 9.2`, hand: [m(14.6), 9.6] };
    case 'raise':
      return { d: `M${m(8)} 2 Q${m(14)} 0 ${m(13)} -7.4`, hand: [m(13), -8] };
    case 'brush':
      return { d: `M${m(8)} 2 Q${m(14.6)} 4 ${m(15.6)} -1.6`, hand: [m(15.8), -2] };
    case 'type':
      return { d: `M${m(8)} 2 Q${m(11.4)} 9 ${m(5.2)} 12.4`, hand: [m(5.2), 12.6] };
    case 'chin':
      return { d: `M${m(8)} 2 Q${m(10.4)} 9 ${m(3.4)} -1.2`, hand: [m(3.4), -1.6] };
    default:
      return sitting ? { d: `M${m(8)} 2 Q${m(11)} 7 ${m(8.6)} 11`, hand: [m(8.6), 11.3] } : { d: `M${m(8)} 2 Q${m(11.8)} 8 ${m(10.8)} 13.4`, hand: [m(10.8), 13.8] };
  }
}

const PANTS: Record<Outfit, string> = { hoodie: '#8098c0', tee: '#6f86b3', dress: '', overalls: '#8eaad0', sweater: '#b08a6c', cardigan: '#7d8fae', pajamas: '' };
const SHOES: Record<Outfit, string> = { hoodie: '#fffaf3', tee: '#fffaf3', dress: '#ef6f86', overalls: '#b98458', sweater: '#8b6a55', cardigan: '#c6b3f2', pajamas: '#f7a7bf' };
const SHOE_FOR: Record<Outfit, ShoeStyle> = { hoodie: 'sneakers', tee: 'sneakers', dress: 'maryjanes', overalls: 'boots', sweater: 'boots', cardigan: 'maryjanes', pajamas: 'slippers' };

function Shoe({ x, style, c, accent }: { x: number; style: ShoeStyle; c: string; accent: string }) {
  const dk = shade(c, -0.16);
  if (style === 'slippers') {
    return (
      <g>
        <ellipse cx={x} cy={-1.9} rx={4.4} ry={2.5} fill={dk} />
        <ellipse cx={x - 0.3} cy={-2.3} rx={4.1} ry={2.2} fill={c} />
        <circle cx={x + 0.2} cy={-3.8} r={1.5} fill="#fffaf3" />
      </g>
    );
  }
  const boot = style === 'boots';
  const top = boot ? -5.6 : -3.6;
  return (
    <g>
      <path d={`M${x - 3.8} 0 C${x - 4.4} ${top + 1} ${x - 2.4} ${top - 0.2} ${x - 0.2} ${top} C${x + 2.4} ${top} ${x + 4.4} ${top + 1.3} ${x + 4} 0 Z`} fill={c} />
      <path d={`M${x + 0.6} ${top + 0.4} C${x + 2.8} ${top + 0.6} ${x + 4.4} ${top + 1.6} ${x + 4} 0 L${x + 1.6} 0 Z`} fill={dk} opacity={0.55} />
      <path d={`M${x - 3.7} -0.6 H${x + 3.9}`} stroke={style === 'sneakers' ? '#fff' : dk} strokeWidth={1.2} strokeLinecap="round" />
      {style === 'sneakers' && <path d={`M${x - 1.6} ${top + 1} l2.6 1.4`} stroke={accent} strokeWidth={1} strokeLinecap="round" />}
      {style === 'maryjanes' && <path d={`M${x - 3} ${top + 0.8} L${x + 2.4} ${top + 0.2}`} stroke={shade(c, -0.32)} strokeWidth={0.9} strokeLinecap="round" />}
      {boot && <path d={`M${x - 3.6} ${top + 1.6} H${x + 3.6}`} stroke={shade(c, 0.25)} strokeWidth={1} strokeLinecap="round" />}
      <path d={`M${x - 2} ${top + 0.8} q1 -0.6 2.2 -0.4`} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.7} fill="none" strokeLinecap="round" />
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
    case 'tee':
      return (
        <g>
          <path d={torsoPath(L)} fill={c} />
          <path d="M-4.6 0.9 C-3 3.4 3 3.4 4.6 0.9" stroke={shade(c, -0.16)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d="M-1.6 9 l1.6 -1.8 1.6 1.8 -1.6 1.8z" fill="#fff" opacity={0.75} />
          {hl}
        </g>
      );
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
  else if (pose === 'wake') [eyes, mouth, brow, blush] = ['closed', 'o', 'up', 0.6];
  else if (pose === 'play') [eyes, mouth, brow, blush] = ['happy', 'joy', 'up', 0.75];
  else if (pose === 'build') [eyes, mouth, brow] = ['open', 'flat', 'focus'];
  else if (pose === 'paint' || pose === 'garden' || pose === 'cook') [eyes, mouth] = ['open', 'smile'];
  else if (pose === 'cheer') [eyes, mouth, brow, blush] = ['happy', 'grin', 'up', 0.7];
  else if (pose === 'eat') [eyes, mouth, blush] = ['happy', 'chew', 0.7];
  else if (pose === 'read' || pose === 'study' || pose === 'write' || pose === 'type') [eyes, mouth, brow] = ['down', 'flat', 'focus'];
  else if (pose === 'think') [eyes, mouth, brow] = ['side', 'flat', 'soft'];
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
  const ey = eyes === 'down' ? 2.8 : 2.2;
  const openEye = (x: number, dx = 0, ry = 2.6) => (
    <g key={x}>
      <ellipse cx={x + dx} cy={ey} rx={2.15} ry={ry} fill={INK} />
      <circle cx={x + dx + 0.75} cy={ey - ry * 0.4} r={0.9} fill="#fff" />
      <circle cx={x + dx - 0.75} cy={ey + ry * 0.38} r={0.42} fill="#fff" opacity={0.8} />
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
      {brow !== 'soft' && <path d={browD} stroke={browC} strokeOpacity={0.7} strokeWidth={0.9} fill="none" strokeLinecap="round" />}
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
      <ellipse cx={-8.2} cy={5.6} rx={2.6} ry={1.7} fill={BLUSH} opacity={Math.min(0.9, blush + 0.25)} />
      <ellipse cx={8.2} cy={5.6} rx={2.6} ry={1.7} fill={BLUSH} opacity={Math.min(0.9, blush + 0.25)} />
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

/** Hats drawn over the hair (head-local coordinates). */
function HatLayer({ hat, c }: { hat: Hat; c: string }) {
  const dk = shade(c, -0.14);
  switch (hat) {
    case 'beanie':
      return (
        <g>
          <path d="M-14.6 -1.4 C-15.4 -13 -8.4 -19.4 0 -19.4 C8.4 -19.4 15.4 -13 14.6 -1.4 Z" fill={c} />
          <path d="M4 -18.6 C10 -16.6 15 -10.6 14.6 -1.4 L8 -1.4 C9 -8 7.6 -14 4 -18.6Z" fill={dk} opacity={0.5} />
          <path d="M-15 -4.6 C-6 -7.6 6 -7.6 15 -4.6 L15 -0.6 C6 -3.6 -6 -3.6 -15 -0.6Z" fill={dk} />
          <path d={Array.from({ length: 9 }, (_, i) => `M${-12 + i * 3} ${-5.6 + Math.abs(i - 4) * 0.25} v3`).join(' ')} stroke={shade(c, -0.32)} strokeOpacity={0.35} strokeWidth={0.7} />
          <circle cx={0} cy={-20.4} r={3.2} fill="#fffaf3" />
        </g>
      );
    case 'sunhat':
      return (
        <g>
          <ellipse cx={0} cy={-7.6} rx={21} ry={5.2} fill={dk} />
          <ellipse cx={-0.6} cy={-8.4} rx={20.4} ry={4.6} fill={c} />
          <path d="M-10.4 -8.6 C-11 -17 -6 -20.6 0 -20.6 C6 -20.6 11 -17 10.4 -8.6 Z" fill={c} />
          <path d="M3 -20 C8 -18.6 11 -14 10.4 -8.6 L6 -8.6 C6.6 -13 5.6 -17 3 -20Z" fill={dk} opacity={0.45} />
          <path d="M-10.6 -11 C-4 -12.6 4 -12.6 10.6 -11 L10.5 -8.8 C4 -10.4 -4 -10.4 -10.5 -8.8Z" fill="#f4735d" />
          <circle cx={8.6} cy={-10.4} r={2} fill="#fff6e9" />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M-14 -4 C-14.6 -14.6 -7.6 -18.4 0 -18.4 C7.6 -18.4 14.6 -14.6 14 -4 Z" fill={c} />
          <path d="M3 -18 C9 -16.6 14.6 -11.6 14 -4 L9 -4 C9.6 -10 7.6 -15 3 -18Z" fill={dk} opacity={0.5} />
          <path d="M-2 -5.4 C6 -7.2 16 -6.4 21 -3.4 C17 -1.6 6 -2.2 -2 -2.8Z" fill={dk} />
          <circle cx={0} cy={-18.4} r={1.4} fill={dk} />
        </g>
      );
    case 'beret':
      return (
        <g transform="rotate(-10)">
          <ellipse cx={-1} cy={-13} rx={15} ry={6.4} fill={dk} />
          <ellipse cx={-1.6} cy={-14} rx={14.4} ry={5.8} fill={c} />
          <path d="M-1 -19.6 q0.6 -2.6 2.2 -2.8" stroke={dk} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </g>
      );
    case 'bucket':
      return (
        <g>
          <path d="M-17 -4 Q0 -8 17 -4 L19 0 Q0 -4.6 -19 0Z" fill={dk} />
          <path d="M-12 -5 C-12.6 -16 -6.6 -19 0 -19 C6.6 -19 12.6 -16 12 -5 Z" fill={c} />
          <path d="M3 -18.6 C8 -17 12.6 -12 12 -5 L7.6 -5 C8 -11 6.4 -15.6 3 -18.6Z" fill={dk} opacity={0.45} />
          <path d="M-11.6 -8.6 C-4 -10 4 -10 11.6 -8.6" stroke={shade(c, 0.3)} strokeWidth={1.2} fill="none" strokeDasharray="1.2 1" />
        </g>
      );
    default:
      return null;
  }
}

function GlassesLayer({ g }: { g: Glasses }) {
  if (g === 'none') return null;
  const frame = g === 'heart' ? '#e9708e' : '#7a5a4f';
  const lens = g === 'heart' ? '#f7a7bf' : '#ffffff';
  const eye = (x: number) =>
    g === 'square' ? (
      <rect key={x} x={x - 3.8} y={-1.2} width={7.6} height={6} rx={1.8} />
    ) : g === 'heart' ? (
      <path key={x} d={`M${x} 5.4 C${x - 5.4} 2.4 ${x - 4.2} -2.4 ${x} 0.2 C${x + 4.2} -2.4 ${x + 5.4} 2.4 ${x} 5.4Z`} />
    ) : (
      <circle key={x} cx={x} cy={2} r={3.7} />
    );
  return (
    <g>
      <g fill={lens} fillOpacity={g === 'heart' ? 0.35 : 0.2} stroke={frame} strokeWidth={0.95} strokeLinejoin="round">
        {eye(-5)}
        {eye(5)}
      </g>
      <path d="M-1.3 1.4 Q0 0.5 1.3 1.4 M-8.7 1.2 L-12.8 0.3 M8.7 1.2 L12.8 0.3" stroke={frame} strokeWidth={0.95} fill="none" strokeLinecap="round" />
      <path d="M-7 0.4 l1.2 -1.2 M3 0.4 l1.2 -1.2" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

/** Bags. `back` draws the parts behind the body, otherwise the straps & front pieces (torso-local). */
function BagLayer({ bag, c, L, back }: { bag: Bag; c: string; L: number; back?: boolean }) {
  const dk = shade(c, -0.16);
  if (bag === 'backpack') {
    return back ? (
      <g>
        <rect x={-9.6} y={-3.4} width={19.2} height={L} rx={5} fill={dk} />
        <rect x={-9.6} y={-3.4} width={19.2} height={5} rx={2.5} fill={c} />
        <path d="M-3 -3.6 q3 -3 6 0" stroke={dk} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      </g>
    ) : (
      <g stroke={dk} strokeWidth={2} strokeLinecap="round">
        <path d={`M-6.4 0.8 L-6.8 ${L - 2}`} />
        <path d={`M6.4 0.8 L6.8 ${L - 2}`} />
      </g>
    );
  }
  if (back) return null;
  if (bag === 'tote') {
    return (
      <g>
        <path d={`M-6 0.6 L-11.6 ${L - 4.6}`} stroke={dk} strokeWidth={1.4} strokeLinecap="round" />
        <path d={`M-16.4 ${L - 5} H-8.6 L-9.4 ${L + 3.6} H-15.6Z`} fill={c} />
        <path d={`M-12.6 ${L - 5} H-8.6 L-9.4 ${L + 3.6} H-12.2Z`} fill={dk} opacity={0.4} />
        <path d={`M-14.6 ${L - 2} q1.6 1.6 3.4 0`} stroke="#fff" strokeOpacity={0.8} strokeWidth={0.8} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (bag === 'satchel') {
    return (
      <g>
        <path d={`M-7.6 0.8 L9.6 ${L - 3}`} stroke={dk} strokeWidth={1.5} strokeLinecap="round" />
        <rect x={7} y={L - 4.4} width={8.6} height={6.6} rx={2} fill={c} />
        <path d={`M7 ${L - 4.4} h8.6 v2.8 q-4.3 2 -8.6 0z`} fill={dk} />
        <circle cx={11.3} cy={L - 1.4} r={0.8} fill="#f2bd4b" />
      </g>
    );
  }
  return null;
}

/** Hand props for the activity poses (torso-local, right hand at `h`). */
function PoseProp({ pose, h }: { pose: Pose; h: [number, number] }) {
  const [x, y] = h;
  switch (pose) {
    case 'cook':
      return (
        <g>
          <path d={`M${x} ${y} L${x + 2.4} ${y - 1}`} stroke="#7a5a4f" strokeWidth={1.4} strokeLinecap="round" />
          <ellipse cx={x + 6.4} cy={y - 1.4} rx={5.4} ry={2} fill="#5d6b62" />
          <ellipse cx={x + 6.4} cy={y - 2} rx={4.6} ry={1.4} fill="#7c8a80" />
          <ellipse cx={x + 6.2} cy={y - 2.4} rx={2.4} ry={1} fill="#fffaf3" />
          <circle cx={x + 6.4} cy={y - 2.5} r={0.8} fill="#ffc23d" />
          <g className="c-steam" stroke="#fff" strokeWidth={0.8} fill="none" strokeLinecap="round" opacity={0.9}>
            <path d={`M${x + 5} ${y - 5} q-1 -1.4 0 -2.8`} />
            <path d={`M${x + 8} ${y - 5.4} q-1 -1.4 0 -2.8`} />
          </g>
        </g>
      );
    case 'garden':
      return (
        <g>
          <g transform={`translate(${x + 1} ${y - 2}) rotate(18)`}>
            <path d="M0 -3 H7 V4 Q7 5 6 5 H1 Q0 5 0 4Z" fill="#9ed8f7" />
            <path d="M7 -1 L11.6 -4" stroke="#7cc3e6" strokeWidth={1.4} strokeLinecap="round" />
            <path d="M1 -3 q2.6 -3.4 5 0" stroke="#7cc3e6" strokeWidth={1} fill="none" />
          </g>
          <g className="c-drop" fill="#9ed8f7">
            <path d={`M${x + 12.8} ${y + 1} q1 1.6 0 2.2 q-1 -0.6 0 -2.2z`} />
            <path d={`M${x + 14} ${y + 4} q1 1.6 0 2.2 q-1 -0.6 0 -2.2z`} />
          </g>
        </g>
      );
    case 'build':
      return (
        <g className="anim-hammer">
          <path d={`M${x} ${y} L${x + 1.4} ${y - 6}`} stroke="#b98458" strokeWidth={1.4} strokeLinecap="round" />
          <rect x={x - 1.6} y={y - 8} width={6} height={2.6} rx={0.8} fill="#7c8a80" />
        </g>
      );
    case 'paint':
      return (
        <g>
          <path d={`M${x} ${y} L${x + 2.6} ${y - 4.4}`} stroke="#b98458" strokeWidth={1.1} strokeLinecap="round" />
          <circle cx={x + 2.9} cy={y - 4.9} r={0.9} fill="#f78fa7" />
        </g>
      );
    default:
      return null;
  }
}

/** Things set on the ground beside the figure (body-local, feet at y=0). */
function GroundProp({ pose }: { pose: Pose }) {
  if (pose === 'garden') {
    return (
      <g transform="translate(19 0)">
        <path d="M-3.6 -4.6 H3.6 L2.8 0 H-2.8Z" fill="#d98a5f" />
        <rect x={-4} y={-5.4} width={8} height={1.6} rx={0.6} fill="#e9a173" />
        <g className="anim-sway">
          <path d="M0 -5 v-3.6" stroke="#57ad82" strokeWidth={0.9} strokeLinecap="round" />
          <ellipse cx={-1.6} cy={-8.4} rx={1.9} ry={1} fill="#8fd18a" transform="rotate(-25 -1.6 -8.4)" />
          <ellipse cx={1.6} cy={-9} rx={1.9} ry={1} fill="#8fd18a" transform="rotate(25 1.6 -9)" />
        </g>
      </g>
    );
  }
  if (pose === 'paint') {
    return (
      <g transform="translate(20 0)">
        <path d="M-6 0 L-2 -24 M6 0 L2 -24 M0 -2 L0 -20" stroke="#b98458" strokeWidth={1.2} strokeLinecap="round" />
        <rect x={-6.4} y={-22} width={12.8} height={11} rx={1} fill="#fffaf3" />
        <path d="M-4.6 -14 q3 -4 5 -1 q2 3 4 -1" stroke="#8fd18a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <circle cx={2.6} cy={-18.6} r={1.6} fill="#ffd86b" />
        <path d="M-6.4 -11 H6.4" stroke="#b98458" strokeWidth={1.4} />
      </g>
    );
  }
  if (pose === 'build') {
    return (
      <g transform="translate(-19 0)">
        <rect x={-6} y={-3} width={12} height={3} rx={0.6} fill="#e0b17a" />
        <rect x={-5} y={-6} width={10} height={3} rx={0.6} fill="#c9935e" />
        <path d="M-3 -4.6 h2 M2 -1.6 h2" stroke="#a87a4d" strokeWidth={0.5} />
      </g>
    );
  }
  return null;
}

/** `snack` picks what an `eat` pose holds: a cookie (default) or a warm mug. `facing` mirrors the figure for walking left/right. */
/**
 * Gradients for the plush (soft matte) avatar look: a broad highlight from the
 * upper left and a gentle falloff toward the lower right, like felt or vinyl
 * under soft light. Render once per SVG that draws `<Avatar plush />`.
 */
export function PlushDefs() {
  return (
    <defs>
      <radialGradient id="sl-plush-head" cx="0.36" cy="0.3" r="0.78">
        <stop offset="0" stopColor="#fff" stopOpacity={0.32} />
        <stop offset="0.42" stopColor="#fff" stopOpacity={0} />
        <stop offset="0.78" stopColor="#5a3424" stopOpacity={0.04} />
        <stop offset="1" stopColor="#5a3424" stopOpacity={0.2} />
      </radialGradient>
      <radialGradient id="sl-plush-body" cx="0.32" cy="0.15" r="0.95">
        <stop offset="0" stopColor="#fff" stopOpacity={0.26} />
        <stop offset="0.45" stopColor="#fff" stopOpacity={0} />
        <stop offset="1" stopColor="#3a2418" stopOpacity={0.24} />
      </radialGradient>
    </defs>
  );
}

export function Avatar({
  cfg,
  pose = 'stand',
  scale = 1,
  snack = 'cookie',
  facing,
  seated,
  view,
  plush,
}: {
  cfg: AvatarConfig;
  pose?: Pose;
  scale?: number;
  snack?: 'cookie' | 'mug';
  facing?: 'left' | 'right';
  /** soft matte shading (needs <PlushDefs/> in the same SVG); used by the study café */
  plush?: boolean;
  /** sit down whatever the pose (reading, sipping or stretching in a chair) */
  seated?: boolean;
  /** 'back' draws the figure from behind (sitting at a window counter, walking away) */
  view?: 'front' | 'back';
}) {
  if (view === 'back') return <AvatarBack cfg={cfg} pose={pose} scale={scale} facing={facing} seated={seated} plush={plush} />;
  const P = POSE_INFO[pose] ?? POSE_INFO.stand;
  const sitting = P.sitting || !!seated;
  const hy = sitting ? -36 : -44; // head centre
  const sy = hy + 13; // shoulders
  const L = sitting ? 14 : 20; // torso length
  const oc = cfg.outfitColor;
  const skin = cfg.skin;
  const hc = cfg.hairColor;
  const outfit: Outfit = OUTFITS.includes(cfg.outfit) ? cfg.outfit : 'hoodie';
  // bottoms: dresses & overalls/pyjamas decide for themselves; everything else can pick
  const fixedBottom = outfit === 'dress' || outfit === 'overalls' || outfit === 'pajamas';
  const bottom: Bottom = fixedBottom ? 'auto' : cfg.bottom && cfg.bottom !== 'auto' ? cfg.bottom : 'pants';
  const bottomC = cfg.bottomColor ?? (PANTS[outfit] || '#8098c0');
  const legC = outfit === 'dress' ? skin : outfit === 'pajamas' ? oc : outfit === 'overalls' ? PANTS.overalls : bottom === 'pants' ? bottomC : skin;
  const shoeStyle: ShoeStyle = cfg.shoes && cfg.shoes !== 'auto' ? cfg.shoes : SHOE_FOR[outfit];
  const shoeC = cfg.shoeColor ?? SHOES[outfit];
  const sleeve = outfit === 'dress' ? skin : oc;
  const shortSleeve = outfit === 'tee';
  const hat = wornHat(cfg);
  const glasses = wornGlasses(cfg);
  const bag: Bag = cfg.bag ?? 'none';
  const bagC = cfg.bagColor ?? '#f4735d';
  const headAcc: Accessory = cfg.accessory === 'glasses' || cfg.accessory === 'beanie' ? 'none' : cfg.accessory;
  const headT = `translate(0 ${hy}) rotate(${P.tilt})`;
  const walking = pose === 'walk';

  const arm = (kind: ArmKind, s: number) => armPath(kind, s, sitting);
  const L_ARM = arm(P.l, -1);
  const R_ARM = arm(P.r, 1);
  const hand = ([x, y]: [number, number]) => <circle cx={x} cy={y} r={2.3} fill={skin} />;
  const armNode = (a: { d: string }, s: number) => (
    <g>
      <Limb d={a.d} c={shortSleeve ? skin : sleeve} w={4.4} />
      {shortSleeve && <circle cx={s * 8.6} cy={3} r={3} fill={oc} />}
      {outfit === 'dress' && <circle cx={s * 8.4} cy={2.6} r={3.1} fill={oc} />}
    </g>
  );

  const leg = (x: number, cls?: string) => (
    <g className={cls}>
      <Limb d={`M${x} -13 L${x * 1.03} -2.8`} c={legC} w={4.8} />
      {bottom === 'shorts' && <Limb d={`M${x} -13 L${x * 1.01} -8.6`} c={bottomC} w={5.6} />}
      {outfit === 'dress' && <Limb d={`M${x * 1.02} -5.4 L${x * 1.03} -2.8`} c="#fffaf3" w={4.6} />}
      {outfit === 'overalls' && <Limb d={`M${x * 1.02} -4.8 L${x * 1.03} -4`} c={shade(legC, 0.25)} w={5.6} />}
      <Shoe x={x * 1.08} style={shoeStyle} c={shoeC} accent={oc} />
    </g>
  );

  const body = (
    <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
      <ellipse cx={0} cy={0} rx={10.5} ry={3.6} fill="#2f4a3a" opacity={0.13} />
      <GroundProp pose={pose} />
      <g className={pose === 'cheer' || pose === 'play' ? 'anim-hop' : pose === 'wake' ? 'c-stretch' : undefined}>
        {/* back layer: hair behind head, hood, backpack */}
        <g transform={headT}>
          <HairBack style={cfg.hair} c={shade(hc, -0.1)} />
        </g>
        {bag === 'backpack' && (
          <g transform={`translate(0 ${sy})`}>
            <BagLayer bag={bag} c={bagC} L={L} back />
          </g>
        )}
        {outfit === 'hoodie' && <path d={`M-9.4 ${sy + 2} C-12.4 ${sy - 6.4} 12.4 ${sy - 6.4} 9.4 ${sy + 2}Z`} fill={shade(oc, -0.12)} />}

        {/* legs */}
        {sitting ? (
          <g>
            {[-1, 1].map((s) => (
              <g key={s}>
                <Limb d={`M${s * 4.3} -8 L${s * 4.1} -2.8`} c={outfit === 'pajamas' ? oc : legC} w={4.6} />
                {outfit === 'dress' && <Limb d={`M${s * 4.12} -5.2 L${s * 4.1} -2.8`} c="#fffaf3" w={4.4} />}
                <Shoe x={s * 4.3} style={shoeStyle} c={shoeC} accent={oc} />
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
            {bottom === 'skirt' && !sitting && <path d={`M-10.4 ${L - 2} H10.4 L13.4 ${L + 5.4} Q13.6 ${L + 6.6} 12 ${L + 6.6} H-12 Q-13.6 ${L + 6.6} -13.4 ${L + 5.4}Z`} fill={bottomC} />}
            {bottom === 'skirt' && !sitting && <path d={`M4 ${L - 2} H10.4 L13.4 ${L + 5.4} Q13.6 ${L + 6.6} 12 ${L + 6.6} H7Z`} fill={shade(bottomC, -0.14)} opacity={0.6} />}
            <OutfitBody outfit={outfit} c={oc} L={L} />
            {plush && <path d={torsoPath(L)} fill="url(#sl-plush-body)" pointerEvents="none" />}
            {/* form shading: away-from-light side of the torso + soft shadow under the chin */}
            {outfit !== 'dress' && (
              <path d={`M8 0.5 C9.6 0.5 10 2.5 10.1 4 L10.6 ${L - 1.6} Q10.6 ${L + 0.4} 8.6 ${L + 0.4} L4.6 ${L + 0.4} Q7.4 ${L * 0.55} 5 2.2 Z`} fill={shade(oc, -0.4)} opacity={0.16} />
            )}
            <ellipse cx={0} cy={1.3} rx={4.8} ry={1.5} fill={shade(outfit === 'dress' ? skin : oc, -0.4)} opacity={0.22} />
            {sitting && (
              <g>
                {[-1, 1].map((s) => (
                  <ellipse key={s} cx={s * 4.4} cy={L - 0.6} rx={4.5} ry={3.3} fill={outfit === 'dress' ? oc : bottom === 'skirt' ? bottomC : legC} />
                ))}
              </g>
            )}
            {cfg.accessory === 'scarf' && <Scarf />}
            <BagLayer bag={bag} c={bagC} L={L} />
            {/* arms */}
            {walking ? (
              <>
                <g className="anim-swing">{armNode(L_ARM, -1)}{hand(L_ARM.hand)}</g>
                <g className="anim-swing anim-swing-b">{armNode(R_ARM, 1)}{hand(R_ARM.hand)}</g>
              </>
            ) : (
              <>
                {pose === 'wake' || pose === 'play' ? (
                  <g className="c-arm-l">{armNode(L_ARM, -1)}</g>
                ) : (
                  armNode(L_ARM, -1)
                )}
                {P.r === 'up' && pose === 'wave' ? (
                  <g className="anim-wave">
                    {armNode(R_ARM, 1)}
                    {hand(R_ARM.hand)}
                  </g>
                ) : pose === 'wake' || pose === 'play' ? (
                  <g className="c-arm-r">{armNode(R_ARM, 1)}</g>
                ) : P.r !== 'eat' ? (
                  armNode(R_ARM, 1)
                ) : null}
                {/* props held in front of the body */}
                {(pose === 'read' || pose === 'study' || pose === 'write') && <OpenBook y={pose === 'study' || pose === 'write' ? 8.8 : 6.6} turning={pose === 'read'} />}
                {pose === 'paint' && (
                  <g transform={`translate(${L_ARM.hand[0] - 1} ${L_ARM.hand[1] + 0.6})`}>
                    <ellipse rx={5.6} ry={3.6} fill="#f3d6a6" />
                    {[['#f78fa7', -2.6, -1], ['#9ed8f7', 0, -1.8], ['#ffd86b', 2.6, -0.8], ['#8fd18a', 1, 1.4]].map(([c, cx, cy]) => (
                      <circle key={c as string} cx={cx as number} cy={cy as number} r={1} fill={c as string} />
                    ))}
                  </g>
                )}
                {pose === 'build' && (
                  <rect x={L_ARM.hand[0] - 7} y={L_ARM.hand[1] - 1.6} width={11} height={3.2} rx={0.8} fill="#e0b17a" />
                )}
                {pose === 'cook' && <ellipse cx={L_ARM.hand[0] + 1} cy={L_ARM.hand[1] + 1} rx={3.6} ry={2} fill="#fffaf3" />}
                {pose === 'sleep' && (
                  <g>
                    <rect x={-8.6} y={2.8} width={17.2} height={10} rx={4} fill="#dcd1f6" />
                    <path d="M1.6 5.6 a2.6 2.6 0 1 0 2.2 4 a2 2 0 1 1 -2.2 -4z" fill="#ffe08a" />
                    <path d="M-6 4.6 q2 -1 4 -0.6" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} fill="none" strokeLinecap="round" />
                  </g>
                )}
                {pose === 'wake' || pose === 'play' ? <g className="c-arm-l">{hand(L_ARM.hand)}</g> : hand(L_ARM.hand)}
                {(pose === 'wake' || pose === 'play') && <g className="c-arm-r">{hand(R_ARM.hand)}</g>}
                {P.r !== 'eat' && pose !== 'type' && pose !== 'write' && !(P.r === 'up' && (pose === 'wave' || pose === 'wake' || pose === 'play')) && (
                  <>
                    <PoseProp pose={pose} h={R_ARM.hand} />
                    {pose === 'build' ? <g className="anim-hammer">{hand(R_ARM.hand)}</g> : hand(R_ARM.hand)}
                  </>
                )}
                {pose === 'type' && (
                  <>
                    <g className="c-type">{hand(L_ARM.hand)}</g>
                    <g className="c-type c-type-b">{hand(R_ARM.hand)}</g>
                  </>
                )}
                {pose === 'write' && (
                  <g className="c-write">
                    <path d="M5.4 9.8 L9.2 3.6" stroke="#ffd86b" strokeWidth={1.4} strokeLinecap="round" />
                    <path d="M8.8 4.2 L9.4 3.2" stroke="#f7a7bf" strokeWidth={1.4} strokeLinecap="round" />
                    {hand([R_ARM.hand[0] - 0.4, R_ARM.hand[1]])}
                  </g>
                )}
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
              <circle cx={s * 12.9} cy={2.4} r={2.7} fill={s > 0 ? shade(skin, -0.06) : skin} />
              <path d={`M${s * 12.6} 1.4 q${s * 1} 1 0 2.2`} stroke={shade(skin, -0.22)} strokeWidth={0.7} fill="none" strokeLinecap="round" />
            </g>
          ))}
          <ellipse cx={0.9} cy={0.9} rx={13.4} ry={12.6} fill={shade(skin, -0.08)} />
          <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill={skin} />
          {plush && <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill="url(#sl-plush-head)" pointerEvents="none" />}
          <AvatarFace cfg={cfg} pose={pose} />
          <HairFront style={cfg.hair} c={hc} />
          <GlassesLayer g={glasses} />
          <HeadAccessory a={headAcc} />
          <HatLayer hat={hat} c={cfg.hatColor ?? (hat === 'sunhat' ? '#f3cf7d' : hat === 'cap' ? '#9ed8f7' : hat === 'beret' ? '#f4735d' : hat === 'bucket' ? '#b9d8b5' : '#c6b3f2')} />
        </g>

        {/* snack arm goes over the chin */}
        {P.r === 'eat' && (
          <g transform={`translate(0 ${sy})`}>
            {armNode(R_ARM, 1)}
            {snack === 'mug' ? (
              <g>
                <path d="M8.4 -6.4 a2.2 2.2 0 1 1 0 3.6" stroke="#f7a7bf" strokeWidth={1.1} fill="none" />
                <path d="M2.8 -8.6 h5.8 v5.2 q0 1.8 -1.8 1.8 h-2.2 q-1.8 0 -1.8 -1.8z" fill="#f7a7bf" />
                <ellipse cx={5.7} cy={-8.6} rx={2.9} ry={0.9} fill="#b98458" />
                <path d="M4.6 -10.4 q-1 -1.4 0 -2.8 M6.8 -10.6 q-1 -1.4 0 -2.8" stroke="#fff" strokeOpacity={0.75} strokeWidth={0.8} fill="none" strokeLinecap="round" className="anim-steam" />
              </g>
            ) : (
              <g>
                <circle cx={5.6} cy={-5.4} r={3.3} fill="#e0ad7c" />
                <circle cx={4.6} cy={-6.2} r={0.6} fill="#7a5a4f" />
                <circle cx={6.6} cy={-4.6} r={0.6} fill="#7a5a4f" />
                <circle cx={5.4} cy={-3.8} r={0.5} fill="#7a5a4f" />
              </g>
            )}
            {hand(R_ARM.hand)}
          </g>
        )}

        {/* effects */}
        {pose === 'play' && (
          <g className="c-toss">
            <circle cx={0} cy={hy - 21} r={4.4} fill="#9ed8f7" />
            <path d={`M-4.4 ${hy - 21} a4.4 4.4 0 0 0 8.8 0Z`} fill="#f7a7bf" />
            <circle cx={-1.4} cy={hy - 22.6} r={1} fill="#fff" opacity={0.7} />
          </g>
        )}
        {pose === 'sleep' && <Zzz x={12} y={hy - 12} size={8} />}
        {(pose === 'cheer' || pose === 'play') && (
          <g>
            <Sparkle x={-17} y={hy - 8} s={2.6} className="anim-twinkle" />
            <Sparkle x={18} y={hy - 12} s={2.2} c="#f7a7bf" className="anim-twinkle" style={{ animationDelay: '-1.2s' }} />
            <Sparkle x={-12} y={hy - 18} s={1.6} c="#9fd3f0" className="anim-twinkle" style={{ animationDelay: '-0.6s' }} />
          </g>
        )}
        {pose === 'build' && <Sparkle x={19} y={sy - 9} s={1.8} className="anim-twinkle" />}
      </g>
    </g>
  );
  return facing === 'left' ? <g transform="scale(-1 1)">{body}</g> : body;
}

/**
 * The same layered avatar seen from behind: hair covers the head, the backpack
 * shows, arms reach forward out of sight. Used for chairs that face away from
 * the camera, so seated people always face their table.
 */
function AvatarBack({ cfg, pose, scale = 1, facing, seated, plush }: { cfg: AvatarConfig; pose: Pose; scale?: number; facing?: 'left' | 'right'; seated?: boolean; plush?: boolean }) {
  const P = POSE_INFO[pose] ?? POSE_INFO.stand;
  const sitting = P.sitting || !!seated;
  const hy = sitting ? -36 : -44;
  const sy = hy + 13;
  const L = sitting ? 14 : 20;
  const oc = cfg.outfitColor;
  const skin = cfg.skin;
  const hc = cfg.hairColor;
  const outfit: Outfit = OUTFITS.includes(cfg.outfit) ? cfg.outfit : 'hoodie';
  const fixedBottom = outfit === 'dress' || outfit === 'overalls' || outfit === 'pajamas';
  const bottom: Bottom = fixedBottom ? 'auto' : cfg.bottom && cfg.bottom !== 'auto' ? cfg.bottom : 'pants';
  const bottomC = cfg.bottomColor ?? (PANTS[outfit] || '#8098c0');
  const legC = outfit === 'dress' ? skin : outfit === 'pajamas' ? oc : outfit === 'overalls' ? PANTS.overalls : bottom === 'pants' ? bottomC : skin;
  const shoeStyle: ShoeStyle = cfg.shoes && cfg.shoes !== 'auto' ? cfg.shoes : SHOE_FOR[outfit];
  const shoeC = cfg.shoeColor ?? SHOES[outfit];
  const sleeve = outfit === 'dress' || outfit === 'tee' ? skin : oc;
  const hat = wornHat(cfg);
  const bag: Bag = cfg.bag ?? 'none';
  const bagC = cfg.bagColor ?? '#f4735d';
  const walking = pose === 'walk';
  // arms angle forward (towards the table) unless relaxing or stretching
  const reach = pose !== 'sit' && pose !== 'stand' && pose !== 'walk' && pose !== 'wake';
  const stretch = pose === 'wake' || pose === 'cheer';
  const arm = (s: number) =>
    stretch ? `M${s * 8} 2 Q${s * 13} -2 ${s * 14} -9` : reach ? `M${s * 8} 2 Q${s * 10.6} 6 ${s * 6.4} 8.6` : `M${s * 8} 2 Q${s * 11} 7 ${s * 9.6} 12`;
  const body = (
    <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
      <ellipse cx={0} cy={0} rx={10.5} ry={3.6} fill="#2f4a3a" opacity={0.13} />
      <g className={stretch ? 'c-stretch' : undefined}>
        {sitting ? (
          // from behind only the heels peek out under the seat
          <g>
            {[-1, 1].map((s) => (
              <g key={s} transform="translate(0 -1.2)">
                <Shoe x={s * 4.3} style={shoeStyle} c={shade(shoeC, -0.1)} accent={oc} />
              </g>
            ))}
          </g>
        ) : (
          <g>
            {[-3.5, 3.5].map((x, i) => (
              <g key={x} className={walking ? `anim-step${i ? ' anim-step-b' : ''}` : undefined}>
                <Limb d={`M${x} -13 L${x * 1.03} -2.8`} c={shade(legC, -0.06)} w={4.8} />
                <Shoe x={x * 1.08} style={shoeStyle} c={shoeC} accent={oc} />
              </g>
            ))}
          </g>
        )}
        <g transform={`translate(0 ${sy})`}>
          <g className="anim-breathe">
            {/* arms first: they sit behind the back */}
            {[-1, 1].map((s) => (
              <g key={s} className={walking ? `anim-swing${s > 0 ? ' anim-swing-b' : ''}` : stretch ? (s < 0 ? 'c-arm-l' : 'c-arm-r') : undefined}>
                <Limb d={arm(s)} c={shade(sleeve, -0.08)} w={4.4} />
                {(stretch || !reach) && <circle cx={stretch ? s * 14.2 : s * 9.6} cy={stretch ? -9.6 : 12.3} r={2.3} fill={skin} />}
              </g>
            ))}
            {bottom === 'skirt' && !sitting && <path d={`M-10.4 ${L - 2} H10.4 L13.4 ${L + 5.4} Q13.6 ${L + 6.6} 12 ${L + 6.6} H-12 Q-13.6 ${L + 6.6} -13.4 ${L + 5.4}Z`} fill={bottomC} />}
            <path d={torsoPath(L)} fill={shade(oc, -0.06)} {...tol(oc)} />
            {plush && <path d={torsoPath(L)} fill="url(#sl-plush-body)" pointerEvents="none" />}
            <path d={`M-1 2 Q0 ${L * 0.6} -0.6 ${L}`} stroke={shade(oc, -0.3)} strokeOpacity={0.25} strokeWidth={0.9} fill="none" />
            {outfit === 'hoodie' && <path d="M-7 0.6 C-7.6 6.4 7.6 6.4 7 0.6 Z" fill={shade(oc, -0.14)} />}
            {outfit === 'overalls' && <path d={`M-7 ${L * 0.45} H7 V${L} H-7Z`} fill={PANTS.overalls} opacity={0.9} />}
            {sitting && <path d={`M-9.6 ${L - 1.2} H9.6 Q9.8 ${L + 1.6} 8 ${L + 1.6} H-8 Q-9.8 ${L + 1.6} -9.6 ${L - 1.2}Z`} fill={outfit === 'dress' ? oc : bottom === 'skirt' ? bottomC : legC} />}
            {bag === 'backpack' && <BagLayer bag={bag} c={bagC} L={L} />}
            {bag === 'backpack' && <rect x={-6.4} y={2.2} width={12.8} height={L - 3} rx={4} fill={bagC} {...tol(bagC)} />}
          </g>
        </g>
        <g transform={`translate(0 ${hy}) rotate(${-P.tilt * 0.6})`}>
          {[-1, 1].map((s) => (
            <circle key={s} cx={s * 12.9} cy={2.4} r={2.7} fill={shade(skin, -0.06)} />
          ))}
          <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill={skin} />
          <HairBack style={cfg.hair} c={hc} />
          {/* the back of the head is all hair: a cap that leaves only the nape */}
          <path d="M-13.6 2 C-14.6 -10 -8 -15.4 0 -15.4 C8 -15.4 14.6 -10 13.6 2 C12.6 8.6 7 11.4 0 11.6 C-7 11.4 -12.6 8.6 -13.6 2Z" fill={hc} {...tol(hc)} />
          {plush && <path d="M-13.6 2 C-14.6 -10 -8 -15.4 0 -15.4 C8 -15.4 14.6 -10 13.6 2 C12.6 8.6 7 11.4 0 11.6 C-7 11.4 -12.6 8.6 -13.6 2Z" fill="url(#sl-plush-head)" pointerEvents="none" />}
          <path d="M-8 -9 q8 -5 16 0" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <path d="M-4 -4 q4 3 8 0 M-6 2 q6 4 12 0" stroke={shade(hc, -0.25)} strokeOpacity={0.35} strokeWidth={0.8} fill="none" />
          <HatLayer hat={hat} c={cfg.hatColor ?? (hat === 'sunhat' ? '#f3cf7d' : hat === 'cap' ? '#9ed8f7' : hat === 'beret' ? '#f4735d' : hat === 'bucket' ? '#b9d8b5' : '#c6b3f2')} />
        </g>
      </g>
    </g>
  );
  return facing === 'left' ? <g transform="scale(-1 1)">{body}</g> : body;
}

function OpenBook({ y, turning }: { y: number; turning?: boolean }) {
  const cover = '#c6b3f2';
  return (
    <g transform={`translate(0 ${y})`}>
      <path d="M0 -3 C-3 -4.6 -6.6 -4.4 -9 -3.4 V4.8 C-6.6 3.8 -3 3.8 0 5.4 C3 3.8 6.6 3.8 9 4.8 V-3.4 C6.6 -4.4 3 -4.6 0 -3Z" fill={cover} {...tol(cover)} />
      <path d="M0 -2.4 C-2.8 -3.8 -5.8 -3.6 -8 -2.8 V4 C-5.8 3.2 -2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
      <path d="M0 -2.4 C2.8 -3.8 5.8 -3.6 8 -2.8 V4 C5.8 3.2 2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#fffaf3', 0.5)} />
      <path d="M-6.6 -1 q2.4 -0.8 5 0 M-6.6 1 q2.4 -0.8 5 0 M1.6 -1 q2.4 -0.8 5 0 M1.6 1 q2.4 -0.8 3.4 -0.2" stroke="#9aa59d" strokeOpacity={0.6} strokeWidth={0.5} fill="none" />
      <path d="M2.4 4.2 v3 l0.8 -0.8 0.8 0.8 v-3.2" fill="#ef6f86" />
      {/* a page lifting over now and then */}
      {turning && <path d="M0 -2.4 C2.8 -3.8 5.8 -3.6 8 -2.8 V4 C5.8 3.2 2.8 3.2 0 4.6Z" fill="#fffdf8" {...tol('#fffaf3', 0.5)} className="c-page" />}
    </g>
  );
}

/* ═════════════════════════ Companions ═════════════════════════ */

/* ───────────────────────── companions ─────────────────────────
 * The art lives in ./critters.tsx (one shared skeleton for every species).
 * This wrapper keeps the original small coordinate frame (≈ 40 units tall,
 * origin on the ground) so every scene, card and town sprite that already
 * places companions keeps working unchanged. */

export type CompanionKind = CritterKind;
export type Mood = CritterMood;
export const MOODS: Mood[] = ['idle', 'walk', 'wave', 'focus', 'read', 'break', 'eat', 'cook', 'garden', 'build', 'paint', 'play', 'sleep', 'wake', 'happy', 'cheer'];

export const COMPANIONS: Array<{ kind: CompanionKind; name: string; color: string; price: number; blurb: string }> = [
  { kind: 'cat', name: 'Mochi the Cat', color: '#ffc99c', price: 0, blurb: 'Naps in sunbeams, purrs at good notes.' },
  { kind: 'bunny', name: 'Puff the Bunny', color: '#fffaf3', price: 0, blurb: 'Hops over to cheer every finished task.' },
  { kind: 'panda', name: 'Bao the Panda', color: '#fffdf9', price: 0, blurb: 'Munches bamboo slowly and never rushes you.' },
  { kind: 'hamster', name: 'Nibbles the Hamster', color: '#f7bd7c', price: 60, blurb: 'Stuffs its cheeks with seeds and squeaks at every tick-off.' },
  { kind: 'duckling', name: 'Sunny the Duckling', color: '#ffe27a', price: 80, blurb: 'Still wearing its eggshell — learning right alongside you.' },
  { kind: 'frog', name: 'Mossy the Frog', color: '#93d47d', price: 90, blurb: 'Sits perfectly still while you focus, then does a happy hop.' },
  { kind: 'bear', name: 'Bun the Bear', color: '#cf9a6c', price: 120, blurb: 'Gives the coziest hugs after long days.' },
  { kind: 'llama', name: 'Lulu the Llama', color: '#fdf3e2', price: 140, blurb: 'Hums quietly while you work and never takes off its scarf.' },
  { kind: 'capybara', name: 'Yuzu the Capybara', color: '#c99b6c', price: 160, blurb: 'The calmest friend in town. Keeps a yuzu on its head for luck.' },
  { kind: 'fox', name: 'Maple the Fox', color: '#f69a57', price: 180, blurb: 'Curls up by the window and guards your quiet hours.' },
  { kind: 'penguin', name: 'Pip the Penguin', color: '#55689a', price: 0, blurb: 'Waddles beside you during breaks.' },
  { kind: 'dog', name: 'Biscuit the Puppy', color: '#f4d4a6', price: 100, blurb: 'Wags so hard at every streak, the whole room wiggles.' },
  { kind: 'star', name: 'Twinkle the Star', color: '#ffd860', price: 0, blurb: 'Glows a little brighter when you focus.' },
  { kind: 'cloud', name: 'Nimbus the Cloud', color: '#f8fbff', price: 150, blurb: 'Floats softly and hums rainy lullabies.' },
];

/** Companion in the shared small frame (fits viewBox "-22 -36 44 40"). */
export function Companion({ kind, mood = 'idle', color, accessory, coat }: { kind: CompanionKind; mood?: Mood; color?: string; accessory?: string; /** StudyLand Plus coat id */ coat?: string }) {
  const k = COMPANIONS.some((c) => c.kind === kind) ? kind : 'cat';
  return (
    <g transform="translate(0 1.4) scale(0.158)">
      <Critter kind={k} mood={mood} color={color ?? coatColor(coat)} accessory={accessory} />
    </g>
  );
}

/** Helper for UIs: renders a single portrait of a companion inside its own SVG. */
export function CompanionPortrait({ kind, mood = 'idle', accessory, size = 96, className }: { kind: CompanionKind; mood?: Mood; accessory?: string; size?: number; className?: string }) {
  return (
    <svg viewBox="-20 -38 40 42" width={size} height={(size * 42) / 40} className={className} aria-hidden>
      <Companion kind={kind} mood={mood} accessory={accessory} />
    </svg>
  );
}
