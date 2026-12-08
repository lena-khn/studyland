/**
 * Drawing kit for the Focus backdrops: organic ridges, illustrated trees,
 * clouds, grass and little details. Flat fills with a second, lighter tone for
 * the lit side (no outlines), matching StudyLand's world art.
 */
import type { CSSProperties, ReactNode } from 'react';

export const W = 1600;
export const H = 1000;

/** Deterministic pseudo-random numbers, so a scene looks the same every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type P = [number, number];
const f = (n: number) => Math.round(n * 10) / 10;

/** A smooth (Catmull-Rom) line through points; closed down to `bottom` when given. */
export function smooth(pts: P[], bottom?: number) {
  let d = bottom != null ? `M${pts[0][0]} ${bottom} L${pts[0][0]} ${pts[0][1]}` : `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${p2[1]}`;
  }
  if (bottom != null) d += ` L${pts[pts.length - 1][0]} ${bottom} Z`;
  return d;
}

/** Rolling ridge from -120 to W+120 with `n` bumps around baseline y. */
export function ridgePts(y: number, amp: number, n: number, seed: number, peaky = false): P[] {
  const r = rng(seed);
  const pts: P[] = [];
  for (let i = 0; i <= n; i++) {
    const x = -160 + ((W + 320) * i) / n + (r() - 0.5) * (W / n) * 0.4;
    const up = peaky ? (i % 2 ? -amp * (0.7 + r() * 0.5) : amp * 0.2 * r()) : -amp * (0.3 + r() * 0.7);
    pts.push([f(x), f(y + up)]);
  }
  return pts;
}

export function Ridge({ y, amp, n, seed, fill, peaky, bottom = H + 80 }: { y: number; amp: number; n: number; seed: number; fill: string; peaky?: boolean; bottom?: number }) {
  return <path d={smooth(ridgePts(y, amp, n, seed, peaky), bottom)} fill={fill} />;
}

/** Snow-free soft mountains: a peak with a lit face. */
export function Mountains({ y, seed, fill, light, n = 5, h = 220 }: { y: number; seed: number; fill: string; light: string; n?: number; h?: number }) {
  const r = rng(seed);
  const peaks: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const cx = -100 + ((W + 200) * (i + 0.5)) / n + (r() - 0.5) * 120;
    const ph = h * (0.65 + r() * 0.5);
    const w = 260 + r() * 220;
    const top: P = [cx, y - ph];
    // rounded summits: both handles sit level with the peak
    const body = `M${cx - w} ${y + 40} C${cx - w * 0.55} ${y - ph * 0.3} ${cx - w * 0.3} ${y - ph} ${top[0]} ${top[1]} C${cx + w * 0.3} ${y - ph} ${cx + w * 0.55} ${y - ph * 0.3} ${cx + w} ${y + 40} Z`;
    const lit = `M${top[0]} ${top[1]} C${cx - w * 0.3} ${y - ph} ${cx - w * 0.55} ${y - ph * 0.3} ${cx - w} ${y + 40} L${cx - w * 0.25} ${y + 40} C${cx - w * 0.16} ${y - ph * 0.25} ${cx - w * 0.06} ${y - ph * 0.7} ${top[0]} ${top[1]} Z`;
    peaks.push(
      <g key={i}>
        <path d={body} fill={fill} />
        <path d={lit} fill={light} opacity={0.55} />
      </g>,
    );
  }
  return <>{peaks}</>;
}

/** A soft cloud with a shaded underside. Drifts slowly; gently pushed by the cursor. */
export function Cloud({ x, y, w, fill, shade, drift = 90, delay = 0, repel = true }: { x: number; y: number; w: number; fill: string; shade: string; drift?: number; delay?: number; repel?: boolean }) {
  const d = `M0 0 C${-w * 0.06} ${-w * 0.14} ${w * 0.12} ${-w * 0.2} ${w * 0.22} ${-w * 0.13} C${w * 0.26} ${-w * 0.32} ${w * 0.52} ${-w * 0.36} ${w * 0.6} ${-w * 0.18} C${w * 0.7} ${-w * 0.27} ${w * 0.9} ${-w * 0.22} ${w * 0.9} ${-w * 0.08} C${w * 1.02} ${-w * 0.08} ${w * 1.04} 0 ${w} 0 Z`;
  const s = `M${w * 0.04} 0 C${w * 0.2} ${-w * 0.07} ${w * 0.75} ${-w * 0.08} ${w * 0.98} 0 Z`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g data-repel={repel ? '' : undefined}>
        <g className="fx-drift" style={{ animationDuration: `${drift}s`, animationDelay: `${-delay}s` } as CSSProperties}>
          <path d={d} fill={fill} />
          <path d={s} fill={shade} />
        </g>
      </g>
    </g>
  );
}

/** A round, leafy tree: canopy of overlapping lobes with a lit crown. */
export function RoundTree({ x, y, s = 1, fill, light, trunk, sway = true, seed = 1 }: { x: number; y: number; s?: number; fill: string; light: string; trunk: string; sway?: boolean; seed?: number }) {
  const r = rng(seed);
  const lobes: Array<[number, number, number]> = [
    [0, -118, 58],
    [-44, -92, 44],
    [46, -94, 46],
    [-20, -150, 42],
    [24, -146, 44],
  ].map(([a, b, c]) => [a + (r() - 0.5) * 8, b + (r() - 0.5) * 8, c * (0.92 + r() * 0.16)]);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-7 0 C-5 -30 -6 -58 -3 -84 L5 -84 C6 -58 6 -30 8 0 Z" fill={trunk} />
      <g className={sway ? 'fx-sway' : undefined} style={{ transformOrigin: '0px -60px', animationDelay: `${-r() * 6}s` }}>
        {lobes.map(([a, b, c], i) => (
          <circle key={i} cx={a} cy={b} r={c} fill={fill} />
        ))}
        <circle cx={-14} cy={-150} r={30} fill={light} />
        <circle cx={-40} cy={-108} r={22} fill={light} />
        <circle cx={10} cy={-128} r={18} fill={light} opacity={0.7} />
      </g>
    </g>
  );
}

/** A soft pine: stacked, rounded tiers. */
export function Pine({ x, y, s = 1, fill, light, trunk }: { x: number; y: number; s?: number; fill: string; light: string; trunk: string }) {
  const tiers = [
    [0, 60],
    [-46, 50],
    [-88, 40],
    [-124, 28],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-6} y={-20} width={12} height={22} rx={3} fill={trunk} />
      {tiers.map(([ty, w], i) => (
        <g key={i}>
          <path d={`M${-w} ${ty - 6} C${-w * 0.6} ${ty - 30} ${-w * 0.2} ${ty - 70} 0 ${ty - 84} C${w * 0.2} ${ty - 70} ${w * 0.6} ${ty - 30} ${w} ${ty - 6} C${w * 0.5} ${ty + 4} ${-w * 0.5} ${ty + 4} ${-w} ${ty - 6} Z`} fill={fill} />
          <path d={`M0 ${ty - 84} C${-w * 0.2} ${ty - 70} ${-w * 0.6} ${ty - 30} ${-w} ${ty - 6} C${-w * 0.7} ${ty - 2} ${-w * 0.45} ${ty} ${-w * 0.3} ${ty} C${-w * 0.25} ${ty - 30} ${-w * 0.1} ${ty - 60} 0 ${ty - 84} Z`} fill={light} opacity={0.6} />
        </g>
      ))}
    </g>
  );
}

/** A cluster of round bushes. */
export function Bush({ x, y, s = 1, fill, light }: { x: number; y: number; s?: number; fill: string; light: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-70 0 C-74 -30 -50 -46 -30 -38 C-24 -62 12 -66 22 -44 C40 -54 70 -40 66 0 Z" fill={fill} />
      <path d="M-56 -22 C-52 -36 -36 -40 -28 -32 C-22 -50 4 -56 14 -42 C-2 -44 -16 -36 -20 -22 C-30 -28 -46 -28 -56 -22 Z" fill={light} />
    </g>
  );
}

/** Grass tufts scattered along a band. */
export function Grass({ y0, y1, n, seed, fill, x0 = -60, x1 = W + 60, sway = true }: { y0: number; y1: number; n: number; seed: number; fill: string; x0?: number; x1?: number; sway?: boolean }) {
  const r = rng(seed);
  return (
    <g fill={fill}>
      {Array.from({ length: n }, (_, i) => {
        // cluster towards the edges so the middle stays calm
        const u = r();
        const edge = u < 0.5 ? Math.pow(u * 2, 1.6) / 2 : 1 - Math.pow((1 - u) * 2, 1.6) / 2;
        const x = x0 + edge * (x1 - x0);
        const y = y0 + r() * (y1 - y0);
        const s = 0.6 + ((y - y0) / Math.max(1, y1 - y0)) * 0.9;
        return (
          <g key={i} transform={`translate(${f(x)} ${f(y)}) scale(${f(s)})`}>
            <path d="M-8 0 C-9 -10 -12 -16 -16 -20 C-8 -16 -4 -10 -2 -2 C-1 -12 0 -20 2 -26 C4 -18 4 -10 3 -2 C6 -10 10 -14 16 -16 C10 -10 8 -6 8 0 Z" className={sway ? 'fx-grass' : undefined} style={{ transformOrigin: '0 0', animationDelay: `${f(-r() * 5)}s` }} />
          </g>
        );
      })}
    </g>
  );
}

/** Tiny flowers: a dot of colour with a white heart. */
export function Flowers({ y0, y1, n, seed, colors, x0 = 0, x1 = W, size = 6 }: { y0: number; y1: number; n: number; seed: number; colors: string[]; x0?: number; x1?: number; size?: number }) {
  const r = rng(seed);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + r() * (x1 - x0);
        const y = y0 + r() * (y1 - y0);
        const s = size * (0.6 + ((y - y0) / Math.max(1, y1 - y0)) * 0.8);
        return (
          <g key={i} transform={`translate(${f(x)} ${f(y)})`}>
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={f(Math.cos((a * Math.PI) / 180) * s * 0.6)} cy={f(Math.sin((a * Math.PI) / 180) * s * 0.6)} r={f(s * 0.55)} fill={colors[i % colors.length]} />
            ))}
            <circle r={f(s * 0.35)} fill="#f6e3a1" />
          </g>
        );
      })}
    </g>
  );
}

/** Stars: a few twinkle, most just sit there. */
export function Stars({ n, seed, color = '#f3ecdc', y1 = 520 }: { n: number; seed: number; color?: string; y1?: number }) {
  const r = rng(seed);
  return (
    <g fill={color}>
      {Array.from({ length: n }, (_, i) => {
        const x = r() * W;
        const y = r() * y1;
        const s = 0.8 + r() * 1.8;
        return <circle key={i} cx={f(x)} cy={f(y)} r={f(s)} opacity={0.35 + r() * 0.6} className={i % 4 === 0 ? 'fx-twinkle' : undefined} style={{ animationDelay: `${f(-r() * 6)}s` }} />;
      })}
    </g>
  );
}

/** Fireflies for outdoor nights. */
export function Fireflies({ n, seed, y0 = 560, y1 = 860, color = '#f6dc8c' }: { n: number; seed: number; y0?: number; y1?: number; color?: string }) {
  const r = rng(seed);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${f(r() * W)} ${f(y0 + r() * (y1 - y0))})`}>
          <g className="fx-firefly" style={{ animationDelay: `${f(-r() * 9)}s`, animationDuration: `${f(7 + r() * 6)}s` }}>
            <circle r={9} fill={color} opacity={0.18} />
            <circle r={2.6} fill={color} />
          </g>
        </g>
      ))}
    </g>
  );
}

/** A soft sun (or a crescent moon at night) with a wide, feathered glow. */
export function Celestial({ x, y, night, sun, glow, sky }: { x: number; y: number; night: boolean; sun: string; glow: string; sky: string }) {
  const id = `cel${Math.round(x)}${Math.round(y)}${night ? 'n' : 'd'}`;
  return (
    <g>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={glow} stopOpacity={night ? 0.55 : 0.9} />
          <stop offset="0.35" stopColor={glow} stopOpacity={night ? 0.22 : 0.45} />
          <stop offset="1" stopColor={glow} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={night ? 220 : 320} fill={`url(#${id})`} />
      <circle cx={x} cy={y} r={night ? 30 : 44} fill={sun} />
      {night && <circle cx={x + 13} cy={y - 8} r={26} fill={sky} />}
    </g>
  );
}

/** Foreground ground: lighter where it meets the horizon, deeper toward you. */
export function Ground({ d, id, top, bottom }: { d: string; id: string; top: string; bottom: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}gnd`} x1="0" y1="700" x2="0" y2="1000" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id}gnd)`} />
    </>
  );
}
