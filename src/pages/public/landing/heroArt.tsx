/**
 * Art made for the hero's close-up composition (world units, origin at the
 * footing, ink contour from the landing's comic pass).
 */
import type { CSSProperties } from 'react';
import { PAL } from './art';
import { PandaFace } from './PandaFace';

/* ───────── sunburst behind the panda ───────── */

export function Sunburst({ x, y, r = 1500, n = 28 }: { x: number; y: number; r?: number; n?: number }) {
  const step = (Math.PI * 2) / n;
  const rays = Array.from({ length: n }, (_, i) => {
    const a0 = i * step;
    const a1 = a0 + step * 0.5;
    return `M0 0 L${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r).toFixed(1)} L${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}Z`;
  }).join(' ');
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs>
        <radialGradient id="lw-sunglow">
          <stop offset="0" stopColor="#fffbe0" stopOpacity={0.95} />
          <stop offset="0.35" stopColor="#fff2b8" stopOpacity={0.5} />
          <stop offset="1" stopColor="#fff2b8" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="lw-rayfade">
          <stop offset="0.1" stopColor="#fff" stopOpacity={1} />
          <stop offset="1" stopColor="#fff" stopOpacity={0} />
        </radialGradient>
        <mask id="lw-raymask">
          <circle r={r} fill="url(#lw-rayfade)" />
        </mask>
      </defs>
      <g data-burst className="lw-rays" mask="url(#lw-raymask)">
        <path d={rays} fill="#fff" opacity={0.08} />
      </g>
      <circle r={420} fill="url(#lw-sunglow)" />
    </g>
  );
}

/* ───────── the book pedestal ───────── */

type Book = { w: number; h: number; c: string; d: string; rot: number; dx: number; band: string };
const BOOKS: Book[] = [
  { w: 360, h: 60, c: '#d49a86', d: '#b97d6a', rot: 0, dx: 0, band: PAL.gold },
  { w: 318, h: 54, c: '#8fb0c2', d: '#7394a7', rot: -2.6, dx: 14, band: '#faf5ea' },
  { w: 286, h: 50, c: '#e6c67c', d: '#c9a85e', rot: 1.8, dx: -10, band: PAL.coral },
];
export const BOOKS_H = BOOKS.reduce((s, b) => s + b.h, 0);

function OneBook({ b }: { b: Book }) {
  const { w, h } = b;
  const x0 = -w / 2;
  return (
    <g>
      {/* page block */}
      <rect x={x0 + 14} y={-h + 8} width={w - 22} height={h - 16} rx={4} fill="#fffaf0" />
      <path d={`M${x0 + 22} ${-h + 18} H${w / 2 - 14} M${x0 + 22} ${-h / 2} H${w / 2 - 14} M${x0 + 22} ${-18} H${w / 2 - 14}`} stroke="#e6d8bd" strokeWidth={2} fill="none" />
      {/* covers */}
      <rect x={x0} y={-h} width={w} height={10} rx={5} fill={b.c} />
      <rect x={x0} y={-10} width={w} height={10} rx={5} fill={b.c} />
      {/* spine */}
      <rect x={x0} y={-h} width={34} height={h} rx={8} fill={b.d} />
      <rect x={x0 + 8} y={-h + 10} width={18} height={8} rx={2} fill={b.band} />
      <rect x={x0 + 8} y={-18} width={18} height={8} rx={2} fill={b.band} />
    </g>
  );
}

/** Three giant books: the stage the panda stands on. Each book is `[data-book]` for the drop-in. */
export function BookStack({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  let acc = 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={4} rx={200} ry={16} fill="#1d3a20" opacity={0.2} />
      {BOOKS.map((b, i) => {
        const yy = -acc;
        acc += b.h;
        return (
          <g key={i} transform={`translate(${b.dx} ${yy}) rotate(${b.rot})`}>
            <g data-book data-poke="bush">
              <OneBook b={b} />
              {i === 0 && (
                // the StudyLand seal on the bottom book's cover edge
                <g transform={`translate(70 ${-b.h / 2})`}>
                  <circle r={25} fill="#1d2a24" />
                  <g transform="scale(0.36) translate(0 6)">
                    <PandaFace face="grin" />
                  </g>
                </g>
              )}
              {i === 2 && (
                // a ribbon bookmark hanging over the front
                <path d="M96 -46 v58 l-9 -8 l-9 8 v-58z" fill={PAL.coral} />
              )}
            </g>
          </g>
        );
      })}
      {/* a pencil leaning on the stack */}
      <g transform="translate(206 0) rotate(-16)">
        <g data-book data-poke="plant">
          <rect x={-9} y={-150} width={18} height={124} rx={3} fill={PAL.gold} />
          <rect x={-9} y={-150} width={6} height={124} fill="#ffdd7a" />
          <rect x={-9} y={-166} width={18} height={18} rx={4} fill={PAL.pink} />
          <rect x={-10} y={-150} width={20} height={8} fill="#c9cfd4" />
          <path d="M-9 -26 L0 0 L9 -26z" fill="#f6d9a8" />
          <path d="M-3 -9 L0 0 L3 -9z" fill="#1d2a24" />
        </g>
      </g>
    </g>
  );
}

/* ───────── cloud banks ───────── */

/** A scalloped cloud bank path: bumps sit on a baseline at y = 0, body runs down to `depth`. */
export function bankPath(bumps: Array<[w: number, h: number]>, depth = 400) {
  const total = bumps.reduce((s, [w]) => s + w, 0);
  let x = -total / 2;
  let d = `M${x} ${depth} L${x} 0`;
  for (const [w, h] of bumps) {
    d += ` A${(w * 0.5).toFixed(1)} ${h} 0 0 1 ${(x + w).toFixed(1)} 0`;
    x += w;
  }
  return `${d} L${x} ${depth} Z`;
}

/** One big puff in the foreground bank; pushed by the pointer, poke it and it rains. */
export function Puff({ x, y, s = 1, bumps, tone = '#fff', shade = '#dcecf7', className, style }: { x: number; y: number; s?: number; bumps: Array<[number, number]>; tone?: string; shade?: string; className?: string; style?: CSSProperties }) {
  const d = bankPath(bumps);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={className} style={style}>
        <g data-fx="repel" data-r={300} data-depth={0.6}>
          <path d={d} fill={tone} />
          {/* soft underside, lit from above */}
          <path d={bankPath(bumps.map(([w, h]) => [w, h * 0.45]), 400)} transform="translate(0 46)" fill={shade} opacity={0.75} />
          <ellipse cx={-bumps[0][0] * 0.6} cy={-bumps[0][1] * 0.45} rx={bumps[0][0] * 0.16} ry={bumps[0][1] * 0.16} fill="#fff" opacity={0.9} />
        </g>
      </g>
    </g>
  );
}

/** Big stylised cumulus in the sky, framing the centre (≈600 × 220, origin at its base). */
const CUMULUS = 'M-290 40 C-334 40 -344 -4 -306 -18 C-318 -66 -258 -92 -214 -66 C-206 -134 -118 -156 -74 -104 C-52 -176 66 -186 96 -112 C126 -152 214 -142 224 -82 C274 -100 326 -62 304 -16 C336 -4 332 40 294 40 Z';
const CUMULUS_SHADE = 'M-290 40 C-330 40 -342 8 -318 -4 C-196 24 110 26 316 -2 C336 12 330 40 294 40 Z';
export function SkyBank({ x, y, s = 1, flip }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className="lw-drift" style={{ '--d': '36px', animationDuration: '30s' } as CSSProperties}>
        <g data-fx="repel" data-r={320} data-depth={0.5}>
          <path d={CUMULUS} fill="#fff" />
          <path d={CUMULUS_SHADE} fill="#d8ebf6" opacity={0.9} />
          <ellipse cx={-150} cy={-70} rx={30} ry={14} fill="#fff" opacity={0.95} />
          <ellipse cx={10} cy={-128} rx={34} ry={14} fill="#fff" opacity={0.95} />
        </g>
      </g>
    </g>
  );
}

/* ───────── a paper plane looping through the sky ───────── */

export function PaperPlane() {
  return (
    <g data-plane-fly>
      <g data-poke="cloud" transform="scale(1.4)">
        <path d="M38 0 L-30 -18 L-6 1 Z" fill="#fff" />
        <path d="M38 0 L-6 1 L-16 16 Z" fill="#d8ebf6" />
        <path d="M38 0 L-6 1 L-22 6 Z" fill="#eef6fb" />
      </g>
    </g>
  );
}

/* ───────── the spinning seal ───────── */

export function Seal({ className, style }: { className?: string; style?: CSSProperties }) {
  const text = 'study · build · belong · grow · ';
  return (
    <a href="#land" aria-label="Explore StudyLand" className={`lw-seal group block ${className ?? ''}`} style={style}>
      <svg viewBox="-60 -60 120 120" className="h-full w-full overflow-visible" aria-hidden>
        <circle r={58} fill="#1d2a24" />
        <circle r={57} fill="none" stroke="#fff8ec" strokeWidth={1.5} opacity={0.35} />
        <path id="lw-sealpath" d="M0 -43 a43 43 0 1 1 -0.01 0" fill="none" />
        <g className="lw-seal-spin">
          <text fill="#fff8ec" fontSize={10.4} fontWeight={700} letterSpacing={1.7} className="font-display uppercase">
            <textPath href="#lw-sealpath" textLength={266} lengthAdjust="spacing">{text}</textPath>
          </text>
        </g>
        <circle r={29} fill="none" stroke="#fff8ec" strokeWidth={1.5} strokeDasharray="2 4" opacity={0.5} />
        <g transform="scale(0.46) translate(0 6)" className="lw-seal-face">
          <PandaFace face="grin" />
        </g>
      </svg>
    </a>
  );
}
