/**
 * Art for the loading short: a floating island, the panda gardener with its
 * watering can, and the tree that grows with real loading progress.
 *
 * Drawn in the mascot art direction (src/world/mascots.tsx): flat soft fills,
 * one highlight and one shade per form, light from the upper left, no outlines.
 * Every moving part carries `data-k` so the engine (./engine.ts) can drive it
 * per frame without React re-rendering. Stage units: viewBox -300 -300 600 600,
 * the island's grass sits around y = 60.
 */
import type { CSSProperties } from 'react';
import { Llama } from '@/world/mascots';

export const C = {
  ink: '#1d2a24',
  cream: '#fff6ee',
  grassTop: '#86d063',
  grassLight: '#a6dd84',
  grassLip: '#5fbb45',
  grassDeep: '#4ea83a',
  earth: '#c98b5a',
  earthShade: '#a86d45',
  earthDeep: '#8f5634',
  stone: '#eadbc0',
  pandaBlack: '#2d2b2e',
  pandaWhite: '#fffdf9',
  pandaShade: '#ebe8e2',
  cheek: '#f79f9c',
  bandana: '#7cc46b',
  bandanaDark: '#5ea852',
  sprout: '#78c95a',
  sproutDark: '#4f9c3f',
  can: '#5ab4f0',
  canShade: '#3a93d4',
  canDeep: '#2f7fbd',
  leaf: '#5fbb45',
  leafDark: '#4ea83a',
  leafLight: '#7fcd5c',
  leafSun: '#b8e98e',
  trunk: '#9a6542',
  pink: '#ff9cc2',
  coral: '#ff6f61',
  gold: '#ffc93c',
  lavender: '#b49cf6',
  water: '#7fd3f7',
  plank: '#e9b77f',
  plankShade: '#d09658',
};

export const PANDA_AT = { x: -64, y: 64, s: 0.5 };
/** The llama builder stands at the right edge, facing left (mirrored), next to the signpost it builds. */
export const LLAMA_AT = { x: 152, y: 74, s: 0.26 };
export const SIGN_AT = { x: 92, y: 66 };
/** Where a plank rides on the llama's back, in stage units (flights start here). */
export const PLANK_FROM = { x: LLAMA_AT.x + 36 * LLAMA_AT.s, y: LLAMA_AT.y - 136 * LLAMA_AT.s };
export const PLANT_AT = { x: 46, y: 60 };
export const PLANT_H = 168;
/** Grip of the watering can in panda units, and its spout tip in can units. */
export const CAN_GRIP = { x: 84, y: -104 };
export const SPOUT_TIP = { x: 75, y: 14 };

/* ───────── the island ───────── */

export function Island() {
  return (
    <g>
      {/* earth underside: a soft cone with strata, stones and hanging roots */}
      <path d="M-172 80 A172 46 0 0 0 172 80 C166 118 124 150 88 176 C58 198 36 236 10 240 C-14 236 -40 206 -76 182 C-120 152 -162 124 -172 80Z" fill={C.earth} />
      <path d="M40 120 C90 118 140 104 168 92 C160 124 122 152 88 176 C64 194 44 224 22 236 C30 200 34 160 40 120Z" fill={C.earthShade} />
      <path d="M-150 118 C-90 136 -20 140 60 132 M-104 160 C-60 172 -10 174 46 166 M-56 198 C-30 206 -6 208 22 204" stroke={C.earthShade} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.7} />
      <ellipse cx={-96} cy={128} rx={11} ry={7} fill={C.stone} />
      <ellipse cx={-30} cy={176} rx={8} ry={5.5} fill={C.stone} opacity={0.9} />
      <ellipse cx={74} cy={150} rx={9} ry={6} fill={C.stone} opacity={0.75} />
      <ellipse cx={-98} cy={126} rx={5} ry={2.4} fill="#fff" opacity={0.5} />
      <g stroke={C.earthDeep} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8}>
        <path d="M-6 236 q-4 14 2 26" />
        <path d="M18 234 q6 10 2 20" />
        <path d="M-60 194 q-6 12 -2 22" />
      </g>
      {/* a little vine that hangs over the edge */}
      <g data-k="vine-hang">
        <path d="M128 98 q6 30 -2 58" stroke={C.leafDark} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <ellipse cx={132} cy={118} rx={7} ry={4} fill={C.leaf} transform="rotate(30 132 118)" />
        <ellipse cx={124} cy={136} rx={7} ry={4} fill={C.leafLight} transform="rotate(-30 124 136)" />
        <ellipse cx={128} cy={154} rx={6} ry={3.6} fill={C.leaf} transform="rotate(24 128 154)" />
      </g>
      {/* grass: the front lip, then the top */}
      <path d="M-175 68 A175 44 0 0 0 175 68 L174 84 A174 48 0 0 1 -174 84 Z" fill={C.grassLip} />
      <path d="M-174 84 q10 8 18 2 q10 9 20 2 q10 9 22 2 q12 9 24 2 q12 8 24 2 q12 8 24 2 q12 8 26 2 q12 6 24 0 q12 6 22 -2 q10 6 20 -4 q8 4 16 -6 L174 84 A174 48 0 0 1 -174 84Z" fill={C.grassLip} />
      <ellipse data-k="grass" data-hit="grass" cx={0} cy={68} rx={175} ry={44} fill={C.grassTop} />
      <ellipse cx={-26} cy={58} rx={128} ry={26} fill={C.grassLight} opacity={0.55} pointerEvents="none" />
      {/* tufts and a stepping stone */}
      <g pointerEvents="none">
        <ellipse cx={-6} cy={92} rx={16} ry={5} fill={C.stone} />
        <ellipse cx={-8} cy={90} rx={10} ry={2.4} fill="#fff" opacity={0.45} />
        <ellipse cx={-118} cy={52} rx={9} ry={6} fill="#cbbfa6" />
        <ellipse cx={-120} cy={50} rx={4} ry={2} fill="#fff" opacity={0.5} />
        {[
          [-150, 76],
          [-96, 98],
          [70, 96],
          [140, 76],
          [104, 50],
          [-40, 40],
        ].map(([x, y], i) => (
          <path key={i} d={`M${x - 6} ${y} q2 -10 4 -1 q2 -12 4 0 q3 -9 4 1`} stroke={C.grassDeep} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </g>
    </g>
  );
}

/* ───────── the panda gardener (faces right, holds the can) ───────── */

export function PandaGardener() {
  const B = C.pandaBlack;
  return (
    <g data-k="panda" transform={`translate(${PANDA_AT.x} ${PANDA_AT.y}) scale(${PANDA_AT.s})`}>
      <ellipse data-k="pandaShadow" cx={6} cy={4} rx={62} ry={11} fill="#1d3a20" opacity={0.16} />
      <g data-k="pandaBody">
        {/* feet */}
        <ellipse cx={-26} cy={-12} rx={21} ry={15} fill={B} />
        <ellipse cx={28} cy={-12} rx={21} ry={15} fill={B} />
        <ellipse cx={32} cy={-8} rx={8} ry={5} fill="#f6a9b4" opacity={0.85} />
        {/* back arm, resting */}
        <path d="M-38 -98 Q-64 -74 -54 -46" stroke={B} strokeWidth={28} strokeLinecap="round" fill="none" />
        {/* body */}
        <ellipse cx={0} cy={-58} rx={60} ry={62} fill={C.pandaShade} />
        <ellipse cx={-3} cy={-62} rx={56} ry={58} fill={C.pandaWhite} />
        {/* bandana with its leaf badge */}
        <path d="M-40 -104 Q4 -90 48 -104 L36 -86 Q10 -52 4 -48 Q-2 -52 -28 -86 Z" fill={C.bandana} />
        <path d="M-40 -104 Q4 -90 48 -104 L46 -98 Q4 -84 -38 -98Z" fill={C.bandanaDark} opacity={0.6} />
        <circle cx={4} cy={-76} r={10} fill="#fff" opacity={0.92} />
        <path d="M4 -70 v-9 M4 -74 q-5 -2 -5 -7 q5 0 5 5 M4 -76 q5 -2 5 -7 q-5 0 -5 5" stroke={C.bandanaDark} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        {/* the watering can */}
        <g data-k="can" transform={`translate(${CAN_GRIP.x} ${CAN_GRIP.y})`}>
          <path d="M-20 18 Q-20 -8 0 -8 Q20 -8 20 18" stroke={C.canShade} strokeWidth={7} strokeLinecap="round" fill="none" />
          <path d="M24 44 L66 12 L74 20 L30 56Z" fill={C.canShade} />
          <ellipse cx={72} cy={15} rx={6.5} ry={10.5} transform="rotate(-37 72 15)" fill={C.canDeep} />
          <rect x={-30} y={12} width={60} height={52} rx={15} fill={C.can} />
          <path d="M12 12 h3 a15 15 0 0 1 15 15 v22 a15 15 0 0 1 -15 15 h-3z" fill={C.canShade} opacity={0.75} />
          <rect x={-30} y={31} width={60} height={8} fill="#fff8ec" opacity={0.9} />
          <path d="M-21 20 v8 M-21 45 v8" stroke="#fff" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" />
          <g transform="translate(2 35)">
            <ellipse cx={-3} cy={0} rx={4} ry={2.2} fill={C.leaf} transform="rotate(-30 -3 0)" />
            <ellipse cx={3} cy={0} rx={4} ry={2.2} fill={C.leafLight} transform="rotate(30 3 0)" />
          </g>
        </g>
        {/* front arm, reaching for the handle */}
        <path data-k="armFront" d="M30 -98 Q60 -116 80 -110" stroke={B} strokeWidth={28} strokeLinecap="round" fill="none" />
        {/* head */}
        <g data-k="head">
          <circle cx={-34} cy={-196} r={18} fill={B} />
          <circle cx={50} cy={-190} r={18} fill={B} />
          <circle cx={-34} cy={-196} r={8} fill="#4a474b" />
          <circle cx={50} cy={-190} r={8} fill="#4a474b" />
          <ellipse cx={6} cy={-150} rx={58} ry={52} fill={C.pandaShade} />
          <ellipse cx={4} cy={-153} rx={56} ry={49} fill={C.pandaWhite} />
          <g data-k="sprout">
            <path d="M8 -201 q-2 -12 2 -21" stroke={C.sproutDark} strokeWidth={3.2} fill="none" strokeLinecap="round" />
            <ellipse cx={-1} cy={-222} rx={10} ry={5.6} fill={C.sprout} transform="rotate(-28 -1 -222)" />
            <ellipse cx={19} cy={-226} rx={11} ry={6} fill={C.sprout} transform="rotate(24 19 -226)" />
          </g>
          {/* eye patches, turned a little toward the plant */}
          <ellipse cx={-12} cy={-152} rx={13} ry={17} fill={B} transform="rotate(26 -12 -152)" />
          <ellipse cx={30} cy={-152} rx={14} ry={17} fill={B} transform="rotate(-28 30 -152)" />
          <g data-k="eyes">
            <g data-face="open">
              <circle cx={-11} cy={-154} r={5.2} fill="#fff" />
              <circle cx={30} cy={-154} r={5.4} fill="#fff" />
              <g data-k="pupils">
                <circle cx={-10} cy={-153} r={3.4} fill={B} />
                <circle cx={31} cy={-153} r={3.5} fill={B} />
                <circle cx={-8.8} cy={-154.6} r={1.1} fill="#fff" />
                <circle cx={32.2} cy={-154.6} r={1.1} fill="#fff" />
              </g>
            </g>
            <g data-face="happy" style={{ display: 'none' }} fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round">
              <path d="M-17 -152 q6 -7 12 0" />
              <path d="M24 -152 q6 -7 12 0" />
            </g>
            <g data-face="sad" style={{ display: 'none' }} fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round">
              <path d="M-16 -156 q5 4 11 2" />
              <path d="M25 -154 q6 2 11 -2" />
            </g>
            <g data-face="cool" style={{ display: 'none' }}>
              <path d="M-30 -160 h76 v4 h-5 q0 15 -14 15 q-12 0 -14 -13 h-6 q-2 13 -14 13 q-14 0 -14 -15 h-9z" fill={B} />
              <path d="M-20 -156 l7 0 M16 -156 l7 0" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
            </g>
          </g>
          <ellipse cx={12} cy={-134} rx={6.5} ry={4.4} fill={B} />
          <path data-mouth="smile" d="M6 -126 q3 4 6 0 q3 4 6 0" stroke={B} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <g data-mouth="open" style={{ display: 'none' }}>
            <path d="M1 -126 Q12 -109 23 -126 Z" fill="#6b2d33" />
            <ellipse cx={12} cy={-118} rx={5} ry={3} fill="#f48a95" />
          </g>
          <path data-mouth="frown" style={{ display: 'none' }} d="M6 -121 q6 -6 12 0" stroke={B} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <ellipse cx={-28} cy={-130} rx={8.5} ry={5.2} fill={C.cheek} opacity={0.8} />
          <ellipse cx={48} cy={-128} rx={8} ry={5} fill={C.cheek} opacity={0.8} />
        </g>
        {/* generous, invisible hit area */}
        <ellipse data-hit="panda" cx={4} cy={-110} rx={74} ry={120} fill="transparent" />
      </g>
    </g>
  );
}

/* ───────── the plant that becomes a tree ───────── */

const LEAF = 'M0 0 C6 -9 18 -11 27 -4 C18 4 6 4 0 0Z';
export const LEAVES = [
  { f: 0.24, side: 1, at: 0.08 },
  { f: 0.4, side: -1, at: 0.17 },
  { f: 0.56, side: 1, at: 0.26 },
  { f: 0.7, side: -1, at: 0.35 },
];
const CROWN: Array<[number, number, number, string]> = [
  [-46, -36, 36, C.leafDark],
  [46, -38, 38, C.leafDark],
  [0, -80, 42, C.leafDark],
  [-28, -72, 34, C.leafDark],
  [30, -74, 36, C.leafDark],
  [-32, -28, 34, C.leaf],
  [32, -30, 34, C.leaf],
  [0, -50, 40, C.leaf],
  [-14, -86, 30, C.leaf],
  [18, -88, 30, C.leaf],
  [-22, -62, 26, C.leafLight],
  [10, -80, 22, C.leafLight],
  [-38, -44, 18, C.leafLight],
];
export const BLOSSOMS: Array<[number, number, string]> = [
  [-44, -40, C.pink],
  [36, -58, '#fff'],
  [-6, -104, C.pink],
  [52, -26, C.pink],
  [-18, -22, '#fff'],
  [16, -40, C.coral],
  [-30, -90, '#fff'],
  [40, -94, C.pink],
  [-52, -64, '#fff'],
  [6, -70, C.pink],
];

export function Bloom({ color, r = 6 }: { color: string; r?: number }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={0} cy={-r * 0.62} rx={r * 0.46} ry={r * 0.62} fill={color} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.36} fill={color === C.gold ? C.coral : C.gold} />
    </g>
  );
}

export function Plant() {
  return (
    <g data-k="plant" transform={`translate(${PLANT_AT.x} ${PLANT_AT.y})`}>
      <ellipse cx={0} cy={6} rx={30} ry={6} fill="#1d3a20" opacity={0.12} />
      <g data-k="plantSway">
        <path data-k="stem" d="M0 0" stroke={C.leaf} strokeWidth={3} strokeLinecap="round" fill="none" />
        {LEAVES.map((_, i) => (
          <g key={i} data-leaf={i} transform="scale(0)">
            <path d={LEAF} fill={i % 2 ? C.leafLight : C.leaf} />
            <path d="M2 -1 C10 -4 17 -5 24 -4" stroke={C.leafDark} strokeWidth={1.2} fill="none" opacity={0.6} />
          </g>
        ))}
        <g data-k="crown" transform="scale(0)">
          {CROWN.map(([x, y, r, c], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={c} />
          ))}
          <ellipse cx={-24} cy={-78} rx={11} ry={7} fill={C.leafSun} opacity={0.9} transform="rotate(-30 -24 -78)" />
          <ellipse cx={-44} cy={-50} rx={7} ry={4.5} fill={C.leafSun} opacity={0.8} transform="rotate(-40 -44 -50)" />
          {BLOSSOMS.map(([x, y, c], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g data-blossom={i} transform="scale(0)">
                <Bloom color={c} r={7.5} />
              </g>
            </g>
          ))}
        </g>
        {/* the seed, until it sprouts */}
        <g data-k="seed">
          <ellipse cx={0} cy={-3} rx={7} ry={5} fill={C.earth} />
          <path d="M-2 -7 q2 2 4 -1" stroke={C.earthDeep} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        </g>
        <ellipse data-hit="plant" cx={0} cy={-90} rx={70} ry={110} fill="transparent" />
      </g>
      {/* soil mound in front of the stem */}
      <path d="M-24 4 Q-14 -8 0 -8 Q14 -8 24 4 Z" fill={C.earthShade} />
      <path d="M-16 0 Q-8 -6 2 -6" stroke={C.earth} strokeWidth={3} strokeLinecap="round" fill="none" />
    </g>
  );
}

/* ───────── flowers that open around the island ───────── */

export const FLOWERS: Array<{ x: number; y: number; c: string; at: number; s?: number }> = [
  { x: -146, y: 72, c: C.pink, at: 0.14 },
  { x: 116, y: 92, c: '#fff', at: 0.24, s: 0.85 },
  { x: -112, y: 96, c: C.gold, at: 0.34, s: 0.9 },
  { x: -30, y: 102, c: C.coral, at: 0.44, s: 0.85 },
  { x: -158, y: 88, c: C.lavender, at: 0.54, s: 0.85 },
  { x: 92, y: 106, c: C.pink, at: 0.64, s: 0.95 },
  { x: -88, y: 52, c: '#fff', at: 0.74, s: 0.8 },
  { x: 26, y: 104, c: C.gold, at: 0.84, s: 0.8 },
];

export function Flower({ c, s = 1, i }: { c: string; s?: number; i: number | string }) {
  return (
    <g data-flower={i} transform="scale(0)">
      <g transform={`scale(${s})`}>
        <path d="M0 0 q-2 -10 0 -20" stroke={C.leafDark} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <ellipse cx={-5} cy={-8} rx={5} ry={2.6} fill={C.leaf} transform="rotate(-30 -5 -8)" />
        <g transform="translate(0 -22)">
          <Bloom color={c} r={9} />
        </g>
      </g>
    </g>
  );
}

/* ───────── the llama builder and its signpost ───────── */

/**
 * The second companion. It stands at the island's edge with a plank on its back
 * and carries one piece of the StudyLand signpost across for every real loading
 * milestone (see SIGN_PIECES and the engine's `build` queue).
 */
export function LlamaBuilder() {
  return (
    <g data-k="llama" transform={`translate(${LLAMA_AT.x} ${LLAMA_AT.y}) scale(${-LLAMA_AT.s} ${LLAMA_AT.s})`}>
      <g data-k="llamaBody">
        <Llama mood="idle" sparks={false} />
        {/* the next plank, strapped across the saddle */}
        <g data-k="llamaPlank">
          <rect x={-84} y={-146} width={96} height={20} rx={6} fill={C.plank} transform="rotate(-6 -36 -136)" />
          <rect x={-84} y={-132} width={96} height={6} rx={3} fill={C.plankShade} transform="rotate(-6 -36 -136)" />
        </g>
        <ellipse data-hit="llama" cx={0} cy={-130} rx={110} ry={150} fill="transparent" />
      </g>
    </g>
  );
}

/** Thresholds (share of real progress) at which each piece of the sign is set in place. */
export const SIGN_PIECES = [0.1, 0.28, 0.44, 0.97];
/** The lettering is painted on between these two points of progress. */
export const SIGN_PAINT = [0.52, 0.93] as const;
const SIGN_WORD = 'StudyLand';

export function Signpost() {
  return (
    <g data-k="sign" transform={`translate(${SIGN_AT.x} ${SIGN_AT.y})`}>
      <ellipse cx={0} cy={3} rx={24} ry={4.5} fill="#1d3a20" opacity={0.12} />
      <g data-k="signSway">
        {/* 0: the post */}
        <g data-piece={0} style={{ opacity: 0 }}>
          <rect x={-4} y={-54} width={8} height={56} rx={3} fill={C.trunk} />
          <rect x={-4} y={-54} width={3} height={56} rx={1.5} fill="#b37b55" />
        </g>
        {/* 1: the board */}
        <g data-piece={1} style={{ opacity: 0 }}>
          <rect x={-29} y={-50} width={58} height={22} rx={5} fill={C.plank} />
          <rect x={-29} y={-33} width={58} height={5} rx={2.5} fill={C.plankShade} />
          <circle cx={-24} cy={-45} r={1.3} fill={C.earthDeep} />
          <circle cx={24} cy={-45} r={1.3} fill={C.earthDeep} />
        </g>
        {/* 2: the little roof plank */}
        <g data-piece={2} style={{ opacity: 0 }}>
          <rect x={-33} y={-56} width={66} height={7} rx={3.5} fill={C.trunk} />
          <rect x={-33} y={-56} width={66} height={2.6} rx={1.3} fill="#b37b55" />
        </g>
        {/* the name, painted on letter by letter */}
        <text x={0} y={-35} textAnchor="middle" fontFamily="Bricolage Grotesque Variable, system-ui, sans-serif" fontWeight={800} fontSize={10.5} letterSpacing={-0.2} fill="#5b3a26">
          {[...SIGN_WORD].map((ch, i) => (
            <tspan key={i} data-letter={i} style={{ opacity: 0 }}>
              {ch}
            </tspan>
          ))}
        </text>
        {/* 3: a sprig of blossom on the roof when it's done */}
        <g data-piece={3} style={{ opacity: 0 }} transform="translate(22 -56)">
          <path d="M0 0 q-1 -7 2 -12" stroke={C.leafDark} strokeWidth={2} fill="none" strokeLinecap="round" />
          <ellipse cx={-3} cy={-6} rx={3.6} ry={2} fill={C.leaf} transform="rotate(-30 -3 -6)" />
          <g transform="translate(2 -13)">
            <Bloom color={C.pink} r={5} />
          </g>
        </g>
        <rect data-hit="sign" x={-36} y={-64} width={72} height={68} fill="transparent" />
      </g>
    </g>
  );
}

/** A butterfly that drifts around the island and, given a moment, follows the cursor. */
export function Butterfly() {
  return (
    <g data-k="fly" style={{ opacity: 0 }} pointerEvents="none">
      <g data-k="flyTilt">
        <g data-k="wingL">
          <path d="M0 0 C-4 -12 -15 -14 -15 -5 C-15 1 -7 3 0 0Z" fill={C.gold} />
          <path d="M0 1 C-3 7 -10 9 -11 4 C-11 1 -6 0 0 1Z" fill={C.coral} />
        </g>
        <g data-k="wingR">
          <path d="M0 0 C4 -12 15 -14 15 -5 C15 1 7 3 0 0Z" fill={C.gold} />
          <path d="M0 1 C3 7 10 9 11 4 C11 1 6 0 0 1Z" fill={C.coral} />
        </g>
        <ellipse cx={0} cy={0} rx={1.6} ry={5} fill={C.ink} />
        <path d="M0 -4 q-2 -5 -5 -6 M0 -4 q2 -5 5 -6" stroke={C.ink} strokeWidth={0.9} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
}

/* ───────── clouds (HTML layers so they can drift across the whole screen) ───────── */

export function CloudSvg({ shade = '#f3e7d8', style }: { shade?: string; style?: CSSProperties }) {
  const bumps = (
    <>
      <circle cx={46} cy={62} r={28} />
      <circle cx={86} cy={46} r={38} />
      <circle cx={132} cy={52} r={32} />
      <circle cx={168} cy={66} r={22} />
      <rect x={40} y={60} width={134} height={28} rx={14} />
    </>
  );
  return (
    <svg viewBox="0 0 210 96" style={style} aria-hidden>
      <g fill={shade} transform="translate(0 7)">
        {bumps}
      </g>
      <g fill="#fff">{bumps}</g>
      <ellipse cx={74} cy={34} rx={16} ry={7} fill="#fff" opacity={0.9} />
    </svg>
  );
}

/* particle shapes, built imperatively by the engine */
export const HEART = 'M0 4 C-7 -2 -10 -7 -6 -10 C-3 -12 0 -10 0 -7 C0 -10 3 -12 6 -10 C10 -7 7 -2 0 4Z';
export const PETAL = 'M0 -5 C3 -3 3 3 0 5 C-3 3 -3 -3 0 -5Z';
export const LEAF_PATH = LEAF;
