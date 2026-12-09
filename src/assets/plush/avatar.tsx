/**
 * The plush avatar: StudyLand's player character, drawn in the shared plush
 * line (./kit.tsx) with the companions' proportions and material — a big
 * round head (≈ 60% of the figure), a short round bean body with side seams
 * and a sewn-in tag, stubby legs, mitten hands and chunky booties, one step of
 * soft shading on every shape, felt sheen, glossy eyes and blush.
 *
 * Feet are anchored at (0,0) and a standing figure is ≈ 55 units tall, the
 * frame every scene already places avatars in. The figure is built from
 * independent layers (hair, top, bottoms, shoes, hat, glasses, bag, extra) so
 * any combination renders. Idle life (blink, breathe, bob, fidget, expression
 * swap) is CSS on plain <g> wrappers — never on an element that also carries
 * a `transform` attribute — and pauses for reduced motion.
 */
import {
  OUTFITS,
  wornGlasses,
  wornHat,
  type Accessory,
  type AvatarConfig,
  type Bag,
  type Bottom,
  type Glasses,
  type HairStyle,
  type Hat,
  type Outfit,
  type Pose,
  type ShoeStyle,
  EYE_COLORS,
} from './config';
import { ArcEye, Blush, Gloss, GlossEye, INK, MOUTH, NOINK, Shade, Sparkle, Stitch, TONGUE, Tube, Zzz, line, outline, tone, useSheen, type EyeLook } from './kit';

const shade = tone;
const tol = (fill: string, opacity = 1) => outline(fill, opacity);

/* ═════════════════════════ poses ═════════════════════════ */

type ArmKind = 'down' | 'hold' | 'hug' | 'up' | 'eat' | 'reach' | 'raise' | 'brush' | 'type' | 'chin' | 'hip';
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
  // moods
  happy: { sitting: false, tilt: -4, l: 'down', r: 'down' },
  proud: { sitting: false, tilt: -5, l: 'hip', r: 'hip' },
  relax: { sitting: true, tilt: -8, l: 'hug', r: 'hug' },
};

/**
 * Arm path in torso-local coordinates (shoulders at (±8, 2.2)). s = -1 left,
 * 1 right. Plush arms are short and chubby: each pose is a bend (c) and an
 * end (e) measured from the shoulder; the mitten hand sits on the end.
 */
const ARM_BENDS: Record<ArmKind, { c: [number, number]; e: [number, number]; sit?: { c: [number, number]; e: [number, number] } }> = {
  down: { c: [3, 4.8], e: [2.2, 9.1], sit: { c: [2.5, 4.1], e: [0.5, 7.4] } },
  hold: { c: [2.5, 4.9], e: [-1.3, 6.1], sit: { c: [2.1, 4.1], e: [-1.8, 6.2] } },
  hug: { c: [2.5, 4.9], e: [-2.8, 5.2] },
  // raised arms swing wide so the mitten clears the big plush head
  up: { c: [7.4, 0.6], e: [10.6, -5.2] },
  eat: { c: [4.6, 3], e: [-0.4, -1.4] },
  reach: { c: [4.3, 2.6], e: [5.4, 6.1] },
  raise: { c: [5.4, -1.8], e: [4.5, -8.5] },
  brush: { c: [5.9, 1.8], e: [6.8, -3.2] },
  type: { c: [2.8, 5.7], e: [-2.3, 8.5] },
  chin: { c: [2.4, 6], e: [-4.6, 0] },
  hip: { c: [6.2, 3.8], e: [2, 8.2] },
};
function armPath(kind: ArmKind, s: number, sitting: boolean): { d: string; hand: [number, number] } {
  const b = ARM_BENDS[kind] ?? ARM_BENDS.down;
  const { c, e } = sitting && b.sit ? b.sit : b;
  const sx = 8 * s;
  const sy = 2.2;
  const ex = sx + e[0] * s;
  const ey = sy + e[1];
  const lift = kind === 'up' ? -0.6 : 0.2;
  return { d: `M${sx} ${sy} Q${sx + c[0] * s} ${sy + c[1]} ${ex} ${ey}`, hand: [ex + (kind === 'up' ? 0.2 * s : 0), ey + lift] };
}

const PANTS: Record<Outfit, string> = { hoodie: '#8098c0', tee: '#6f86b3', dress: '', overalls: '#8eaad0', sweater: '#b08a6c', cardigan: '#7d8fae', pajamas: '' };
const SHOES: Record<Outfit, string> = { hoodie: '#fffaf3', tee: '#fffaf3', dress: '#ef6f86', overalls: '#b98458', sweater: '#8b6a55', cardigan: '#c6b3f2', pajamas: '#f7a7bf' };
const SHOE_FOR: Record<Outfit, ShoeStyle> = { hoodie: 'sneakers', tee: 'sneakers', dress: 'maryjanes', overalls: 'boots', sweater: 'boots', cardigan: 'maryjanes', pajamas: 'slippers' };
const HAT_COLOR: Record<Hat, string> = { none: '#c6b3f2', beanie: '#c6b3f2', sunhat: '#f3cf7d', cap: '#9ed8f7', beret: '#f4735d', bucket: '#b9d8b5' };

/* ═════════════════════════ pieces ═════════════════════════ */

/** A round plush mitten hand: shaded rim, lighter face, a soft gloss. */
function Hand({ at: [x, y], skin }: { at: [number, number]; skin: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={2.85} fill={shade(skin, -0.1)} {...tol(skin)} />
      <circle cx={x - 0.42} cy={y - 0.42} r={2.3} fill={skin} />
      <Gloss x={x - 0.95} y={y - 1.05} rx={0.95} opacity={0.5} />
    </g>
  );
}

/** Plush bootie: the shoe drawn a size chunkier, centred on its own x. */
function Bootie({ x, ...rest }: { x: number; style: ShoeStyle; c: string; accent: string }) {
  return (
    <g transform={`translate(${x} 0) scale(1.14) translate(${-x} 0)`}>
      <Shoe x={x} {...rest} />
    </g>
  );
}

/** Round mitten shoes. */
function Shoe({ x, style, c, accent }: { x: number; style: ShoeStyle; c: string; accent: string }) {
  const dk = shade(c, -0.16);
  if (style === 'slippers') {
    return (
      <g>
        <ellipse cx={x} cy={-2.1} rx={4.5} ry={2.6} fill={c} {...tol(c)} />
        <path d={`M${x - 3.6} -1.4 Q${x} 0.4 ${x + 3.8} -1.2`} stroke={dk} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        <circle cx={x + 0.2} cy={-3.9} r={1.55} fill="#fffaf3" {...tol('#fffaf3')} />
        <Gloss x={x - 1.8} y={-3.2} rx={1} opacity={0.45} />
      </g>
    );
  }
  const boot = style === 'boots';
  const top = boot ? -5.8 : -3.9;
  return (
    <g>
      <path
        d={`M${x - 4} -0.2 C${x - 4.7} ${top + 0.8} ${x - 2.6} ${top - 0.3} ${x - 0.1} ${top} C${x + 2.7} ${top} ${x + 4.8} ${top + 1.3} ${x + 4.4} -0.2 Q${x + 4.2} 0.7 ${x + 3} 0.7 H${x - 3} Q${x - 4} 0.7 ${x - 4} -0.2 Z`}
        fill={c}
        {...tol(c)}
      />
      <path d={`M${x - 3.6} -0.5 H${x + 4}`} stroke={style === 'sneakers' ? '#ffffff' : dk} strokeWidth={1.1} strokeLinecap="round" />
      {style === 'sneakers' && <path d={`M${x - 1.6} ${top + 1.1} l2.6 1.3 M${x - 0.6} ${top + 0.6} l2.4 1.2`} stroke={accent} strokeWidth={0.75} strokeLinecap="round" />}
      {style === 'maryjanes' && <path d={`M${x - 3} ${top + 0.9} L${x + 2.4} ${top + 0.2}`} stroke={shade(c, -0.32)} strokeWidth={0.9} strokeLinecap="round" />}
      {style === 'maryjanes' && <circle cx={x + 2.2} cy={top + 0.3} r={0.55} fill="#f2bd4b" stroke={line('#f2bd4b')} strokeWidth={0.25} />}
      {boot && <Stitch d={`M${x - 3.5} ${top + 1.7} H${x + 3.6}`} c={c} light />}
      <Gloss x={x - 1.6} y={top + 1} rx={1.3} ry={0.55} rot={-12} opacity={0.5} />
    </g>
  );
}

/** Torso: a soft, round plush bean, shoulders at y=0, hem at y=L. */
const torsoPath = (L: number, w0 = 7.6, w1 = 10.8) =>
  `M${-w0} 0.5 C${-w0 - 3} 0.5 ${-w1} ${L * 0.2} ${-w1} ${L - 4} Q${-w1} ${L + 0.6} ${-w1 + 4.2} ${L + 0.6} L${w1 - 4.2} ${L + 0.6} Q${w1} ${L + 0.6} ${w1} ${L - 4} C${w1} ${L * 0.2} ${w0 + 3} 0.5 ${w0} 0.5 Z`;
const dressPath = (L: number) =>
  `M-7.5 0.5 C-9.6 0.5 -10 2.6 -9.8 4.4 L-13 ${L - 1.4} Q-13.2 ${L + 1} -10.8 ${L + 1} H10.8 Q13.2 ${L + 1} 13 ${L - 1.4} L9.8 4.4 C10 2.6 9.6 0.5 7.5 0.5Z`;
/** The outline of whatever the body wears (for sheen and shading overlays). */
const outfitShape = (outfit: Outfit, L: number) => (outfit === 'dress' ? dressPath(L) : torsoPath(L));

/** Plush details shared by every top: side seams and a tiny sewn-in tag. */
function PlushSeams({ c, L, tag }: { c: string; L: number; tag?: boolean }) {
  return (
    <g>
      <Stitch d={`M-9.2 ${L * 0.34} Q-9.6 ${L * 0.66} -8.4 ${L - 1.8}`} c={c} opacity={0.45} />
      <Stitch d={`M9.2 ${L * 0.34} Q9.6 ${L * 0.66} 8.4 ${L - 1.8}`} c={c} opacity={0.45} />
      {tag && (
        <g>
          <path d={`M10.3 ${L * 0.56} h2.5 v3 l-1.25 -0.75 l-1.25 0.75z`} fill="#fffaf3" {...tol('#e9dcc8')} />
          <path d={`M11.55 ${L * 0.56 + 1.5} c-0.4 -0.5 -1 -0.1 -0.5 0.35 l0.5 0.45 0.5 -0.45 c0.5 -0.45 -0.1 -0.85 -0.5 -0.35z`} fill="#f78fa7" />
        </g>
      )}
    </g>
  );
}

function OutfitBody({ outfit, c, L }: { outfit: Outfit; c: string; L: number }) {
  const dk = shade(c, -0.15);
  const hem = <Stitch d={`M-9.4 ${L - 1.1} H9.4`} c={c} />;
  switch (outfit) {
    case 'hoodie':
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d={`M-10.4 ${L - 1.3} H10.4`} stroke={dk} strokeWidth={1.8} strokeLinecap="round" />
          <path d={`M-5.4 ${L - 7} H5.4 L6.8 ${L - 2.8} H-6.8 Z`} fill={shade(c, -0.06)} {...tol(c, 0.5)} />
          <Stitch d={`M-4.8 ${L - 6.2} H4.8`} c={c} />
          <path d="M-8 1 C-6.6 5.4 6.6 5.4 8 1" stroke={dk} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <path d="M-2.2 4 v4.2 M2.2 4 v4.2" stroke="#fffaf3" strokeWidth={0.9} strokeLinecap="round" />
          <circle cx={-2.2} cy={8.6} r={0.8} fill="#fffaf3" stroke={line('#fffaf3')} strokeWidth={0.3} />
          <circle cx={2.2} cy={8.6} r={0.8} fill="#fffaf3" stroke={line('#fffaf3')} strokeWidth={0.3} />
        </g>
      );
    case 'sweater': {
      let zig = 'M-9.8 7';
      for (let i = 0; i < 12; i++) zig += ` l1.633 ${i % 2 ? 1.5 : -1.5}`;
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d="M-6 0.9 C-4 4 4 4 6 0.9" stroke={dk} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <path d={zig} stroke="#ffffff" strokeOpacity={0.8} strokeWidth={1} fill="none" strokeLinejoin="round" />
          <path d="M0 10.6 c-1.2 -1.6 -3 -0.4 -1.6 1 l1.6 1.4 1.6 -1.4 c1.4 -1.4 -0.4 -2.6 -1.6 -1z" fill="#ffffff" stroke={line(c)} strokeWidth={0.3} opacity={0.9} />
          <path d={Array.from({ length: 10 }, (_, i) => `M${-8.1 + i * 1.8} ${L - 2} v2`).join(' ')} stroke={dk} strokeOpacity={0.7} strokeWidth={0.7} />
        </g>
      );
    }
    case 'dress': {
      let scal = `M-11.6 ${L - 0.6}`;
      for (let i = 0; i < 9; i++) scal += ` q1.29 1.4 2.58 0`;
      return (
        <g>
          <path d={dressPath(L)} fill={c} {...tol(c)} />
          <path d={scal} stroke="#ffffff" strokeOpacity={0.9} strokeWidth={1} fill="none" />
          <path d="M-9.2 7.4 Q0 8.6 9.2 7.4" stroke={shade(c, -0.2)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d="M0 8 l-2.4 -1.6 v3.2z M0 8 l2.4 -1.6 v3.2z" fill={shade(c, -0.25)} stroke={line(c)} strokeWidth={0.3} strokeLinejoin="round" />
          <ellipse cx={-2.9} cy={1.8} rx={3.3} ry={2.1} fill="#fffaf3" {...tol('#fffaf3', 0.7)} />
          <ellipse cx={2.9} cy={1.8} rx={3.3} ry={2.1} fill="#fffaf3" {...tol('#fffaf3', 0.7)} />
          <path d={`M-4 ${L - 5} q2 -2.4 0 -5`} stroke={shade(c, -0.18)} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
          <path d={`M4.6 ${L - 4} q-1.6 -2.6 0.4 -5.4`} stroke={shade(c, -0.18)} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
        </g>
      );
    }
    case 'overalls': {
      const den = PANTS.overalls;
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d={`M-10.6 ${L - 5} H10.6 L10.8 ${L - 2.6} Q10.8 ${L + 0.6} 7.6 ${L + 0.6} H-7.6 Q-10.8 ${L + 0.6} -10.8 ${L - 2.6} Z`} fill={den} {...tol(den)} />
          <path d={`M-6.2 5.4 Q-6.2 4.4 -5.2 4.4 H5.2 Q6.2 4.4 6.2 5.4 V${L - 4.6} H-6.2Z`} fill={den} {...tol(den)} />
          <Stitch d={`M-5.4 5.4 V${L - 4.8} M5.4 5.4 V${L - 4.8}`} c={den} light />
          <path d="M-8 0.8 L-5.4 5 M8 0.8 L5.4 5" stroke={den} strokeWidth={1.8} strokeLinecap="round" />
          <circle cx={-4.7} cy={5.9} r={0.95} fill="#f2bd4b" stroke={line('#f2bd4b')} strokeWidth={0.3} />
          <circle cx={4.7} cy={5.9} r={0.95} fill="#f2bd4b" stroke={line('#f2bd4b')} strokeWidth={0.3} />
          <rect x={-3} y={7.6} width={6} height={4} rx={1} fill={shade(den, 0.12)} stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.5} strokeDasharray="0.8 0.6" />
        </g>
      );
    }
    case 'cardigan': {
      const tee = '#fffaf3';
      return (
        <g>
          <path d={torsoPath(L)} fill={tee} {...tol(c)} />
          <path d={`M-7.6 0.5 C-10.1 0.5 -10.8 ${L * 0.32} -10.8 ${L - 3} Q-10.8 ${L + 0.6} -7.4 ${L + 0.6} H-1.2 L-3.6 1.2 Z`} fill={c} {...tol(c)} />
          <path d={`M7.6 0.5 C10.1 0.5 10.8 ${L * 0.32} 10.8 ${L - 3} Q10.8 ${L + 0.6} 7.4 ${L + 0.6} H1.2 L3.6 1.2 Z`} fill={c} {...tol(c)} />
          {[0.35, 0.6, 0.85].map((f) => (
            <circle key={f} cx={-2.4 + f * 0.6} cy={L * f} r={0.85} fill={shade(c, -0.3)} />
          ))}
          <rect x={4} y={L - 6.4} width={4.6} height={3.6} rx={1} fill={shade(c, -0.08)} {...tol(c, 0.5)} />
          <path d={`M-8.4 ${L - 0.8} H-1.6 M1.6 ${L - 0.8} H8.4`} stroke={dk} strokeWidth={1.3} strokeLinecap="round" />
        </g>
      );
    }
    case 'tee':
      return (
        <g>
          <path d={torsoPath(L)} fill={c} {...tol(c)} />
          <path d="M-4.6 0.9 C-3 3.4 3 3.4 4.6 0.9" stroke={shade(c, -0.16)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d="M-1.6 9 l1.6 -1.8 1.6 1.8 -1.6 1.8z" fill="#ffffff" stroke={line(c)} strokeWidth={0.3} opacity={0.85} />
          {hem}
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
              <circle key={`${x}${y}`} cx={x} cy={y} r={0.95} fill="#ffffff" opacity={0.85} />
            ))}
          <path d="M-6.4 0.8 L0 5 L-1.4 0.8 Z M6.4 0.8 L0 5 L1.4 0.8 Z" fill={shade(c, 0.45)} {...tol(c, 0.6)} />
          <path d={`M0 5 V${L}`} stroke={shade(c, -0.18)} strokeWidth={0.7} />
          {[8, 12, 16].filter((y) => y < L).map((y) => (
            <circle key={y} cx={0} cy={y} r={0.7} fill={shade(c, -0.3)} />
          ))}
          {hem}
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
  const strand = shade(c, -0.25);
  switch (style) {
    case 'bob':
      return <path d="M-15.6 7 C-17 -6 -13 -15.6 0 -15.6 C13 -15.6 17 -6 15.6 7 C15 10 11.6 10.6 10 8 L-10 8 C-11.6 10.6 -15 10 -15.6 7Z" fill={c} {...o} />;
    case 'long':
      return (
        <g>
          <path d="M-15 -2 C-16 -14 -9 -16 0 -16 C9 -16 16 -14 15 -2 L16.2 18 C16.4 22 12.4 23 10.4 21 C8.4 24 4.4 23 3.2 21 L-3.2 21 C-4.4 23 -8.4 24 -10.4 21 C-12.4 23 -16.4 22 -16.2 18Z" fill={c} {...o} />
          <path d="M-13.4 6 q0.6 7 -0.6 12 M13.4 6 q-0.6 7 0.6 12" stroke={strand} strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
        </g>
      );
    case 'buns':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s}>
              <circle cx={s * 10.4} cy={-13.4} r={5.6} fill={c} {...o} />
              <path d={`M${s * 8.2} -16.8 q${s * 2.6} 1.6 ${s * 4.4} -0.2`} stroke={strand} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
              <Gloss x={s * 9.2} y={-15.6} rx={1.4} opacity={0.4} />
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
            <path d="M14 -10 q3.4 5 1.2 12" stroke={strand} strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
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
              <path d={`M${s * 12.4} -12.6 q${s * 2.4} -1.4 ${s * 4.2} 0.4`} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.9} fill="none" strokeLinecap="round" />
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
  const hi = <path d="M-9.6 -10.4 Q-6 -14 -1.4 -14.4" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.3} fill="none" strokeLinecap="round" />;
  if (style === 'curly') {
    return (
      <g>
        {CURLS_FRONT.map(([x, y, r]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={c} {...o} />
        ))}
        <path d="M-10.6 -9.6 q1.4 -1.6 3 -1.2 M-1 -12.4 q1.4 -1.4 3 -0.8" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      <path d={FRONT[style]} fill={c} {...o} />
      {style === 'short' && <path d="M0 -15.2 q2 -4 5 -3 q-3 0.4 -3 3.4z" fill={c} {...o} />}
      {(style === 'bob' || style === 'buns' || style === 'puffs' || style === 'short') && (
        <path d="M-4 -12 q1 3 0 6 M5 -12 q-0.6 3 -2.6 5.8" stroke={shade(c, -0.28)} strokeOpacity={0.5} strokeWidth={0.7} fill="none" strokeLinecap="round" />
      )}
      {(style === 'long' || style === 'braids' || style === 'pony') && (
        <path d="M-6 -13 q-3 3 -5 8 M6 -13 q3 3 5 8" stroke={shade(c, -0.28)} strokeOpacity={0.45} strokeWidth={0.7} fill="none" strokeLinecap="round" />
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
    case 'bow': {
      const c = '#ef6f86';
      return (
        <g>
          <path d="M8 -13 C4 -18.4 0.6 -14.4 2.8 -11.2 C4.8 -10 7 -12 8 -13Z M8 -13 C12 -18.4 15.4 -14.4 13.2 -11.2 C11.2 -10 9 -12 8 -13Z" fill={c} {...tol(c)} />
          <circle cx={8} cy={-13} r={1.6} fill={shade(c, -0.12)} {...tol(c)} />
          <path d="M3.6 -14.4 q1.2 -1.4 2.4 -0.8" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.7} fill="none" strokeLinecap="round" />
        </g>
      );
    }
    case 'headphones':
      return (
        <g>
          <Tube d="M-14.6 -1 C-15.8 -21.4 15.8 -21.4 14.6 -1" c="#8eaad0" w={2.2} />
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
            <circle key={a} cx={9.5 + Math.cos((a * Math.PI) / 180) * 2.9} cy={-11 + Math.sin((a * Math.PI) / 180) * 2.9} r={2.3} fill="#fff6e9" {...tol('#f7a7bf', 0.8)} />
          ))}
          <circle cx={9.5} cy={-11} r={1.7} fill="#f2bd4b" {...tol('#f2bd4b')} />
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
      <path d="M-6 3.4 l0.6 -3 M-2 4.4 l0.4 -3 M2 4.4 l-0.4 -3 M6 3.4 l-0.6 -3" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
    </g>
  );
}

/* ── face (head-local) ── */
type EyeKind = 'open' | 'side' | 'down' | 'happy' | 'closed' | 'wink' | 'sleepy';
type MouthKind = 'smile' | 'grin' | 'calm' | 'smirk' | 'joy' | 'wobble' | 'o' | 'chew' | 'flat' | 'proud';
type Brow = 'soft' | 'up' | 'worry' | 'focus';
interface FaceLook {
  eyes: EyeKind;
  mouth: MouthKind;
  brow: Brow;
  blush: number;
}

function faceFor(cfg: AvatarConfig, pose: Pose): FaceLook {
  const f: FaceLook = { eyes: 'open', mouth: 'smile', brow: 'soft', blush: 0.55 };
  const set = (eyes: EyeKind, mouth: MouthKind, brow: Brow = 'soft', blush = 0.55) => Object.assign(f, { eyes, mouth, brow, blush });
  if (pose === 'sleep') set('closed', 'o');
  else if (pose === 'wake') set('closed', 'o', 'up', 0.6);
  else if (pose === 'play') set('happy', 'joy', 'up', 0.8);
  else if (pose === 'build') set('open', 'flat', 'focus');
  else if (pose === 'paint' || pose === 'garden' || pose === 'cook') set('open', 'smile');
  else if (pose === 'cheer') set('happy', 'grin', 'up', 0.75);
  else if (pose === 'happy') set('happy', 'joy', 'up', 0.75);
  else if (pose === 'proud') set('closed', 'proud', 'up', 0.7);
  else if (pose === 'relax') set('sleepy', 'calm', 'soft', 0.6);
  else if (pose === 'eat') set('happy', 'chew', 'soft', 0.7);
  else if (pose === 'read' || pose === 'study' || pose === 'write' || pose === 'type') set('down', 'flat', 'focus');
  else if (pose === 'think') set('side', 'flat');
  else {
    switch (cfg.expression) {
      case 'grin':
        set('open', 'grin', 'up');
        break;
      case 'calm':
        set('closed', 'calm');
        break;
      case 'wink':
        set('wink', 'smirk');
        break;
      case 'joy':
        set('happy', 'joy', 'up', 0.65);
        break;
      case 'shy':
        set('side', 'wobble', 'worry', 0.85);
        break;
    }
  }
  return f;
}

function AvatarFace({ cfg, look, shy }: { cfg: AvatarConfig; look: FaceLook; shy?: boolean }) {
  const { eyes, mouth, brow, blush } = look;
  const ey = eyes === 'down' ? 2.8 : 2.2;
  const eyeLook: EyeLook = cfg.eyes ?? 'lashes';
  const iris = cfg.eyeColor ?? EYE_COLORS[0];
  const open = (x: number, side: number, dx = 0, ry = 2.6) => <GlossEye key={x} x={x} y={ey} dx={dx} ry={ry} look={eyeLook} iris={iris} side={side} />;
  const browC = shade(cfg.hairColor, -0.15);
  const browD = {
    soft: 'M-6.8 -2.4 Q-5 -3.3 -3.2 -2.6 M3.2 -2.6 Q5 -3.3 6.8 -2.4',
    up: 'M-6.8 -3.2 Q-5 -4.4 -3.2 -3.6 M3.2 -3.6 Q5 -4.4 6.8 -3.2',
    worry: 'M-6.8 -2.2 Q-5 -2.6 -3.4 -3.6 M3.4 -3.6 Q5 -2.6 6.8 -2.2',
    focus: 'M-6.8 -2.6 Q-5 -2.8 -3.2 -2.2 M3.2 -2.2 Q5 -2.8 6.8 -2.6',
  }[brow];
  return (
    <g>
      {brow !== 'soft' && <path d={browD} stroke={browC} strokeOpacity={0.75} strokeWidth={0.9} fill="none" strokeLinecap="round" />}
      {eyes === 'open' && (
        <g>
          <g className="pl-blink">{open(-5, -1)}</g>
          <g className="pl-blink">{open(5, 1)}</g>
        </g>
      )}
      {eyes === 'side' && (
        <g>
          <g className="pl-blink">{open(-5, -1, 0.7)}</g>
          <g className="pl-blink">{open(5, 1, 0.7)}</g>
        </g>
      )}
      {eyes === 'down' && (
        <g>
          {open(-5, -1, 0, 2.1)}
          {open(5, 1, 0, 2.1)}
          <path d={`M-7.4 ${ey - 1.2} Q-5 ${ey - 2.7} -2.6 ${ey - 1.2} M2.6 ${ey - 1.2} Q5 ${ey - 2.7} 7.4 ${ey - 1.2}`} stroke={INK} strokeWidth={0.95} fill="none" strokeLinecap="round" />
        </g>
      )}
      {eyes === 'sleepy' && (
        <g>
          {[-5, 5].map((x) => (
            <g key={x}>
              <path d={`M${x - 2.3} ${ey + 0.3} Q${x} ${ey + 1.9} ${x + 2.3} ${ey + 0.3}`} stroke={INK} strokeWidth={1.2} fill="none" strokeLinecap="round" />
              <path d={`M${x - 2.6} ${ey - 0.4} H${x + 2.6}`} stroke={INK} strokeOpacity={0.35} strokeWidth={0.6} strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}
      {eyes === 'happy' && [<ArcEye key="l" x={-5} y={ey} up />, <ArcEye key="r" x={5} y={ey} up />]}
      {eyes === 'closed' && [<ArcEye key="l" x={-5} y={ey} up={false} />, <ArcEye key="r" x={5} y={ey} up={false} />]}
      {eyes === 'wink' && (
        <g>
          <g className="pl-blink">{open(-5, -1)}</g>
          <ArcEye x={5} y={ey} up />
        </g>
      )}
      {/* nose + blush */}
      <ellipse cx={0} cy={4.7} rx={0.8} ry={0.55} fill={shade(cfg.skin, -0.32)} opacity={0.7} />
      <Blush x={-8.3} y={5.7} opacity={Math.min(0.9, blush + 0.2)} />
      <Blush x={8.3} y={5.7} opacity={Math.min(0.9, blush + 0.2)} />
      {shy && <path d="M-9.8 4.6 l-0.8 1.4 M-8.2 4.6 l-0.8 1.4 M8.6 4.6 l-0.8 1.4 M10.2 4.6 l-0.8 1.4" stroke="#e58aab" strokeWidth={0.6} strokeLinecap="round" />}
      {/* mouth */}
      {mouth === 'smile' && <path d="M-2.2 6.7 Q0 8.9 2.2 6.7" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'calm' && <path d="M-1.6 7 Q0 8.3 1.6 7" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'smirk' && <path d="M-2.2 6.9 Q0.4 9 2.6 6.2" stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />}
      {mouth === 'flat' && <path d="M-1.4 7.4 Q0 8 1.4 7.4" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'wobble' && <path d="M-2 7.4 q1 -0.8 2 0 q1 0.8 2 0" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'chew' && <path d="M-2 6.9 q1 1.2 2 0 q1 1.2 2 0" stroke={INK} strokeWidth={1} fill="none" strokeLinecap="round" />}
      {mouth === 'proud' && <path d="M-2.8 6.6 Q0 9.4 2.8 6.6" stroke={INK} strokeWidth={1.2} fill="none" strokeLinecap="round" />}
      {mouth === 'o' && <ellipse cx={0.4} cy={7.6} rx={0.9} ry={1.1} fill={MOUTH} stroke={INK} strokeWidth={0.4} />}
      {(mouth === 'grin' || mouth === 'joy') && (
        <g>
          <path d={mouth === 'grin' ? 'M-3 6.2 H3 Q3 10.2 0 10.2 Q-3 10.2 -3 6.2Z' : 'M-2.3 6.4 H2.3 Q2.3 9.4 0 9.4 Q-2.3 9.4 -2.3 6.4Z'} fill={MOUTH} stroke={INK} strokeWidth={0.55} strokeLinejoin="round" />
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
          <path d="M-14.6 -1.4 C-15.4 -13 -8.4 -19.4 0 -19.4 C8.4 -19.4 15.4 -13 14.6 -1.4 Z" fill={c} {...tol(c)} />
          <path d="M4 -18.6 C10 -16.6 15 -10.6 14.6 -1.4 L8 -1.4 C9 -8 7.6 -14 4 -18.6Z" fill={dk} opacity={0.45} />
          <path d="M-15 -4.6 C-6 -7.6 6 -7.6 15 -4.6 L15 -0.6 C6 -3.6 -6 -3.6 -15 -0.6Z" fill={dk} {...tol(c)} />
          <path d={Array.from({ length: 9 }, (_, i) => `M${-12 + i * 3} ${-5.6 + Math.abs(i - 4) * 0.25} v3`).join(' ')} stroke={shade(c, -0.32)} strokeOpacity={0.4} strokeWidth={0.7} />
          <path d="M-10 -12 Q-6 -16.4 -1 -17" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <circle cx={0} cy={-20.4} r={3.2} fill="#fffaf3" {...tol('#fffaf3')} />
        </g>
      );
    case 'sunhat':
      return (
        <g>
          <ellipse cx={-0.6} cy={-8.4} rx={20.6} ry={4.8} fill={c} {...tol(c)} />
          <path d="M-10.4 -8.6 C-11 -17 -6 -20.6 0 -20.6 C6 -20.6 11 -17 10.4 -8.6 Z" fill={c} {...tol(c)} />
          <path d="M3 -20 C8 -18.6 11 -14 10.4 -8.6 L6 -8.6 C6.6 -13 5.6 -17 3 -20Z" fill={dk} opacity={0.4} />
          <path d="M-10.6 -11 C-4 -12.6 4 -12.6 10.6 -11 L10.5 -8.8 C4 -10.4 -4 -10.4 -10.5 -8.8Z" fill="#f4735d" {...tol('#f4735d')} />
          <Stitch d="M-18 -8.2 Q0 -4.6 18 -8.2" c={c} />
          <circle cx={8.6} cy={-10.4} r={2} fill="#fff6e9" {...tol('#f7a7bf', 0.8)} />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M-2 -5.4 C6 -7.2 16 -6.4 21 -3.4 C17 -1.6 6 -2.2 -2 -2.8Z" fill={dk} {...tol(c)} />
          <path d="M-14 -4 C-14.6 -14.6 -7.6 -18.4 0 -18.4 C7.6 -18.4 14.6 -14.6 14 -4 Z" fill={c} {...tol(c)} />
          <path d="M3 -18 C9 -16.6 14.6 -11.6 14 -4 L9 -4 C9.6 -10 7.6 -15 3 -18Z" fill={dk} opacity={0.45} />
          <Stitch d="M0 -18 V-4.6 M-7 -16.6 Q-9 -10 -8.4 -4.4" c={c} />
          <circle cx={0} cy={-18.4} r={1.4} fill={dk} {...tol(c)} />
        </g>
      );
    case 'beret':
      return (
        <g transform="rotate(-10)">
          <ellipse cx={-1.4} cy={-13.6} rx={14.8} ry={6.2} fill={c} {...tol(c)} />
          <path d="M-14 -12 Q-1 -6.4 13 -12" stroke={dk} strokeWidth={1.2} fill="none" strokeLinecap="round" />
          <path d="M-1 -19.6 q0.6 -2.6 2.2 -2.8" stroke={line(c)} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <path d="M-9 -16.6 Q-5 -18.8 0 -19" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bucket':
      return (
        <g>
          <path d="M-17 -4 Q0 -8 17 -4 L19 0 Q0 -4.6 -19 0Z" fill={dk} {...tol(c)} />
          <path d="M-12 -5 C-12.6 -16 -6.6 -19 0 -19 C6.6 -19 12.6 -16 12 -5 Z" fill={c} {...tol(c)} />
          <path d="M3 -18.6 C8 -17 12.6 -12 12 -5 L7.6 -5 C8 -11 6.4 -15.6 3 -18.6Z" fill={dk} opacity={0.4} />
          <Stitch d="M-11.6 -8.6 C-4 -10 4 -10 11.6 -8.6" c={c} light />
          <Stitch d="M-16 -2.6 Q0 -6.2 16 -2.6" c={c} />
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
      <g fill={lens} fillOpacity={g === 'heart' ? 0.35 : 0.2} stroke={frame} strokeWidth={1} strokeLinejoin="round">
        {eye(-5)}
        {eye(5)}
      </g>
      <path d="M-1.3 1.4 Q0 0.5 1.3 1.4 M-8.7 1.2 L-12.8 0.3 M8.7 1.2 L12.8 0.3" stroke={frame} strokeWidth={1} fill="none" strokeLinecap="round" />
      <path d="M-7 0.4 l1.2 -1.2 M3 0.4 l1.2 -1.2" stroke="#ffffff" strokeWidth={0.8} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

/** Bags. `back` draws the parts behind the body, otherwise the straps & front pieces (torso-local). */
function BagLayer({ bag, c, L, back }: { bag: Bag; c: string; L: number; back?: boolean }) {
  const dk = shade(c, -0.16);
  if (bag === 'backpack') {
    return back ? (
      <g>
        <rect x={-9.6} y={-3.4} width={19.2} height={L} rx={5} fill={dk} {...tol(c)} />
        <rect x={-9.6} y={-3.4} width={19.2} height={5} rx={2.5} fill={c} {...tol(c)} />
        <path d="M-3 -3.6 q3 -3 6 0" stroke={line(c)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      </g>
    ) : (
      <g>
        <Tube d={`M-6.4 0.8 L-6.8 ${L - 2}`} c={dk} w={1.6} />
        <Tube d={`M6.4 0.8 L6.8 ${L - 2}`} c={dk} w={1.6} />
      </g>
    );
  }
  if (back) return null;
  if (bag === 'tote') {
    return (
      <g>
        <path d={`M-6 0.6 L-11.6 ${L - 4.6}`} stroke={dk} strokeWidth={1.4} strokeLinecap="round" />
        <path d={`M-16.4 ${L - 5} H-8.6 L-9.4 ${L + 3.6} H-15.6Z`} fill={c} {...tol(c)} />
        <path d={`M-12.6 ${L - 5} H-8.6 L-9.4 ${L + 3.6} H-12.2Z`} fill={dk} opacity={0.4} />
        <path d={`M-14.6 ${L - 2} q1.6 1.6 3.4 0`} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        <Stitch d={`M-15.6 ${L - 3.8} H-9.2`} c={c} />
      </g>
    );
  }
  if (bag === 'satchel') {
    return (
      <g>
        <path d={`M-7.6 0.8 L9.6 ${L - 3}`} stroke={dk} strokeWidth={1.5} strokeLinecap="round" />
        <rect x={7} y={L - 4.4} width={8.6} height={6.6} rx={2} fill={c} {...tol(c)} />
        <path d={`M7 ${L - 4.4} h8.6 v2.8 q-4.3 2 -8.6 0z`} fill={dk} {...tol(c)} />
        <Stitch d={`M7.8 ${L + 1.2} H14.8`} c={c} />
        <circle cx={11.3} cy={L - 1.4} r={0.8} fill="#f2bd4b" stroke={line('#f2bd4b')} strokeWidth={0.3} />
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
          <ellipse cx={x + 6.4} cy={y - 1.4} rx={5.4} ry={2} fill="#5d6b62" {...tol('#5d6b62')} />
          <ellipse cx={x + 6.4} cy={y - 2} rx={4.6} ry={1.4} fill="#7c8a80" />
          <ellipse cx={x + 6.2} cy={y - 2.4} rx={2.4} ry={1} fill="#fffaf3" />
          <circle cx={x + 6.4} cy={y - 2.5} r={0.8} fill="#ffc23d" />
          <g className="c-steam" stroke="#ffffff" strokeWidth={0.8} fill="none" strokeLinecap="round" opacity={0.9}>
            <path d={`M${x + 5} ${y - 5} q-1 -1.4 0 -2.8`} />
            <path d={`M${x + 8} ${y - 5.4} q-1 -1.4 0 -2.8`} />
          </g>
        </g>
      );
    case 'garden':
      return (
        <g>
          <g transform={`translate(${x + 1} ${y - 2}) rotate(18)`}>
            <path d="M0 -3 H7 V4 Q7 5 6 5 H1 Q0 5 0 4Z" fill="#9ed8f7" {...tol('#9ed8f7')} />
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
          <rect x={x - 1.6} y={y - 8} width={6} height={2.6} rx={0.8} fill="#7c8a80" {...tol('#7c8a80')} />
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
        <path d="M-3.6 -4.6 H3.6 L2.8 0 H-2.8Z" fill="#d98a5f" {...tol('#d98a5f')} />
        <rect x={-4} y={-5.4} width={8} height={1.6} rx={0.6} fill="#e9a173" {...tol('#e9a173')} />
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
        <rect x={-6.4} y={-22} width={12.8} height={11} rx={1} fill="#fffaf3" {...tol('#e9dcc8')} />
        <path d="M-4.6 -14 q3 -4 5 -1 q2 3 4 -1" stroke="#8fd18a" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <circle cx={2.6} cy={-18.6} r={1.6} fill="#ffd86b" />
        <path d="M-6.4 -11 H6.4" stroke="#b98458" strokeWidth={1.4} />
      </g>
    );
  }
  if (pose === 'build') {
    return (
      <g transform="translate(-19 0)">
        <rect x={-6} y={-3} width={12} height={3} rx={0.6} fill="#e0b17a" {...tol('#e0b17a')} />
        <rect x={-5} y={-6} width={10} height={3} rx={0.6} fill="#c9935e" {...tol('#c9935e')} />
      </g>
    );
  }
  return null;
}

function OpenBook({ y, turning }: { y: number; turning?: boolean }) {
  const cover = '#c6b3f2';
  return (
    <g transform={`translate(0 ${y})`}>
      <path d="M0 -3 C-3 -4.6 -6.6 -4.4 -9 -3.4 V4.8 C-6.6 3.8 -3 3.8 0 5.4 C3 3.8 6.6 3.8 9 4.8 V-3.4 C6.6 -4.4 3 -4.6 0 -3Z" fill={cover} {...tol(cover)} />
      <path d="M0 -2.4 C-2.8 -3.8 -5.8 -3.6 -8 -2.8 V4 C-5.8 3.2 -2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#e9dcc8', 0.8)} />
      <path d="M0 -2.4 C2.8 -3.8 5.8 -3.6 8 -2.8 V4 C5.8 3.2 2.8 3.2 0 4.6Z" fill="#fffaf3" {...tol('#e9dcc8', 0.8)} />
      <path d="M-6.6 -1 q2.4 -0.8 5 0 M-6.6 1 q2.4 -0.8 5 0 M1.6 -1 q2.4 -0.8 5 0 M1.6 1 q2.4 -0.8 3.4 -0.2" stroke="#9aa59d" strokeOpacity={0.6} strokeWidth={0.5} fill="none" />
      <path d="M2.4 4.2 v3 l0.8 -0.8 0.8 0.8 v-3.2" fill="#ef6f86" />
      {turning && <path d="M0 -2.4 C2.8 -3.8 5.8 -3.6 8 -2.8 V4 C5.8 3.2 2.8 3.2 0 4.6Z" fill="#fffdf8" {...tol('#e9dcc8', 0.8)} className="c-page" />}
    </g>
  );
}

/** Head (ears, face, hair, glasses, extras, hat) in head-local coordinates. */
function Head({ cfg, pose, sheen, back }: { cfg: AvatarConfig; pose: Pose; sheen: string; back?: boolean }) {
  const skin = cfg.skin;
  const hc = cfg.hairColor;
  const hat = wornHat(cfg);
  const glasses = wornGlasses(cfg);
  const headAcc: Accessory = cfg.accessory === 'glasses' || cfg.accessory === 'beanie' ? 'none' : cfg.accessory;
  const hatC = cfg.hatColor ?? HAT_COLOR[hat];
  if (back) {
    const nape = 'M-13.6 2 C-14.6 -10 -8 -15.4 0 -15.4 C8 -15.4 14.6 -10 13.6 2 C12.6 8.6 7 11.4 0 11.6 C-7 11.4 -12.6 8.6 -13.6 2Z';
    return (
      <g>
        {[-1, 1].map((s) => (
          <circle key={s} cx={s * 12.9} cy={2.4} r={2.7} fill={shade(skin, -0.06)} {...tol(skin)} />
        ))}
        <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill={skin} {...tol(skin)} />
        <HairBack style={cfg.hair} c={hc} />
        <path d={nape} fill={hc} {...tol(hc)} />
        <path d={nape} fill={sheen} pointerEvents="none" />
        <path d="M-8 -9 q8 -5 16 0" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <path d="M-4 -4 q4 3 8 0 M-6 2 q6 4 12 0" stroke={shade(hc, -0.25)} strokeOpacity={0.4} strokeWidth={0.8} fill="none" />
        <HatLayer hat={hat} c={hatC} />
      </g>
    );
  }
  const look = faceFor(cfg, pose);
  // idle poses now and then swap to a happy squint
  const swap = (pose === 'stand' || pose === 'sit' || pose === 'walk') && look.eyes === 'open';
  const shy = cfg.expression === 'shy' && pose !== 'sleep';
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cx={s * 12.9} cy={2.4} r={2.7} fill={s > 0 ? shade(skin, -0.06) : skin} {...tol(skin)} />
          <path d={`M${s * 12.6} 1.4 q${s * 1} 1 0 2.2`} stroke={shade(skin, -0.25)} strokeWidth={0.7} fill="none" strokeLinecap="round" />
        </g>
      ))}
      {/* plush face: shaded rim, lighter felt face nudged up-left, sheen on top */}
      <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill={shade(skin, -0.09)} {...tol(skin)} />
      <ellipse cx={-0.55} cy={-0.6} rx={12.45} ry={11.6} fill={skin} />
      <ellipse cx={0} cy={0} rx={13.1} ry={12.3} fill={sheen} pointerEvents="none" />
      {swap ? (
        <>
          <g className="pl-face-a">
            <AvatarFace cfg={cfg} look={look} shy={shy} />
          </g>
          <g className="pl-face-b">
            <AvatarFace cfg={cfg} look={{ eyes: 'happy', mouth: 'joy', brow: 'up', blush: 0.75 }} shy={shy} />
          </g>
        </>
      ) : (
        <AvatarFace cfg={cfg} look={look} shy={shy} />
      )}
      <HairFront style={cfg.hair} c={hc} />
      <GlassesLayer g={glasses} />
      <HeadAccessory a={headAcc} />
      <HatLayer hat={hat} c={hatC} />
    </g>
  );
}

/* ═════════════════════════ the avatar ═════════════════════════ */

export interface AvatarProps {
  cfg: AvatarConfig;
  pose?: Pose;
  scale?: number;
  /** what an `eat` pose holds */
  snack?: 'cookie' | 'mug';
  /** mirror the figure for walking left/right */
  facing?: 'left' | 'right';
  /** kept for older callers: every avatar is plush now */
  plush?: boolean;
  /** sit down whatever the pose (reading, sipping or stretching in a chair) */
  seated?: boolean;
  /** 'back' draws the figure from behind (sitting at a window counter, walking away) */
  view?: 'front' | 'back';
}

function resolve(cfg: AvatarConfig, sitting: boolean) {
  const oc = cfg.outfitColor;
  const skin = cfg.skin;
  const outfit: Outfit = OUTFITS.includes(cfg.outfit) ? cfg.outfit : 'hoodie';
  // bottoms: dresses & overalls/pyjamas decide for themselves; everything else can pick
  const fixedBottom = outfit === 'dress' || outfit === 'overalls' || outfit === 'pajamas';
  const bottom: Bottom = fixedBottom ? 'auto' : cfg.bottom && cfg.bottom !== 'auto' ? cfg.bottom : 'pants';
  const bottomC = cfg.bottomColor || PANTS[outfit] || '#8098c0';
  const legC = outfit === 'dress' ? skin : outfit === 'pajamas' ? oc : outfit === 'overalls' ? PANTS.overalls : bottom === 'pants' ? bottomC : skin;
  const shoeStyle: ShoeStyle = cfg.shoes && cfg.shoes !== 'auto' ? cfg.shoes : SHOE_FOR[outfit];
  const shoeC = cfg.shoeColor || SHOES[outfit];
  const bag: Bag = cfg.bag ?? 'none';
  const bagC = cfg.bagColor || '#f4735d';
  const L = sitting ? BODY.sit.L : BODY.stand.L;
  return { oc, skin, outfit, bottom, bottomC, legC, shoeStyle, shoeC, bag, bagC, L };
}

/**
 * Plush proportions (feet at y=0). The head is drawn 1.2× its head-local size,
 * so it is about 60% of the figure, like the companions. Seated figures keep
 * their lap at y ≈ −9.6 and their typing hands at y ≈ −10.8, the heights every
 * chair and desk in the scenes is built for.
 */
const HEAD_K = 1.2;
const BODY = {
  stand: { hy: -35.3, sy: -24, L: 16.5 },
  sit: { hy: -32.8, sy: -21.5, L: 12.5 },
};
/** Torso group: slightly wider than drawn, for a rounder plush belly. */
const torsoT = (sy: number) => `translate(0 ${sy}) scale(1.08 1)`;

export function Avatar(props: AvatarProps) {
  const sheen = useSheen();
  return (
    <g className={NOINK}>
      {sheen.defs}
      {props.view === 'back' ? <AvatarBack {...props} sheen={sheen} /> : <AvatarFront {...props} sheen={sheen} />}
    </g>
  );
}

type Sheen = ReturnType<typeof useSheen>;

function AvatarFront({ cfg, pose = 'stand', scale = 1, snack = 'cookie', facing, seated, sheen }: AvatarProps & { sheen: Sheen }) {
  const P = POSE_INFO[pose] ?? POSE_INFO.stand;
  const sitting = P.sitting || !!seated;
  const { hy, sy } = sitting ? BODY.sit : BODY.stand; // head centre, shoulders
  const { oc, skin, outfit, bottom, bottomC, legC, shoeStyle, shoeC, bag, bagC, L } = resolve(cfg, sitting);
  const sleeve = outfit === 'dress' ? skin : oc;
  const shortSleeve = outfit === 'tee';
  const headT = `translate(0 ${hy}) rotate(${P.tilt}) scale(${HEAD_K})`;
  const shape = outfitShape(outfit, L);
  const walking = pose === 'walk';
  const calm = pose === 'stand' || pose === 'sit' || pose === 'happy' || pose === 'proud' || pose === 'relax';

  const L_ARM = armPath(P.l, -1, sitting);
  const R_ARM = armPath(P.r, 1, sitting);
  const hand = (at: [number, number]) => <Hand at={at} skin={skin} />;
  const armNode = (a: { d: string }, s: number) => (
    <g>
      <Tube d={a.d} c={shortSleeve ? skin : sleeve} w={5.2} />
      {shortSleeve && <circle cx={s * 8.6} cy={3.2} r={3.3} fill={oc} {...tol(oc)} />}
      {outfit === 'dress' && <circle cx={s * 8.4} cy={2.8} r={3.3} fill={oc} {...tol(oc)} />}
    </g>
  );

  // stubby plush legs that disappear under the hem
  const leg = (x: number, cls?: string) => (
    <g className={cls}>
      <Tube d={`M${x} -9.6 L${x * 1.02} -2.8`} c={legC} w={5.6} />
      {bottom === 'shorts' && <Tube d={`M${x} -9.6 L${x * 1.01} -5.6`} c={bottomC} w={6.4} />}
      {outfit === 'dress' && <Tube d={`M${x * 1.01} -5 L${x * 1.02} -2.8`} c="#fffaf3" w={5.2} />}
      {outfit === 'overalls' && <Tube d={`M${x * 1.01} -4.8 L${x * 1.02} -4`} c={shade(legC, 0.25)} w={6.2} />}
      <Bootie x={x * 1.16} style={shoeStyle} c={shoeC} accent={oc} />
    </g>
  );

  const mover = pose === 'cheer' || pose === 'play' ? 'anim-hop' : pose === 'wake' ? 'c-stretch' : pose === 'happy' ? 'pl-bounce' : calm ? 'pl-idle' : undefined;
  const body = (
    <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
      <ellipse cx={0} cy={0.2} rx={12} ry={3.6} fill="#2f4a3a" opacity={0.14} />
      <GroundProp pose={pose} />
      <g className={mover}>
        {/* back layer: hair behind head, hood, backpack */}
        <g transform={headT}>
          <HairBack style={cfg.hair} c={shade(cfg.hairColor, -0.1)} />
        </g>
        {bag === 'backpack' && (
          <g transform={torsoT(sy)}>
            <BagLayer bag={bag} c={bagC} L={L} back />
          </g>
        )}
        {outfit === 'hoodie' && <path d={`M-10.2 ${sy + 2} C-13.4 ${sy - 6.4} 13.4 ${sy - 6.4} 10.2 ${sy + 2}Z`} fill={shade(oc, -0.12)} {...tol(oc)} />}

        {/* legs */}
        {sitting ? (
          <g>
            {[-1, 1].map((s) => (
              <g key={s}>
                <Tube d={`M${s * 4.3} -8 L${s * 4.2} -2.8`} c={outfit === 'pajamas' ? oc : legC} w={5.4} />
                {outfit === 'dress' && <Tube d={`M${s * 4.2} -5 L${s * 4.2} -2.8`} c="#fffaf3" w={5} />}
                <Bootie x={s * 4.9} style={shoeStyle} c={shoeC} accent={oc} />
              </g>
            ))}
          </g>
        ) : (
          <g>
            {leg(-4.1, walking ? 'anim-step' : undefined)}
            {leg(4.1, walking ? 'anim-step anim-step-b' : undefined)}
          </g>
        )}

        {/* torso, arms, props */}
        <g transform={torsoT(sy)}>
          <g className="anim-breathe" style={pose === 'sleep' || pose === 'relax' ? { animationDuration: '5s' } : undefined}>
            {bottom === 'skirt' && !sitting && (
              <g>
                <path d={`M-10.6 ${L - 2} H10.6 L13 ${L + 3.2} Q13.2 ${L + 4.4} 11.8 ${L + 4.4} H-11.8 Q-13.2 ${L + 4.4} -13 ${L + 3.2}Z`} fill={bottomC} {...tol(bottomC)} />
                <path d={`M4 ${L - 2} H10.6 L13 ${L + 3.2} Q13.2 ${L + 4.4} 11.8 ${L + 4.4} H7Z`} fill={shade(bottomC, -0.14)} opacity={0.55} />
                <Stitch d={`M-12 ${L + 3.3} H12`} c={bottomC} />
              </g>
            )}
            <OutfitBody outfit={outfit} c={oc} L={L} />
            {outfit !== 'dress' && <PlushSeams c={oc} L={L} tag={!sitting} />}
            <Shade d={shape} dx={1.6} dy={1.2} />
            <path d={shape} fill={sheen.body} pointerEvents="none" />
            <ellipse cx={0} cy={1.4} rx={4.8} ry={1.5} fill={shade(outfit === 'dress' ? skin : oc, -0.4)} opacity={0.2} />
            {sitting && (
              <g>
                {[-1, 1].map((s) => {
                  const lap = outfit === 'dress' ? oc : bottom === 'skirt' ? bottomC : legC;
                  return <ellipse key={s} cx={s * 4.4} cy={L - 0.6} rx={4.6} ry={3.4} fill={lap} {...tol(lap)} />;
                })}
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
                {pose === 'wake' || pose === 'play' ? <g className="c-arm-l">{armNode(L_ARM, -1)}</g> : armNode(L_ARM, -1)}
                {P.r === 'up' && pose === 'wave' ? (
                  <g className="anim-wave">
                    {armNode(R_ARM, 1)}
                    {hand(R_ARM.hand)}
                  </g>
                ) : pose === 'wake' || pose === 'play' ? (
                  <g className="c-arm-r">{armNode(R_ARM, 1)}</g>
                ) : P.r !== 'eat' && calm && P.r === 'down' ? (
                  <g className="pl-fidget">{armNode(R_ARM, 1)}{hand(R_ARM.hand)}</g>
                ) : P.r !== 'eat' ? (
                  armNode(R_ARM, 1)
                ) : null}
                {/* props held in front of the body */}
                {(pose === 'read' || pose === 'study' || pose === 'write') && <OpenBook y={pose === 'study' || pose === 'write' ? 8.8 : 6.6} turning={pose === 'read'} />}
                {pose === 'paint' && (
                  <g transform={`translate(${L_ARM.hand[0] - 1} ${L_ARM.hand[1] + 0.6})`}>
                    <ellipse rx={5.6} ry={3.6} fill="#f3d6a6" {...tol('#f3d6a6')} />
                    {[['#f78fa7', -2.6, -1], ['#9ed8f7', 0, -1.8], ['#ffd86b', 2.6, -0.8], ['#8fd18a', 1, 1.4]].map(([c, cx, cy]) => (
                      <circle key={c as string} cx={cx as number} cy={cy as number} r={1} fill={c as string} />
                    ))}
                  </g>
                )}
                {pose === 'build' && <rect x={L_ARM.hand[0] - 7} y={L_ARM.hand[1] - 1.6} width={11} height={3.2} rx={0.8} fill="#e0b17a" {...tol('#e0b17a')} />}
                {pose === 'cook' && <ellipse cx={L_ARM.hand[0] + 1} cy={L_ARM.hand[1] + 1} rx={3.6} ry={2} fill="#fffaf3" {...tol('#e9dcc8')} />}
                {(pose === 'sleep' || pose === 'relax') && (
                  <g>
                    <rect x={-8.6} y={2.8} width={17.2} height={10} rx={4.4} fill={pose === 'relax' ? '#ffe5a3' : '#dcd1f6'} {...tol(pose === 'relax' ? '#ffe5a3' : '#dcd1f6')} />
                    {pose === 'sleep' ? (
                      <path d="M1.6 5.6 a2.6 2.6 0 1 0 2.2 4 a2 2 0 1 1 -2.2 -4z" fill="#ffe08a" stroke={line('#ffe08a')} strokeWidth={0.3} />
                    ) : (
                      <path d="M0 9.6 c-1.2 -1.6 -3 -0.4 -1.6 1 l1.6 1.4 1.6 -1.4 c1.4 -1.4 -0.4 -2.6 -1.6 -1z" transform="translate(0 -3)" fill="#f78fa7" stroke={line('#f78fa7')} strokeWidth={0.3} />
                    )}
                    <Stitch d="M-7.2 4.4 H7.2 M-7.2 11.2 H7.2" c={pose === 'relax' ? '#ffe5a3' : '#dcd1f6'} />
                  </g>
                )}
                {pose === 'wake' || pose === 'play' ? <g className="c-arm-l">{hand(L_ARM.hand)}</g> : hand(L_ARM.hand)}
                {(pose === 'wake' || pose === 'play') && <g className="c-arm-r">{hand(R_ARM.hand)}</g>}
                {P.r !== 'eat' && pose !== 'type' && pose !== 'write' && !(calm && P.r === 'down') && !(P.r === 'up' && (pose === 'wave' || pose === 'wake' || pose === 'play')) && (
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
          <g className={calm ? 'pl-tilt' : undefined}>
            <Head cfg={cfg} pose={pose} sheen={sheen.head} />
          </g>
        </g>

        {/* snack arm goes over the chin */}
        {P.r === 'eat' && (
          <g transform={torsoT(sy)}>
            {armNode(R_ARM, 1)}
            <g transform="translate(0 3.4)">
            {snack === 'mug' ? (
              <g>
                <path d="M8.4 -6.4 a2.2 2.2 0 1 1 0 3.6" stroke="#f7a7bf" strokeWidth={1.1} fill="none" />
                <path d="M2.8 -8.6 h5.8 v5.2 q0 1.8 -1.8 1.8 h-2.2 q-1.8 0 -1.8 -1.8z" fill="#f7a7bf" {...tol('#f7a7bf')} />
                <ellipse cx={5.7} cy={-8.6} rx={2.9} ry={0.9} fill="#b98458" />
                <path d="M4.6 -10.4 q-1 -1.4 0 -2.8 M6.8 -10.6 q-1 -1.4 0 -2.8" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={0.8} fill="none" strokeLinecap="round" className="anim-steam" />
              </g>
            ) : (
              <g>
                <circle cx={5.6} cy={-5.4} r={3.3} fill="#e0ad7c" {...tol('#e0ad7c')} />
                <circle cx={4.6} cy={-6.2} r={0.6} fill="#7a5a4f" />
                <circle cx={6.6} cy={-4.6} r={0.6} fill="#7a5a4f" />
                <circle cx={5.4} cy={-3.8} r={0.5} fill="#7a5a4f" />
              </g>
            )}
            </g>
            {hand(R_ARM.hand)}
          </g>
        )}

        {/* effects */}
        {pose === 'play' && (
          <g className="c-toss">
            <circle cx={0} cy={hy - 26} r={4.4} fill="#9ed8f7" {...tol('#9ed8f7')} />
            <path d={`M-4.4 ${hy - 26} a4.4 4.4 0 0 0 8.8 0Z`} fill="#f7a7bf" />
            <circle cx={-1.4} cy={hy - 27.6} r={1} fill="#ffffff" opacity={0.7} />
          </g>
        )}
        {pose === 'sleep' && <Zzz x={15} y={hy - 15} size={8} />}
        {(pose === 'cheer' || pose === 'play' || pose === 'proud') && (
          <g>
            <Sparkle x={-21} y={hy - 9} s={2.6} className="anim-twinkle" />
            <Sparkle x={21.5} y={hy - 14} s={2.2} c="#f7a7bf" className="anim-twinkle" style={{ animationDelay: '-1.2s' }} />
            <Sparkle x={-15} y={hy - 22} s={1.6} c="#9fd3f0" className="anim-twinkle" style={{ animationDelay: '-0.6s' }} />
          </g>
        )}
        {pose === 'build' && <Sparkle x={21} y={sy - 10} s={1.8} className="anim-twinkle" />}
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
function AvatarBack({ cfg, pose = 'stand', scale = 1, facing, seated, sheen }: AvatarProps & { sheen: Sheen }) {
  const P = POSE_INFO[pose] ?? POSE_INFO.stand;
  const sitting = P.sitting || !!seated;
  const { hy, sy } = sitting ? BODY.sit : BODY.stand;
  const { oc, skin, outfit, bottom, bottomC, legC, shoeStyle, shoeC, bag, bagC, L } = resolve(cfg, sitting);
  const sleeve = outfit === 'dress' || outfit === 'tee' ? skin : oc;
  const walking = pose === 'walk';
  // arms angle forward (towards the table) unless relaxing or stretching
  const reach = pose !== 'sit' && pose !== 'stand' && pose !== 'walk' && pose !== 'wake' && pose !== 'relax';
  const stretch = pose === 'wake' || pose === 'cheer';
  const arm = (s: number) =>
    stretch ? `M${s * 8} 2.2 Q${s * 12.6} -1 ${s * 13.4} -6.6` : reach ? `M${s * 8} 2.2 Q${s * 10.4} 5.6 ${s * 6.6} 7.8` : `M${s * 8} 2.2 Q${s * 11} 6.4 ${s * 10.2} 10.4`;
  const lap = outfit === 'dress' ? oc : bottom === 'skirt' ? bottomC : legC;
  const body = (
    <g transform={scale !== 1 ? `scale(${scale})` : undefined}>
      <ellipse cx={0} cy={0.2} rx={12} ry={3.6} fill="#2f4a3a" opacity={0.14} />
      <g className={stretch ? 'c-stretch' : 'pl-idle'}>
        {sitting ? (
          // from behind only the heels peek out under the seat
          <g>
            {[-1, 1].map((s) => (
              <g key={s} transform="translate(0 -1.2)">
                <Bootie x={s * 4.9} style={shoeStyle} c={shade(shoeC, -0.1)} accent={oc} />
              </g>
            ))}
          </g>
        ) : (
          <g>
            {[-4.1, 4.1].map((x, i) => (
              <g key={x} className={walking ? `anim-step${i ? ' anim-step-b' : ''}` : undefined}>
                <Tube d={`M${x} -9.6 L${x * 1.02} -2.8`} c={shade(legC, -0.06)} w={5.6} />
                <Bootie x={x * 1.16} style={shoeStyle} c={shoeC} accent={oc} />
              </g>
            ))}
          </g>
        )}
        <g transform={torsoT(sy)}>
          <g className="anim-breathe">
            {/* arms first: they sit behind the back */}
            {[-1, 1].map((s) => (
              <g key={s} className={walking ? `anim-swing${s > 0 ? ' anim-swing-b' : ''}` : stretch ? (s < 0 ? 'c-arm-l' : 'c-arm-r') : undefined}>
                <Tube d={arm(s)} c={shade(sleeve, -0.08)} w={5.2} />
                {(stretch || !reach) && <Hand at={[stretch ? s * 13.6 : s * 10.2, stretch ? -7.2 : 10.6]} skin={skin} />}
              </g>
            ))}
            {bottom === 'skirt' && !sitting && <path d={`M-10.6 ${L - 2} H10.6 L13 ${L + 3.2} Q13.2 ${L + 4.4} 11.8 ${L + 4.4} H-11.8 Q-13.2 ${L + 4.4} -13 ${L + 3.2}Z`} fill={bottomC} {...tol(bottomC)} />}
            <path d={torsoPath(L)} fill={shade(oc, -0.06)} {...tol(oc)} />
            <Shade d={torsoPath(L)} dx={1.6} dy={1.2} />
            <path d={torsoPath(L)} fill={sheen.body} pointerEvents="none" />
            <Stitch d={`M0 1.6 Q0.6 ${L * 0.55} 0 ${L - 0.4}`} c={oc} />
            {outfit === 'hoodie' && <path d="M-7 0.6 C-7.6 6.4 7.6 6.4 7 0.6 Z" fill={shade(oc, -0.14)} {...tol(oc)} />}
            {outfit === 'overalls' && <path d={`M-7 ${L * 0.45} H7 V${L} H-7Z`} fill={PANTS.overalls} {...tol(PANTS.overalls)} />}
            {sitting && <path d={`M-9.6 ${L - 1.2} H9.6 Q9.8 ${L + 1.6} 8 ${L + 1.6} H-8 Q-9.8 ${L + 1.6} -9.6 ${L - 1.2}Z`} fill={lap} {...tol(lap)} />}
            {bag === 'backpack' && <BagLayer bag={bag} c={bagC} L={L} />}
            {bag === 'backpack' && (
              <g>
                <rect x={-6.4} y={2.2} width={12.8} height={L - 3} rx={4} fill={bagC} {...tol(bagC)} />
                <Stitch d={`M-4.6 ${L * 0.55} H4.6`} c={bagC} />
              </g>
            )}
          </g>
        </g>
        <g transform={`translate(0 ${hy}) rotate(${-P.tilt * 0.6}) scale(${HEAD_K})`}>
          <Head cfg={cfg} pose={pose} sheen={sheen.head} back />
        </g>
      </g>
    </g>
  );
  return facing === 'left' ? <g transform="scale(-1 1)">{body}</g> : body;
}

/**
 * Framed portrait of the avatar in its own <svg> (studio thumbnails,
 * profile chips). `frame` picks the crop.
 */
export type AvatarFrame = 'full' | 'head' | 'face' | 'body' | 'feet';
const FRAMES: Record<AvatarFrame, string> = {
  full: '-26 -62 52 66',
  head: '-23 -58 46 46',
  face: '-18 -47 36 36',
  body: '-20 -38 40 40',
  feet: '-15 -14 30 17',
};
export function AvatarPortrait({ cfg, pose = 'stand', frame = 'full', className, title }: { cfg: AvatarConfig; pose?: Pose; frame?: AvatarFrame; className?: string; title?: string }) {
  return (
    <svg viewBox={FRAMES[frame]} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <Avatar cfg={cfg} pose={pose} />
    </svg>
  );
}
