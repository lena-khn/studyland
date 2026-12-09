/**
 * Exterior wall materials. Paint is the base colour; the material is drawn over
 * it in wall-face space (32 px per tile wide, v down from the wall top), so
 * siding, plaster, battens, timber and shingles take the paint colour, while
 * brick and stone keep their own colour and the paint becomes the mortar.
 */
import { useId } from 'react';
import { pts, type Pt } from '@/engine/iso';
import type { Exterior } from '@/engine/types';
import { shade, tol } from './draw';

export const PAINT: Record<string, string> = {
  'paint-cream': '#fff1dc',
  'paint-pink': '#f8cbd8',
  'paint-peach': '#ffd5bf',
  'paint-mint': '#cdeedd',
  'paint-lav': '#e2d5f6',
  'paint-sky': '#cfe6f3',
  // StudyLand Plus
  'plus-paint-forest': '#c9d6c3',
  'plus-paint-dusk': '#e3cfd3',
};

const DK = '#2e1f1a';
export const TIMBER = '#5f4130';

/** Overlay pattern per wall material (null = plain paint). */
export const FACADE_PATTERN: Record<string, string | null> = {
  'facade-siding': 'fac-siding',
  'facade-plaster': 'fac-plaster',
  'facade-board': 'fac-board',
  'facade-brick': 'fac-brick',
  'facade-stone': 'fac-stone',
  'facade-timber': 'fac-plaster',
  'plus-facade-shingle': 'fac-shingle',
};
export const facadeOf = (e?: Partial<Exterior>) => (e?.facade && e.facade in FACADE_PATTERN ? e.facade : 'facade-siding');
export const paintOf = (e?: Partial<Exterior>) => PAINT[e?.paint ?? ''] ?? PAINT['paint-cream'];
export const hasDecor = (e: Partial<Exterior> | undefined, id: string) => !!e?.decor?.includes(id);

export function FacadePatterns() {
  const d = (o: number) => ({ fill: DK, fillOpacity: o });
  const w = (o: number) => ({ fill: '#fff', fillOpacity: o });
  const bricks: Array<[number, number, string]> = [
    [0.6, 0.6, '#b9654e'],
    [16.6, 0.6, '#c4735a'],
    [-7.4, 4.6, '#a95a46'],
    [8.6, 4.6, '#bf6b52'],
    [24.6, 4.6, '#b45f4a'],
    [0.6, 8.6, '#c06d55'],
    [16.6, 8.6, '#ac5c48'],
    [-7.4, 12.6, '#bb684f'],
    [8.6, 12.6, '#b25e49'],
    [24.6, 12.6, '#c4735a'],
  ];
  return (
    <>
      <pattern id="fac-siding" width={32} height={12} patternUnits="userSpaceOnUse">
        <rect y={9.6} width={32} height={2.4} {...d(0.05)} />
        <path d="M0 11.4 H32" stroke={DK} strokeOpacity={0.14} strokeWidth={1.1} />
        <path d="M0 0.6 H32" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.7} />
      </pattern>
      <pattern id="fac-plaster" width={24} height={24} patternUnits="userSpaceOnUse">
        <path d="M2 6 q4 -2 8 0 M13 18 q4 -1.6 8 0" stroke="#fff" strokeOpacity={0.22} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <circle cx={5} cy={14} r={0.5} {...d(0.12)} />
        <circle cx={17} cy={4} r={0.45} {...d(0.1)} />
        <circle cx={20} cy={11} r={0.4} {...d(0.1)} />
        <circle cx={9} cy={21} r={0.45} {...d(0.1)} />
        <circle cx={12} cy={9} r={0.6} {...w(0.35)} />
      </pattern>
      <pattern id="fac-board" width={32 / 3} height={48} patternUnits="userSpaceOnUse">
        <rect x={2.4} width={0.9} height={48} {...d(0.14)} />
        <rect x={0} width={2.4} height={48} {...w(0.18)} />
        <path d="M0.6 0 V48" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.5} />
        <path d="M6 8 q0.6 10 0 20 M8 30 q-0.5 8 0 14" stroke={DK} strokeOpacity={0.07} strokeWidth={0.5} fill="none" />
      </pattern>
      <pattern id="fac-brick" width={32} height={16} patternUnits="userSpaceOnUse">
        {bricks.map(([x, y, c], i) => (
          <g key={i}>
            <rect x={x} y={y} width={14.8} height={3.1} rx={0.7} fill={c} />
            <path d={`M${x + 1} ${y + 0.6} h${10 - (i % 3) * 2}`} stroke="#fff" strokeOpacity={0.22} strokeWidth={0.5} />
            <path d={`M${x} ${y + 3.1} h14.8`} stroke={DK} strokeOpacity={0.22} strokeWidth={0.5} />
          </g>
        ))}
      </pattern>
      <pattern id="fac-stone" width={32} height={24} patternUnits="userSpaceOnUse">
        {(
          [
            ['M1 2 Q1 0.6 3 0.6 H11 Q13 0.6 13 3 V7 Q13 9 11 9 H3 Q1 9 1 7 Z', '#b5a998'],
            ['M14.5 1.5 Q14.5 0.6 16 0.6 H29 Q31 0.6 31 2.5 V5.6 Q31 7.4 29 7.4 H16 Q14.5 7.4 14.5 6 Z', '#a39785'],
            ['M14.5 10 Q14.5 8.8 16 8.8 H22 Q23.6 8.8 23.6 10.4 V15 Q23.6 16.4 22 16.4 H16 Q14.5 16.4 14.5 15 Z', '#c2b6a4'],
            ['M25 10 Q25 8.8 26.6 8.8 H31.4 V16.4 H26.6 Q25 16.4 25 15 Z', '#9c8f7e'],
            ['M-0.6 10.4 H11 Q13 10.4 13 12.4 V15.4 Q13 17 11 17 H-0.6 Z', '#aa9e8c'],
            ['M1 18.6 Q1 17.8 2.4 17.8 H8 Q9.6 17.8 9.6 19.4 V22.6 Q9.6 23.4 8 23.4 H2.4 Q1 23.4 1 22.4 Z', '#9c8f7e'],
            ['M11 19 Q11 17.8 12.6 17.8 H24 Q25.6 17.8 25.6 19.4 V22.4 Q25.6 23.4 24 23.4 H12.6 Q11 23.4 11 22.4 Z', '#b5a998'],
            ['M27 19 Q27 17.8 28.4 17.8 H33 V23.4 H28.4 Q27 23.4 27 22.4 Z', '#c2b6a4'],
          ] as Array<[string, string]>
        ).map(([p, c], i) => (
          <g key={i}>
            <path d={p} fill={c} stroke={DK} strokeOpacity={0.28} strokeWidth={0.6} />
            <path d={p} fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={0.6} transform="translate(0.4 0.4) scale(0.98)" />
          </g>
        ))}
      </pattern>
      <pattern id="fac-shingle" width={8} height={14} patternUnits="userSpaceOnUse">
        <path d="M0 6.6 H8 M0 13.6 H8" stroke={DK} strokeOpacity={0.24} strokeWidth={1} />
        <path d="M0.3 0 V6.6 M4.3 7 V13.6" stroke={DK} strokeOpacity={0.18} strokeWidth={0.6} />
        <rect x={4.3} y={0} width={3.7} height={6.6} {...d(0.05)} />
        <rect x={0.3} y={7} width={4} height={6.6} {...w(0.1)} />
        <path d="M1 1 v4 M5.5 8 v4" stroke="#fff" strokeOpacity={0.2} strokeWidth={0.5} />
      </pattern>
    </>
  );
}

/** A facade-filled polygon in face space (used for gable ends). */
export function FacadePolygon({ points, exterior, tint }: { points: Pt[]; exterior: Partial<Exterior>; tint?: string }) {
  const id = useId().replace(/:/g, '');
  const base = tint ?? paintOf(exterior);
  const fac = facadeOf(exterior);
  const pat = FACADE_PATTERN[fac];
  const p = pts(points);
  const top = points.reduce((m, q) => (q[1] < m[1] ? q : m), points[0]);
  const bottom = Math.max(...points.map((q) => q[1]));
  const left = Math.min(...points.map((q) => q[0]));
  const right = Math.max(...points.map((q) => q[0]));
  return (
    <g>
      <polygon points={p} fill={base} {...tol(base, 0.55)} />
      {!tint && pat && <polygon points={p} fill={`url(#${pat})`} />}
      {!tint && fac === 'facade-timber' && (
        <g clipPath={`url(#${id})`}>
          <clipPath id={id}>
            <polygon points={p} />
          </clipPath>
          <path
            d={`M${top[0]} ${top[1]} V${bottom} M${left} ${bottom - 3} H${right} M${left} ${top[1] + (bottom - top[1]) * 0.58} H${right} M${top[0]} ${bottom - 3} L${(top[0] + left) / 2} ${top[1] + (bottom - top[1]) * 0.58} M${top[0]} ${bottom - 3} L${(top[0] + right) / 2} ${top[1] + (bottom - top[1]) * 0.58}`}
            stroke={TIMBER}
            strokeWidth={3}
            fill="none"
          />
        </g>
      )}
    </g>
  );
}

/** Oak beams of a timber-framed wall piece (posts, plates, braces). */
export function TimberFrame({ height, open }: { height: number; open: boolean }) {
  const h = height;
  const mid = h * 0.5;
  const beams = [`M1.2 0 V${h}`, `M30.8 0 V${h}`, `M0 1.5 H32`];
  if (!open) beams.push(`M0 ${mid} H32`, `M2.4 ${mid} L29.6 ${h - 7}`, `M29.6 ${mid} L2.4 ${h - 7}`, `M2.4 3 L16 ${mid - 2}`);
  const d = beams.join(' ');
  return (
    <g>
      <path d={d} stroke={TIMBER} strokeWidth={3} fill="none" strokeLinecap="square" />
      <path d={d} transform="translate(-0.6 -0.6)" stroke="#fff" strokeOpacity={0.16} strokeWidth={0.7} fill="none" />
    </g>
  );
}

/** A few strands of climbing ivy rising from the bottom-left of a wall face. */
export function Ivy({ height, seed }: { height: number; seed: number }) {
  const h = height;
  const flip = seed % 2 === 1;
  const leaves: Array<[number, number]> = [
    [3, h - 6],
    [6, h - 16],
    [4, h - 27],
    [9, h - 34],
    [7, h - 46],
    [12, h - 53],
    [10, h - 64],
    [15, h - 72],
    [2, h - 40],
    [14, h - 24],
  ].slice(0, 6 + (seed % 5)) as Array<[number, number]>;
  return (
    <g transform={flip ? 'translate(32 0) scale(-1 1)' : undefined}>
      <path d={`M1 ${h} q6 -14 3 -28 q-3 -12 6 -24 q6 -10 4 -22 M4 ${h - 28} q8 -4 10 4`} stroke="#5b8a4f" strokeWidth={1} fill="none" strokeLinecap="round" />
      {leaves.map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} q-3 -1 -3 -4 q3 0 3 4 q0 -3 3 -4 q0 3 -3 4 Z`} fill={i % 3 ? '#79b06a' : '#5f9a55'} stroke="#3f6b35" strokeOpacity={0.45} strokeWidth={0.5} />
      ))}
    </g>
  );
}

/** Louvred shutters either side of a window (face space, window between x 4 and 28). */
export function Shutters({ top, bottom, color }: { top: number; bottom: number; color: string }) {
  const hgt = bottom - top;
  const slats = Array.from({ length: Math.max(3, Math.floor(hgt / 3.2)) }, (_, i) => top + 2 + i * 3.2).filter((v) => v < bottom - 1.5);
  const one = (x: number) => (
    <g>
      <rect x={x} y={top} width={5.6} height={hgt} rx={0.8} fill={color} {...tol(color)} strokeWidth={0.7} />
      <path d={slats.map((v) => `M${x + 1} ${v} h3.6`).join(' ')} stroke={shade(color, -0.4)} strokeOpacity={0.45} strokeWidth={0.6} />
      <path d={`M${x + 0.9} ${top + 1} V${bottom - 1}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={0.6} />
    </g>
  );
  return (
    <g>
      {one(-1.4)}
      {one(27.8)}
    </g>
  );
}

/** A wall lantern beside a door (face space, right of the door frame). */
export function PorchLantern({ y }: { y: number }) {
  return (
    <g>
      <path d={`M29.2 ${y} h2.4 v2`} stroke="#3b3440" strokeWidth={0.9} fill="none" />
      <circle cx={30.4} cy={y + 6} r={6} fill="url(#glow)" />
      <path d={`M28.6 ${y + 2.6} h3.6 l-0.6 6 h-2.4 Z`} fill="#ffe08a" stroke="#3b3440" strokeWidth={0.8} strokeLinejoin="round" />
      <path d={`M28.2 ${y + 2.6} h4.4 M29 ${y + 8.6} h2.8`} stroke="#3b3440" strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}
