/**
 * StudyLand's two guides: the llama and the panda.
 *
 * Drawn to match the onboarding art direction: flat, soft fills with gentle
 * one-step shading, no dark outlines, pink cheeks, tiny dark eyes with a white
 * catch-light. Every moving part (ears, eyes, legs, arms, scarf, tail) is its
 * own <g> so CSS can animate it independently — see the `m-*` classes in
 * src/styles/index.css. All of them pause with reduced motion and when the tab
 * is hidden.
 *
 * Coordinates: origin at the ground between the feet, y grows downward.
 */
import type { CSSProperties } from 'react';

export type LlamaMood = 'idle' | 'happy' | 'walk' | 'cheer';
export type PandaMood = 'wave' | 'happy' | 'peek' | 'idle';

/* ───────── shared palette ───────── */
const C = {
  fleece: '#fdf3e2',
  fleeceShade: '#f2e0c4',
  fleeceDeep: '#e4cba6',
  muzzle: '#fffaf1',
  hoof: '#7c5242',
  earIn: '#f7b9aa',
  cheek: '#f79f9c',
  eye: '#3a2b28',
  scarf: '#f4735d',
  scarfDark: '#dc5a47',
  blanketRim: '#ef7f4f',
  blanket: '#f8a94a',
  blanketBand: '#ffd36e',
  petal: '#fff4e4',
  flowerCore: '#f47f78',
  spark: '#ffcf3f',
  pandaBlack: '#2d2b2e',
  pandaWhite: '#fffdf9',
  pandaShade: '#ebe8e2',
  paw: '#f6a9b4',
  bandana: '#7cc46b',
  bandanaDark: '#5ea852',
  sprout: '#78c95a',
  sproutDark: '#4f9c3f',
};

/** Scalloped (fluffy) ellipse outline, built from outward arcs. */
function fluffPath(cx: number, cy: number, rx: number, ry: number, n: number, bulge = 0.62) {
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as const;
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i <= n; i++) {
    const [x, y] = pts[i % n];
    const [px, py] = pts[i - 1];
    const r = Math.hypot(x - px, y - py) * bulge;
    d += ` A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

const BODY_SHADE = fluffPath(-14, -86, 74, 42, 15);
const BODY = fluffPath(-14, -94, 71, 39, 15);
const TOPKNOT = fluffPath(50, -232, 27, 17, 9, 0.7);
const TOPKNOT_SHADE = fluffPath(50, -228, 27, 16, 9, 0.7);
const TAIL = fluffPath(-86, -104, 14, 16, 6, 0.7);

function Leg({ x, near, cls, delay }: { x: number; near: boolean; cls?: string; delay?: string }) {
  return (
    <g className={cls} style={delay ? ({ animationDelay: delay } as CSSProperties) : undefined}>
      <rect x={x - 11} y={-66} width={22} height={64} rx={10} fill={near ? C.fleece : C.fleeceShade} />
      <path d={`M${x - 11} -14 h22 v6 a8 8 0 0 1 -8 8 h-6 a8 8 0 0 1 -8 -8z`} fill={C.hoof} opacity={near ? 1 : 0.85} />
      {near && <path d={`M${x - 6} -58 v30`} stroke="#fff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />}
    </g>
  );
}

function LlamaEyes({ happy }: { happy: boolean }) {
  if (happy)
    return (
      <g fill="none" stroke={C.eye} strokeWidth={3.4} strokeLinecap="round">
        <path d="M33 -203 q5 -7 10 0" />
        <path d="M62 -203 q5 -7 10 0" />
      </g>
    );
  return (
    <g className="m-blink">
      <ellipse cx={38} cy={-203} rx={4.2} ry={5.4} fill={C.eye} />
      <ellipse cx={67} cy={-203} rx={4.2} ry={5.4} fill={C.eye} />
      <circle cx={39.6} cy={-205.4} r={1.6} fill="#fff" />
      <circle cx={68.6} cy={-205.4} r={1.6} fill="#fff" />
    </g>
  );
}

/** The llama: cream fleece, coral scarf, orange saddle blanket with a little flower. */
export function Llama({ mood = 'idle', sparks = true }: { mood?: LlamaMood; sparks?: boolean }) {
  const walking = mood === 'walk';
  const happy = mood === 'happy' || mood === 'cheer';
  return (
    <g>
      <ellipse cx={-6} cy={4} rx={84} ry={10} fill="#1f5a2e" opacity={0.16} />
      <g className={walking ? 'm-walk-bob' : 'm-breathe'}>
        {/* far legs */}
        <Leg x={-50} near={false} cls={walking ? 'm-leg' : undefined} delay="-0.35s" />
        <Leg x={30} near={false} cls={walking ? 'm-leg' : undefined} />
        {/* tail */}
        <g className="m-tail">
          <path d={TAIL} fill={C.fleeceShade} />
        </g>
        {/* body */}
        <path d={BODY_SHADE} fill={C.fleeceShade} />
        <path d={BODY} fill={C.fleece} />
        {/* saddle blanket */}
        <path d="M-62 -122 Q-20 -134 24 -122 L30 -78 Q-20 -62 -68 -78 Z" fill={C.blanketRim} />
        <path d="M-56 -117 Q-20 -127 18 -117 L23 -86 Q-20 -72 -61 -86 Z" fill={C.blanket} />
        <path d="M-63 -88 Q-20 -73 25 -88 L26 -81 Q-20 -66 -65 -81 Z" fill={C.blanketBand} />
        <g transform="translate(-20 -103)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={0} cy={-7} rx={4.6} ry={6.4} fill={C.petal} transform={`rotate(${a})`} />
          ))}
          <circle r={4.6} fill={C.flowerCore} />
        </g>
        {/* near legs */}
        <Leg x={-36} near cls={walking ? 'm-leg' : undefined} />
        <Leg x={42} near cls={walking ? 'm-leg' : undefined} delay="-0.35s" />
        {/* neck */}
        <path d="M18 -108 C16 -150 20 -178 28 -200 L74 -200 C72 -172 68 -142 64 -104 Z" fill={C.fleece} />
        <path d="M60 -150 C63 -128 64 -116 64 -104 L56 -104 C57 -120 57 -134 60 -150Z" fill={C.fleeceShade} opacity={0.8} />
        {[-178, -160, -142, -124].map((y, i) => (
          <circle key={y} cx={20 - i * 0.4} cy={y} r={7} fill={C.fleece} />
        ))}
        {/* scarf */}
        <path d="M14 -164 Q46 -150 78 -166 L80 -142 Q46 -126 13 -140 Z" fill={C.scarf} />
        <path d="M14 -150 Q46 -137 79 -152" stroke={C.scarfDark} strokeWidth={2.4} fill="none" opacity={0.6} />
        <g className="m-scarf">
          <path d="M56 -140 L74 -142 L80 -98 Q81 -92 74 -92 L62 -92 Q57 -92 57 -98 Z" fill={C.scarfDark} />
          <path d="M60 -110 h18 M61 -102 h18" stroke={C.scarf} strokeWidth={3} strokeLinecap="round" />
          <path d="M61 -92 v6 M67 -92 v7 M73 -92 v6" stroke={C.scarfDark} strokeWidth={2.4} strokeLinecap="round" />
        </g>
        {/* head */}
        <g className={happy ? undefined : 'm-head'}>
          <g className="m-ear m-ear-far">
            <ellipse cx={24} cy={-246} rx={10} ry={24} fill={C.fleeceShade} transform="rotate(-18 24 -246)" />
            <ellipse cx={25} cy={-244} rx={5} ry={15} fill={C.earIn} transform="rotate(-18 25 -244)" />
          </g>
          <g className="m-ear">
            <ellipse cx={78} cy={-248} rx={10} ry={24} fill={C.fleece} transform="rotate(16 78 -248)" />
            <ellipse cx={77} cy={-246} rx={5} ry={15} fill={C.earIn} transform="rotate(16 77 -246)" />
          </g>
          <ellipse cx={52} cy={-200} rx={41} ry={35} fill={C.fleece} />
          <path d="M14 -196 a38 34 0 0 0 76 0 a40 18 0 0 1 -76 0Z" fill={C.fleeceShade} opacity={0.55} />
          <path d={TOPKNOT_SHADE} fill={C.fleeceShade} />
          <path d={TOPKNOT} fill={C.fleece} />
          <ellipse cx={53} cy={-187} rx={21} ry={13} fill={C.muzzle} />
          <LlamaEyes happy={happy} />
          <path d="M47 -189 q2.6 3.2 5.2 0 q2.6 3.2 5.2 0" stroke={C.eye} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {happy && <path d="M48 -184 q4.5 6 9 0 z" fill="#c9594e" />}
          <ellipse cx={27} cy={-190} rx={8} ry={5} fill={C.cheek} opacity={0.85} />
          <ellipse cx={79} cy={-190} rx={8} ry={5} fill={C.cheek} opacity={0.85} />
        </g>
      </g>
      {sparks && (
        <g className="m-spark" stroke={C.spark} strokeWidth={5} strokeLinecap="round">
          <path d="M100 -246 l12 -12" />
          <path d="M104 -226 l18 -4" />
        </g>
      )}
    </g>
  );
}

/** Classic bush used in front of the panda (and in scenes). */
export function Bush({ x = 0, y = 0, s = 1, tone = 'deep' }: { x?: number; y?: number; s?: number; tone?: 'deep' | 'mid' }) {
  const a = tone === 'deep' ? '#2f9a49' : '#3fae55'; // body
  const b = tone === 'deep' ? '#3aa955' : '#4fbd5f'; // front lobes
  const dk = tone === 'deep' ? '#25803c' : '#33984a'; // underside / gaps
  const hi = tone === 'deep' ? '#57c06c' : '#6dcf7c'; // sunlit leaf tips
  const lobes: Array<[number, number, number, string]> = [
    [-78, -30, 44, a],
    [-20, -62, 62, b],
    [52, -48, 54, a],
    [104, -18, 40, b],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* dark under-layer peeks between lobes for depth */}
      <ellipse cx={10} cy={-6} rx={136} ry={22} fill={dk} />
      {lobes.map(([cx, cy, r, c], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill={c} />
      ))}
      <rect x={-122} y={-34} width={266} height={44} fill={a} />
      {/* soft shading along the bottom of each lobe */}
      <path d="M-122 -6 Q-70 6 -20 -4 Q40 8 96 -4 Q130 2 144 -6 V10 H-122Z" fill={dk} opacity={0.55} />
      {/* scalloped leaf edges on the sunny side */}
      <path d="M-104 -52 q8 -10 18 -8 q6 -10 18 -6" stroke={hi} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.75} />
      <path d="M-62 -100 q10 -14 24 -14 q8 -12 24 -10 q10 -6 22 0" stroke={hi} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.7} />
      <path d="M18 -86 q10 -12 24 -10 q10 -8 22 -2" stroke={hi} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.65} />
      <path d="M86 -42 q10 -8 20 -4" stroke={hi} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.65} />
      {/* a few leaf strokes for texture */}
      {[[-70, -24], [-34, -46], [-4, -70], [40, -30], [70, -52], [108, -12], [-96, -10], [12, -20]].map(([lx, ly], i) => (
        <path key={i} d={`M${lx} ${ly} q5 -6 11 -4`} stroke={i % 2 ? hi : dk} strokeOpacity={i % 2 ? 0.55 : 0.45} strokeWidth={3} fill="none" strokeLinecap="round" />
      ))}
      {/* tiny blossoms */}
      {[[-52, -66, '#fff'], [64, -74, '#ffd6e2'], [118, -34, '#fff']].map(([fx, fy, fc], i) => (
        <g key={i} transform={`translate(${fx} ${fy})`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx={0} cy={-3.4} rx={2.6} ry={3.4} fill={fc as string} transform={`rotate(${r})`} />
          ))}
          <circle r={2.2} fill="#ffd84a" />
        </g>
      ))}
      <path d="M-44 -104 a40 40 0 0 1 34 -16" stroke="#fff" strokeOpacity={0.22} strokeWidth={8} strokeLinecap="round" fill="none" />
    </g>
  );
}

/** The panda: black ears and arms, a little sprout on top and a green leaf bandana. */
export function Panda({ mood = 'wave', bush = true, sparks = true }: { mood?: PandaMood; bush?: boolean; sparks?: boolean }) {
  const waving = mood === 'wave' || mood === 'happy';
  const happy = mood === 'happy' || mood === 'wave';
  return (
    <g>
      <g className="m-breathe">
        {/* body */}
        <ellipse cx={0} cy={-58} rx={60} ry={62} fill={C.pandaShade} />
        <ellipse cx={0} cy={-62} rx={56} ry={58} fill={C.pandaWhite} />
        {/* arms */}
        {mood === 'peek' ? (
          <g fill={C.pandaBlack}>
            <ellipse cx={-46} cy={-96} rx={18} ry={14} />
            <ellipse cx={46} cy={-96} rx={18} ry={14} />
          </g>
        ) : (
          <>
            <g className={waving ? 'm-wave-l' : undefined}>
              <path d="M-74 -150 Q-64 -110 -38 -90" stroke={C.pandaBlack} strokeWidth={30} strokeLinecap="round" fill="none" />
              <PawPad x={-75} y={-152} r={-24} />
            </g>
            <g className={waving ? 'm-wave-r' : undefined}>
              <path d="M38 -90 Q64 -110 74 -150" stroke={C.pandaBlack} strokeWidth={30} strokeLinecap="round" fill="none" />
              <PawPad x={75} y={-152} r={24} />
            </g>
          </>
        )}
        {/* bandana */}
        <path d="M-44 -104 Q0 -90 44 -104 L32 -86 Q6 -52 0 -48 Q-6 -52 -32 -86 Z" fill={C.bandana} />
        <path d="M-44 -104 Q0 -90 44 -104 L42 -98 Q0 -84 -42 -98Z" fill={C.bandanaDark} opacity={0.6} />
        <circle cx={0} cy={-76} r={10} fill="#fff" opacity={0.92} />
        <path d="M0 -70 v-9 M0 -74 q-5 -2 -5 -7 q5 0 5 5 M0 -76 q5 -2 5 -7 q-5 0 -5 5" stroke={C.bandanaDark} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        {/* head */}
        <g className={mood === 'peek' ? 'm-peek-look' : 'm-head'}>
          <circle cx={-43} cy={-194} r={18} fill={C.pandaBlack} />
          <circle cx={43} cy={-194} r={18} fill={C.pandaBlack} />
          <circle cx={-43} cy={-194} r={8} fill="#4a474b" />
          <circle cx={43} cy={-194} r={8} fill="#4a474b" />
          <ellipse cx={0} cy={-150} rx={58} ry={52} fill={C.pandaShade} />
          <ellipse cx={0} cy={-153} rx={56} ry={49} fill={C.pandaWhite} />
          {/* sprout */}
          <g className="m-sprout">
            <path d="M1 -201 q-2 -12 2 -21" stroke={C.sproutDark} strokeWidth={3.2} fill="none" strokeLinecap="round" />
            <ellipse cx={-8} cy={-222} rx={10} ry={5.6} fill={C.sprout} transform="rotate(-28 -8 -222)" />
            <ellipse cx={12} cy={-226} rx={11} ry={6} fill={C.sprout} transform="rotate(24 12 -226)" />
            <path d="M5 -225 l12 2" stroke={C.sproutDark} strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
          </g>
          {/* eye patches */}
          <ellipse cx={-22} cy={-153} rx={14} ry={17} fill={C.pandaBlack} transform="rotate(28 -22 -153)" />
          <ellipse cx={22} cy={-153} rx={14} ry={17} fill={C.pandaBlack} transform="rotate(-28 22 -153)" />
          {happy ? (
            // stroke on each path: the ink pass (svg.sl-inked) repaints paths that don't set their own,
            // which turned these white arcs dark on the black patches (the eyes looked missing)
            <g>
              <path d="M-28 -152 q6 -7 12 0" fill="none" stroke="#fff" strokeWidth={3.8} strokeLinecap="round" />
              <path d="M16 -152 q6 -7 12 0" fill="none" stroke="#fff" strokeWidth={3.8} strokeLinecap="round" />
            </g>
          ) : (
            <g className="m-blink">
              <circle cx={-21} cy={-154} r={5.2} fill="#fff" />
              <circle cx={21} cy={-154} r={5.2} fill="#fff" />
              <circle cx={-20} cy={-153} r={3.4} fill={C.pandaBlack} />
              <circle cx={22} cy={-153} r={3.4} fill={C.pandaBlack} />
            </g>
          )}
          <ellipse cx={0} cy={-135} rx={6.5} ry={4.4} fill={C.pandaBlack} />
          {happy ? (
            <>
              <path d="M-11 -127 Q0 -110 11 -127 Z" fill="#6b2d33" />
              <ellipse cx={0} cy={-119} rx={5} ry={3} fill="#f48a95" />
            </>
          ) : (
            <path d="M-6 -127 q3 4 6 0 q3 4 6 0" stroke={C.pandaBlack} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          )}
          <ellipse cx={-38} cy={-130} rx={8.5} ry={5.2} fill={C.cheek} opacity={0.8} />
          <ellipse cx={38} cy={-130} rx={8.5} ry={5.2} fill={C.cheek} opacity={0.8} />
        </g>
      </g>
      {sparks && mood !== 'peek' && (
        <g className="m-spark" stroke={C.spark} strokeWidth={5} strokeLinecap="round" style={{ animationDelay: '-1.1s' }}>
          <path d="M-98 -176 l-14 -8" />
          <path d="M-92 -156 l-18 6" />
        </g>
      )}
      {bush && <Bush x={10} y={34} s={1.05} />}
    </g>
  );
}

function PawPad({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <ellipse cx={0} cy={2} rx={7} ry={6} fill={C.paw} />
      {[-7, 0, 7].map((dx) => (
        <circle key={dx} cx={dx} cy={-7 + Math.abs(dx) * 0.3} r={2.8} fill={C.paw} />
      ))}
    </g>
  );
}

/* ───────── Activity vignettes (focus timer) ───────── */

/** Panda sitting on a cushion, reading. Pages turn every so often. */
export function PandaReading() {
  return (
    <g>
      <ellipse cx={0} cy={6} rx={92} ry={10} fill="#8a6b4a" opacity={0.12} />
      {/* cushion */}
      <ellipse cx={0} cy={-6} rx={78} ry={16} fill="#f6c88a" />
      <ellipse cx={0} cy={-11} rx={74} ry={12} fill="#ffdca6" />
      {/* stack of books + plant */}
      <g transform="translate(96 0)">
        <rect x={-22} y={-14} width={44} height={14} rx={3} fill="#7cc46b" />
        <rect x={-19} y={-26} width={40} height={12} rx={3} fill="#f4735d" />
        <rect x={-21} y={-36} width={42} height={10} rx={3} fill="#ffd36e" />
        <path d="M-20 -8 h40 M-16 -20 h34" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} />
        <path d="M-10 -36 h20 l-3 -16 h-14z" fill="#e08a62" />
        <g className="m-sprout">
          <path d="M0 -52 v-14" stroke={C.sproutDark} strokeWidth={2.6} strokeLinecap="round" />
          <ellipse cx={-7} cy={-66} rx={8} ry={4.4} fill={C.sprout} transform="rotate(-30 -7 -66)" />
          <ellipse cx={8} cy={-70} rx={9} ry={4.8} fill={C.sprout} transform="rotate(26 8 -70)" />
        </g>
      </g>
      <g className="m-breathe">
        {/* legs */}
        <ellipse cx={-34} cy={-16} rx={22} ry={15} fill={C.pandaBlack} />
        <ellipse cx={34} cy={-16} rx={22} ry={15} fill={C.pandaBlack} />
        <ellipse cx={-40} cy={-16} rx={8} ry={7} fill={C.paw} />
        <ellipse cx={40} cy={-16} rx={8} ry={7} fill={C.paw} />
        {/* body */}
        <ellipse cx={0} cy={-58} rx={50} ry={46} fill={C.pandaShade} />
        <ellipse cx={0} cy={-61} rx={47} ry={43} fill={C.pandaWhite} />
        <path d="M-40 -88 Q0 -76 40 -88 L30 -74 Q6 -46 0 -44 Q-6 -46 -30 -74Z" fill={C.bandana} />
        {/* head (looking down at the book) */}
        <g className="m-read-head">
          <circle cx={-38} cy={-168} r={15} fill={C.pandaBlack} />
          <circle cx={38} cy={-168} r={15} fill={C.pandaBlack} />
          <ellipse cx={0} cy={-128} rx={50} ry={44} fill={C.pandaShade} />
          <ellipse cx={0} cy={-131} rx={48} ry={41} fill={C.pandaWhite} />
          <g>
            <path d="M1 -171 q-2 -10 2 -18" stroke={C.sproutDark} strokeWidth={3} fill="none" strokeLinecap="round" />
            <ellipse cx={-7} cy={-189} rx={9} ry={5} fill={C.sprout} transform="rotate(-28 -7 -189)" />
            <ellipse cx={10} cy={-192} rx={10} ry={5.4} fill={C.sprout} transform="rotate(24 10 -192)" />
          </g>
          <ellipse cx={-19} cy={-128} rx={12} ry={14} fill={C.pandaBlack} transform="rotate(28 -19 -128)" />
          <ellipse cx={19} cy={-128} rx={12} ry={14} fill={C.pandaBlack} transform="rotate(-28 19 -128)" />
          <g fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round">
            <path d="M-25 -126 q5 4 10 0" />
            <path d="M15 -126 q5 4 10 0" />
          </g>
          <ellipse cx={0} cy={-112} rx={5.5} ry={3.8} fill={C.pandaBlack} />
          <path d="M-5 -106 q2.5 3 5 0 q2.5 3 5 0" stroke={C.pandaBlack} strokeWidth={2} fill="none" strokeLinecap="round" />
          <ellipse cx={-33} cy={-108} rx={7} ry={4.4} fill={C.cheek} opacity={0.8} />
          <ellipse cx={33} cy={-108} rx={7} ry={4.4} fill={C.cheek} opacity={0.8} />
        </g>
        {/* open book held in both paws */}
        <g transform="translate(0 -58)">
          <path d="M-46 -6 Q-24 -16 0 -6 Q24 -16 46 -6 L46 22 Q24 12 0 22 Q-24 12 -46 22Z" fill={C.bandanaDark} />
          <path d="M-42 -8 Q-22 -16 0 -6 L0 18 Q-22 9 -42 18Z" fill="#fffaf0" />
          <path d="M42 -8 Q22 -16 0 -6 L0 18 Q22 9 42 18Z" fill="#fff3df" />
          <g className="m-page">
            <path d="M0 -6 Q22 -16 40 -8 L40 16 Q22 8 0 18Z" fill="#fffaf0" />
          </g>
          <path d="M-34 -2 h24 M-34 4 h22 M-34 10 h18 M10 -2 h24 M10 4 h20" stroke="#cbbca4" strokeWidth={1.6} strokeLinecap="round" />
          <ellipse cx={-48} cy={6} rx={12} ry={11} fill={C.pandaBlack} />
          <ellipse cx={48} cy={6} rx={12} ry={11} fill={C.pandaBlack} />
        </g>
      </g>
    </g>
  );
}

/** Llama resting with a mug of cocoa (breaks). */
export function LlamaTea() {
  return (
    <g>
      <ellipse cx={0} cy={6} rx={96} ry={10} fill="#8a6b4a" opacity={0.12} />
      {/* little table + mug */}
      <g transform="translate(92 0)">
        <rect x={-30} y={-46} width={60} height={9} rx={4} fill="#c98f5f" />
        <rect x={-24} y={-38} width={7} height={38} rx={3} fill="#b57a4d" />
        <rect x={17} y={-38} width={7} height={38} rx={3} fill="#b57a4d" />
        <rect x={-12} y={-70} width={24} height={24} rx={6} fill="#f4735d" />
        <path d="M12 -64 a7 7 0 0 1 0 13" stroke="#f4735d" strokeWidth={4} fill="none" />
        <ellipse cx={0} cy={-70} rx={10} ry={3} fill="#8a5a3c" />
        {[-5, 4].map((dx, i) => (
          <path key={dx} d={`M${dx} -76 q-4 -6 0 -12 q4 -6 0 -12`} stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" className="anim-steam" style={{ animationDelay: `${i * -1.4}s` }} />
        ))}
      </g>
      <g transform="translate(-10 0) scale(0.78)">
        <Llama mood="idle" sparks={false} />
      </g>
    </g>
  );
}

/* ───────── Standalone wrappers ───────── */

export function LlamaArt({ mood = 'idle', className, style, sparks, bush = false }: { mood?: LlamaMood; className?: string; style?: CSSProperties; sparks?: boolean; /** stand behind a bush (its legs tuck into the leaves) */ bush?: boolean }) {
  return (
    <svg viewBox="-110 -290 240 304" className={className} style={style} aria-hidden overflow="visible">
      <Llama mood={mood} sparks={sparks} />
      {bush && <Bush x={4} y={30} s={0.92} />}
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
