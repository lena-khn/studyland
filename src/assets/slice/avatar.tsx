/**
 * StudyLand avatars, "slice of life" line.
 *
 * Miniature university students: about 3.8 heads tall, warm dark-brown line,
 * flat muted colour with one crisp cel shadow, small eyes with brows. The rig
 * is layered (back hair → bag → legs → shoes → top → arms → neck/head → face →
 * front hair → hat/glasses/headphones) and skeletal: every arm is an upper arm
 * and a forearm jointed at the shoulder and elbow, every leg a thigh and shin
 * jointed at the hip and knee. Poses are joint angles; animations rotate the
 * joints in local space (SMIL), so clothes move with the limbs instead of
 * whole images bouncing.
 *
 * Frame: the figure is drawn 100 units tall in rig space and scaled by K so
 * it keeps the old avatar's frame — feet on y = 0, ~58 units tall, seated lap
 * at y ≈ −9.6 and typing hands at y ≈ −10.8 (what every chair and desk in the
 * scenes is built for).
 */
import type { ReactNode } from 'react';
import { BAGS, GLASSES, HATS, type AvatarConfig, type Bag, type Bottom, type Expression, type Glasses, type HairStyle, type Hat, type Outfit, type Pose, type ShoeStyle, wornGlasses, wornHat } from '../plush/config';
import { LofiAvatar } from '../lofi/avatar';
import { bumpy, calm, calmHair, dark, desat, lum, mix, sm, sym, type P } from './geom';

/* ═════════════════════════ constants ═════════════════════════ */

const K = 0.58;
/** Dusk Lofi: no black line — every shape is edged in a deeper tint of itself. */
const INK_TINT = '#2a2140';
const LINE = '#3f3548';
const LW = 1.1;
const SHADE = 0.2;
const SHADE_C = '#3c2f5c';
const ink = (c: string) => (c.startsWith('#') ? mix(c, INK_TINT, 0.55) : LINE);

const H = 100 / 3.8; // head height
const Y0 = -100;
const CHIN = Y0 + H;
const W = (0.84 * H) / 2; // half head width
const SHY = -69.5; // top of the shoulders, at the base of the neck
const HIPY = -43; // waistband
const SW = 11.2; // half shoulder width (outer deltoid)
/** shoulder joint (right side; the left arm is the mirror image) */
const SJ: [number, number] = [8.4, SHY + 4.4];
const UPPER = 13.4;
const FORE = 12.4;
/** seated: lap at −9.6 in frame units; the waist settles just above it */
const LAP = -9.6 / K;
const SIT_DY = LAP - 3.4 - HIPY;

/* ═════════════════════════ drawing primitives ═════════════════════════ */

const F = (d: string, fill: string, o?: { sw?: number; k?: string | number; op?: number; line?: string }) => (
  <path key={o?.k} d={d} fill={fill} stroke={o?.line ?? ink(fill)} strokeWidth={o?.sw ?? LW} strokeLinejoin="round" strokeLinecap="round" opacity={o?.op} />
);
const Sh = (d: string, s = 1, k?: string | number) => <path key={k} d={d} fill={SHADE_C} opacity={SHADE * s} pointerEvents="none" />;
const Ln = (d: string, o = 0.55, k?: string | number, sw = 0.95) => <path key={k} d={d} fill="none" stroke={LINE} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" opacity={o} />;

function reducedMotion() {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const SPL = '.45 0 .55 1';
/** A looping joint rotation (degrees, local space). */
function Rot({ v, dur, begin = 0, kt }: { v: number[]; dur: number; begin?: number; kt?: number[] }) {
  const keyTimes = kt ?? v.map((_, i) => i / (v.length - 1));
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      additive="sum"
      values={v.join(';')}
      keyTimes={keyTimes.join(';')}
      calcMode="spline"
      keySplines={Array(v.length - 1).fill(SPL).join(';')}
      dur={`${dur}s`}
      begin={`${begin}s`}
      repeatCount="indefinite"
    />
  );
}
function Move({ v, dur, begin = 0, kt }: { v: string[]; dur: number; begin?: number; kt?: number[] }) {
  const keyTimes = kt ?? v.map((_, i) => i / (v.length - 1));
  return (
    <animateTransform
      attributeName="transform"
      type="translate"
      additive="sum"
      values={v.join(';')}
      keyTimes={keyTimes.join(';')}
      calcMode="spline"
      keySplines={Array(v.length - 1).fill(SPL).join(';')}
      dur={`${dur}s`}
      begin={`${begin}s`}
      repeatCount="indefinite"
    />
  );
}

/** Stable small number from the look, so a crowd doesn't blink in unison. */
function seedOf(cfg: AvatarConfig) {
  const s = `${cfg.skin}${cfg.hair}${cfg.hairColor}${cfg.outfit}${cfg.outfitColor}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ═════════════════════════ the look ═════════════════════════ */

type TopKind = Outfit;
type BottomKind = 'straight' | 'wide' | 'cargo' | 'shorts' | 'skirt' | 'dress' | 'overalls' | 'pajamas';
type ShoeKind = 'sneakers' | 'loafers' | 'boots' | 'maryjanes' | 'slippers';

const OUTFITS_OK: Outfit[] = ['hoodie', 'tee', 'dress', 'overalls', 'sweater', 'cardigan', 'pajamas', 'denim', 'varsity'];
const HAIR_OK: HairStyle[] = ['bob', 'long', 'buns', 'short', 'curly', 'pony', 'braids', 'puffs', 'messy', 'curtain', 'wavy', 'hijab'];
const DEFAULT_BOTTOM_C: Record<Outfit, string> = {
  hoodie: '#6e6a5a',
  tee: '#5d6b78',
  sweater: '#4b504c',
  cardigan: '#4b504c',
  denim: '#d8cab0',
  varsity: '#3f4744',
  dress: '#ebe3d3',
  overalls: '#6d84a0',
  pajamas: '',
};
const DEFAULT_SHOE: Record<Outfit, ShoeKind> = { hoodie: 'sneakers', tee: 'sneakers', varsity: 'sneakers', denim: 'sneakers', sweater: 'loafers', cardigan: 'loafers', dress: 'maryjanes', overalls: 'boots', pajamas: 'slippers' };
const SHOE_C: Record<ShoeKind, string> = { sneakers: '#f3efe7', loafers: '#5a3d2e', boots: '#7a5a42', maryjanes: '#4a3328', slippers: '#e9dfd0' };

export function look(cfg: AvatarConfig) {
  const outfit: TopKind = OUTFITS_OK.includes(cfg.outfit) ? cfg.outfit : 'hoodie';
  const hair: HairStyle = HAIR_OK.includes(cfg.hair) ? cfg.hair : 'short';
  const top = calm(cfg.outfitColor || '#9fb39a');
  const fixed: BottomKind | null = outfit === 'dress' ? 'dress' : outfit === 'overalls' ? 'overalls' : outfit === 'pajamas' ? 'pajamas' : null;
  const b: Bottom = cfg.bottom ?? 'auto';
  const bottom: BottomKind = fixed ?? (b === 'shorts' ? 'shorts' : b === 'skirt' ? 'skirt' : b === 'wide' ? 'wide' : b === 'cargo' ? 'cargo' : 'straight');
  const bottomC = outfit === 'pajamas' ? top : outfit === 'dress' ? top : calm(cfg.bottomColor || DEFAULT_BOTTOM_C[outfit] || '#4b504c');
  const s: ShoeStyle = cfg.shoes ?? 'auto';
  const shoe: ShoeKind = s === 'auto' ? DEFAULT_SHOE[outfit] : s;
  const shoeC = cfg.shoeColor ? calm(cfg.shoeColor) : SHOE_C[shoe];
  const hat: Hat = HATS.includes(wornHat(cfg)) ? wornHat(cfg) : 'none';
  const glasses: Glasses = GLASSES.includes(wornGlasses(cfg)) ? wornGlasses(cfg) : 'none';
  const bag: Bag = BAGS.includes(cfg.bag ?? 'none') ? (cfg.bag ?? 'none') : 'none';
  return {
    outfit,
    hair,
    skin: desat(cfg.skin || '#e4b08a', 0.08),
    hairC: calmHair(cfg.hairColor || '#4a3329'),
    top,
    inner: '#f2ede4',
    bottom,
    bottomC,
    shoe,
    shoeC,
    hat,
    hatC: calm(cfg.hatColor || '#3a3f3c'),
    glasses,
    bag,
    bagC: calm(cfg.bagColor || '#a87b57'),
    acc: cfg.accessory ?? 'none',
    expr: (cfg.expression ?? 'smile') as Expression,
    eyes: cfg.eyes ?? 'round',
    eyeC: cfg.eyeColor ? mix(cfg.eyeColor, '#231c22', 0.35) : '#2b211d',
  };
}
export type Look = ReturnType<typeof look>;

/* ═════════════════════════ poses ═════════════════════════ */

/** One arm, in the right arm's space: angles in degrees from straight down, positive = away from the body. */
interface ArmPose {
  a1: number;
  a2: number;
  /** foreshortening when the limb points at the viewer */
  u?: number;
  f?: number;
  /** hand twist */
  hr?: number;
  hide?: boolean;
  anim?: { up?: number[]; fore?: number[]; dur: number; begin?: number; kt?: number[] };
}
interface PoseDef {
  sit: boolean;
  tilt: number;
  l: ArmPose;
  r: ArmPose;
  face?: 'down' | 'joy' | 'closed' | 'up';
  body?: 'hop' | 'bounce' | 'sway' | 'slow';
}
const DOWN: ArmPose = { a1: 9, a2: 3 };
const LAPA: ArmPose = { a1: 12, a2: -26 };
const POSES: Record<Pose, PoseDef> = {
  stand: { sit: false, tilt: 0, l: DOWN, r: { ...DOWN, anim: { fore: [0, -3, 0], dur: 6.5 } } },
  walk: { sit: false, tilt: 0, l: { a1: 6, a2: 2, anim: { up: [12, -12, 12], fore: [6, -2, 6], dur: 1.1 } }, r: { a1: 6, a2: 2, anim: { up: [-12, 12, -12], fore: [-2, 6, -2], dur: 1.1 } } },
  wave: { sit: false, tilt: -5, l: DOWN, r: { a1: 140, a2: 172, anim: { fore: [0, 16, 0, 16, 0], dur: 1.6 } } },
  cheer: { sit: false, tilt: 0, l: { a1: 150, a2: 168, anim: { up: [0, 8, 0], dur: 0.8 } }, r: { a1: 150, a2: 168, anim: { up: [0, 8, 0], dur: 0.8, begin: 0.1 } }, face: 'joy', body: 'hop' },
  read: { sit: false, tilt: 4, l: { a1: 12, a2: -72 }, r: { a1: 12, a2: -72 }, face: 'down' },
  eat: { sit: false, tilt: -3, l: DOWN, r: { a1: 16, a2: -138, u: 0.8, f: 0.85, anim: { up: [0, 0, -8, -8, 0], fore: [0, 0, -22, -22, 0], dur: 6, kt: [0, 0.55, 0.65, 0.85, 1] } } },
  sleep: { sit: false, tilt: 9, l: { a1: 16, a2: -96 }, r: { a1: 16, a2: -96 }, face: 'closed', body: 'slow' },
  sit: { sit: true, tilt: 0, l: LAPA, r: LAPA },
  study: { sit: true, tilt: 5, l: { a1: 12, a2: -56 }, r: { a1: 12, a2: -50, anim: { fore: [0, 4, -2, 0], dur: 1.4 } }, face: 'down' },
  wake: { sit: false, tilt: -4, l: { a1: 160, a2: 176, anim: { up: [0, 10, 0], dur: 3.2 } }, r: { a1: 160, a2: 176, anim: { up: [0, 10, 0], dur: 3.2 } }, face: 'closed', body: 'sway' },
  cook: { sit: false, tilt: 4, l: { a1: 14, a2: -70, anim: { fore: [0, 10, 0], dur: 1.2 } }, r: { a1: 24, a2: -58, u: 0.85 }, face: 'down' },
  garden: { sit: false, tilt: 5, l: DOWN, r: { a1: 26, a2: 42, anim: { up: [0, -6, 0], dur: 2.4 } }, face: 'down' },
  build: { sit: false, tilt: 3, l: { a1: 14, a2: -62 }, r: { a1: 62, a2: 140, anim: { fore: [0, -48, 0], dur: 0.9, kt: [0, 0.7, 1] } } },
  paint: { sit: false, tilt: -3, l: { a1: 18, a2: -48 }, r: { a1: 44, a2: 84, anim: { fore: [0, -14, 6, 0], dur: 2.2 } } },
  play: { sit: false, tilt: -3, l: DOWN, r: { a1: 30, a2: 52, anim: { fore: [0, 14, 0], dur: 1.1 } }, face: 'joy' },
  type: { sit: true, tilt: 3, l: { a1: 10, a2: -42, anim: { fore: [0, 3, 0], dur: 0.36 } }, r: { a1: 10, a2: -42, anim: { fore: [0, 3, 0], dur: 0.36, begin: 0.18 } }, face: 'down' },
  write: { sit: true, tilt: 7, l: { a1: 12, a2: -58 }, r: { a1: 12, a2: -46, anim: { fore: [0, 3, -2, 0], dur: 0.9 } }, face: 'down' },
  think: { sit: true, tilt: -7, l: { a1: 12, a2: -58 }, r: { a1: 10, a2: -156, u: 0.72, f: 0.92 }, face: 'up' },
  happy: { sit: false, tilt: -4, l: DOWN, r: DOWN, face: 'joy', body: 'bounce' },
  proud: { sit: false, tilt: -5, l: { a1: 36, a2: -46 }, r: { a1: 36, a2: -46 } },
  relax: { sit: true, tilt: -8, l: { a1: 16, a2: -92 }, r: { a1: 16, a2: -92 }, face: 'closed', body: 'slow' },
};

/* ═════════════════════════ public API ═════════════════════════ */

export interface AvatarProps {
  cfg: AvatarConfig;
  pose?: Pose;
  scale?: number;
  /** what an `eat` pose holds */
  snack?: 'cookie' | 'mug';
  /** walking left/right draws the figure in profile; standing figures are mirrored */
  facing?: 'left' | 'right';
  /** kept for older callers */
  plush?: boolean;
  /** sit down whatever the pose */
  seated?: boolean;
  /** 'back' draws the figure from behind */
  view?: 'front' | 'back';
}

/** the pre-lofi front rig, kept for comparison in /dev/avatars */
const LEGACY_FRONT = false;

export function Avatar({ cfg, pose = 'stand', scale = 1, snack = 'cookie', facing, seated, view = 'front' }: AvatarProps) {
  const L = look(cfg);
  const P = POSES[pose] ?? POSES.stand;
  const motion = !reducedMotion();
  const seed = seedOf(cfg);
  const sitting = P.sit || !!seated;
  let body: ReactNode;
  if (view === 'back') body = <Back L={L} P={P} pose={pose} sitting={sitting} motion={motion} />;
  else if (pose === 'walk' && facing) body = <Side L={L} motion={motion} seed={seed} />;
  else if (!LEGACY_FRONT)
    return (
      <g data-avatar="slice">
        <g transform={`scale(${(K * scale).toFixed(4)})`}>
          <GroundProp pose={pose} />
        </g>
        <LofiAvatar cfg={cfg} pose={pose} scale={scale} facing={facing} seated={seated} snack={snack} />
      </g>
    );
  else body = <Front L={L} P={P} pose={pose} sitting={sitting} motion={motion} seed={seed} snack={snack} />;
  const flip = facing === 'left' ? ' scale(-1 1)' : '';
  return (
    <g transform={`scale(${(K * scale).toFixed(4)})${flip}`} data-avatar="slice" className="sl-noink">
      {body}
    </g>
  );
}

/* ═════════════════════════ front ═════════════════════════ */

function Front({ L, P, pose, sitting, motion, seed, snack }: { L: Look; P: PoseDef; pose: Pose; sitting: boolean; motion: boolean; seed: number; snack: 'cookie' | 'mug' }) {
  const dy = sitting ? SIT_DY : 0;
  const tilt = P.tilt;
  const breathe = P.body === 'slow' ? 5.2 : 3.9;
  const walking = pose === 'walk' && motion;
  const idle = motion && !sitting && !P.body && (pose === 'stand' || pose === 'proud' || pose === 'wave' || pose === 'play' || pose === 'garden');
  const bodyAnim = !motion ? null : P.body === 'hop' ? (
    <Move v={['0 0', '0 -4.4', '0 0', '0 0']} kt={[0, 0.35, 0.7, 1]} dur={0.8} />
  ) : P.body === 'bounce' ? (
    <Move v={['0 0', '0 -1.8', '0 0']} dur={1.2} />
  ) : P.body === 'sway' ? (
    <Rot v={[0, -2.2, 0, 2.2, 0]} dur={4} />
  ) : walking ? (
    <Move v={['0 0', '0 -1', '0 0', '0 -1', '0 0']} dur={1.05} />
  ) : null;
  const totePre = L.bag === 'tote' || L.bag === 'satchel';
  return (
    <g>
      <ellipse cx={0} cy={0.4} rx={0.6 * H} ry={1.9} fill={SHADE_C} opacity={0.14} />
      <GroundProp pose={pose} />
      <g>
        {bodyAnim}
        {/* a slow weight shift over the planted feet keeps a standing figure alive */}
        {idle && <Rot v={[0, 0.7, 0, -0.5, 0]} dur={8.4} begin={-(seed % 53) / 10} />}
        <LegsFront L={L} sitting={sitting} walking={walking} />
        <g>
          {motion && <Move v={['0 0', '0 -0.5', '0 0']} dur={breathe} begin={-(seed % 37) / 10} />}
          <g transform={`translate(0 ${dy})`}>
            <g transform={`rotate(${tilt} 0 ${CHIN})`}>
              <HairBack L={L} />
            </g>
            {L.bag === 'backpack' && <BackpackBehind L={L} />}
            <Hood L={L} />
            <Neck L={L} />
            <TopFront L={L} sitting={sitting} />
            {L.acc === 'scarf' && <Scarf />}
            <BagStraps L={L} />
            {totePre && <BagFront L={L} sitting={sitting} />}
          </g>
          <ArmsFront L={L} P={P} pose={pose} dy={dy} motion={motion} snack={snack} />
          <g transform={`translate(0 ${dy})`}>
            <g transform={`rotate(${tilt} 0 ${CHIN})`}>
              {idle && <Rot v={[0, -0.8, 0, 0.6, 0]} dur={8.4} begin={-(seed % 53) / 10} />}
              <HeadFront L={L} P={P} pose={pose} motion={motion} seed={seed} />
              <HairFront L={L} />
              <HeadWear L={L} />
            </g>
          </g>
        </g>
      </g>
      <Effects pose={pose} motion={motion} />
    </g>
  );
}

/* ───────── head & face ───────── */

const HEAD = sm([[-W, Y0 + 0.48 * H], [-W * 0.92, Y0 + 0.12 * H], [0, Y0], [W * 0.92, Y0 + 0.12 * H], [W, Y0 + 0.48 * H], [W * 0.86, Y0 + 0.76 * H], [W * 0.4, CHIN - 0.02 * H], [0, CHIN], [-W * 0.4, CHIN - 0.02 * H], [-W * 0.86, Y0 + 0.76 * H]]);

function HeadFront({ L, P, pose, motion, seed }: { L: Look; P: PoseDef; pose: Pose; motion: boolean; seed: number }) {
  const ear = (s: number) => F(sm([[s * W * 0.96, Y0 + 0.5 * H], [s * (W + 0.07 * H), Y0 + 0.5 * H], [s * (W + 0.07 * H), Y0 + 0.66 * H], [s * W * 0.94, Y0 + 0.68 * H]]), L.skin, { k: `ear${s}` });
  return (
    <g>
      {L.hair !== 'hijab' && ear(-1)}
      {L.hair !== 'hijab' && ear(1)}
      {F(HEAD, L.skin)}
      {Sh(sm([[-W * 0.9, Y0 + 0.34 * H], [0, Y0 + 0.28 * H], [W * 0.9, Y0 + 0.34 * H], [W * 0.9, Y0 + 0.44 * H], [0, Y0 + 0.38 * H], [-W * 0.9, Y0 + 0.44 * H]]), 0.5)}
      {Sh(sm([[W * 0.5, Y0 + 0.5 * H], [W * 0.98, Y0 + 0.48 * H], [W * 0.86, Y0 + 0.76 * H], [W * 0.4, CHIN - 0.02 * H], [W * 0.62, Y0 + 0.78 * H]]), 0.45)}
      <Face L={L} P={P} pose={pose} motion={motion} seed={seed} />
    </g>
  );
}

function Face({ L, P, pose, motion, seed }: { L: Look; P: PoseDef; pose: Pose; motion: boolean; seed: number }) {
  const eyeInk = L.eyeC;
  const ex = 0.43 * W;
  let ey = Y0 + 0.6 * H;
  const mode = P.face ?? (L.expr === 'joy' ? 'joy' : L.expr === 'calm' ? 'closed' : undefined);
  const down = mode === 'down';
  if (down) ey += 0.02 * H;
  const brow = calmHair(mix(L.hairC, '#000000', 0.25));
  const arc = (x: number, up: boolean, k: string) => <path key={k} d={`M${x - 0.06 * H} ${ey + (up ? 0.015 : -0.01) * H} q${0.06 * H} ${(up ? -0.06 : 0.05) * H} ${0.12 * H} 0`} stroke={eyeInk} strokeWidth={1.05} fill="none" strokeLinecap="round" />;
  const open = (x: number, k: string) => {
    const ry = down ? 0.034 * H : L.expr === 'shy' ? 0.044 * H : 0.054 * H;
    const dx = mode === 'up' ? 0.012 * H : 0;
    const dyy = mode === 'up' ? -0.012 * H : 0;
    return (
      <g key={k} transform={`translate(${x + dx} ${ey + dyy})`}>
        <g>
          {motion && (
            <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.1;1 1" keyTimes="0;0.94;0.96;1" dur={`${4.6 + (seed % 9) / 5}s`} begin={`${-(seed % 41) / 10}s`} repeatCount="indefinite" />
          )}
          <ellipse cx={0} cy={0} rx={0.04 * H} ry={ry * 1.12} fill={eyeInk} />
          {!down && <circle cx={0.013 * H} cy={-0.022 * H} r={L.eyes === 'sparkle' ? 0.017 * H : 0.014 * H} fill="#fff" opacity={0.92} />}
          {L.eyes === 'sparkle' && !down && <circle cx={-0.012 * H} cy={0.02 * H} r={0.007 * H} fill="#fff" opacity={0.8} />}
          {L.eyes !== 'round' && <path d={`M${-0.065 * H} ${-0.035 * H} Q0 ${-0.085 * H} ${0.065 * H} ${-0.045 * H}`} stroke={eyeInk} strokeWidth={1} fill="none" strokeLinecap="round" />}
          {L.eyes === 'lashes' && <path d={`M${0.03 * H * (x > 0 ? 1 : -1)} ${-0.04 * H} l${0.03 * H * (x > 0 ? 1 : -1)} ${-0.02 * H}`} stroke={eyeInk} strokeWidth={0.8} strokeLinecap="round" />}
          {L.eyes === 'gentle' && <path d={`M${-0.04 * H} ${0.07 * H} q${0.04 * H} ${0.02 * H} ${0.08 * H} 0`} stroke={eyeInk} strokeWidth={0.6} fill="none" opacity={0.5} />}
        </g>
      </g>
    );
  };
  let eyes: ReactNode;
  if (mode === 'closed' || pose === 'sleep') eyes = [arc(-ex, false, 'l'), arc(ex, false, 'r')];
  else if (mode === 'joy') eyes = [arc(-ex, true, 'l'), arc(ex, true, 'r')];
  else if (L.expr === 'wink') eyes = [open(-ex, 'l'), arc(ex, true, 'r')];
  else eyes = [open(-ex, 'l'), open(ex, 'r')];
  const browY = ey - 0.13 * H - (down ? 0.02 * H : 0);
  const my = Y0 + 0.79 * H;
  const mouth =
    pose === 'sleep' ? (
      <ellipse cx={0.01 * H} cy={my + 0.01 * H} rx={0.022 * H} ry={0.016 * H} fill="#7a463c" />
    ) : L.expr === 'grin' || mode === 'joy' ? (
      <path d={`M${-0.07 * H} ${my - 0.01 * H} q${0.07 * H} ${0.012 * H} ${0.14 * H} 0 q${-0.02 * H} ${0.08 * H} ${-0.07 * H} ${0.08 * H} q${-0.05 * H} 0 ${-0.07 * H} ${-0.08 * H}Z`} fill="#7a463c" stroke={LINE} strokeWidth={0.7} strokeLinejoin="round" />
    ) : (
      <path d={`M${-0.05 * H} ${my} q${0.05 * H} ${(L.expr === 'calm' || L.expr === 'shy' ? 0.025 : 0.04) * H} ${0.1 * H} 0`} stroke={LINE} strokeWidth={0.9} fill="none" strokeLinecap="round" />
    );
  return (
    <g>
      {eyes}
      <path d={`M${-ex - 0.06 * H} ${browY + 0.01 * H} q${0.06 * H} ${-0.03 * H} ${0.12 * H} ${-0.005 * H} M${ex - 0.06 * H} ${browY - 0.005 * H} q${0.06 * H} ${-0.025 * H} ${0.12 * H} ${0.01 * H}`} stroke={brow} strokeWidth={0.95} fill="none" strokeLinecap="round" opacity={0.85} />
      {L.expr === 'shy' && (
        <>
          <ellipse cx={-ex - 0.03 * H} cy={ey + 0.11 * H} rx={0.07 * H} ry={0.03 * H} fill="#cf8a76" opacity={0.28} />
          <ellipse cx={ex + 0.03 * H} cy={ey + 0.11 * H} rx={0.07 * H} ry={0.03 * H} fill="#cf8a76" opacity={0.28} />
        </>
      )}
      <path d={`M${-0.005 * H} ${ey + 0.08 * H} q${0.018 * H} ${0.03 * H} ${-0.012 * H} ${0.045 * H}`} stroke={dark(L.skin, 0.4)} strokeWidth={0.8} fill="none" strokeLinecap="round" />
      {mouth}
    </g>
  );
}

/* ───────── hair ───────── */

const hx = (k: number) => k * W;
const hy = (k: number) => Y0 + k * H;

function HairBack({ L }: { L: Look }) {
  const c = dark(L.hairC, 0.08);
  const cap = F(sm([[hx(-1) - 0.05 * H, hy(0.66)], [hx(-1) - 0.02 * H, hy(0.08)], [0, hy(-0.06)], [hx(1) + 0.02 * H, hy(0.08)], [hx(1) + 0.05 * H, hy(0.66)], [hx(1) - 0.1 * H, hy(0.82)], [hx(-1) + 0.1 * H, hy(0.82)]]), c, { k: 'cap' });
  switch (L.hair) {
    case 'bob':
      return F(sm([[hx(-1.05), hy(0.4)], [hx(-0.95), hy(0.02)], [0, hy(-0.07)], [hx(0.95), hy(0.02)], [hx(1.05), hy(0.4)], [hx(1.2), hy(0.9)], [hx(1.08), hy(1.04), 1], [hx(-1.08), hy(1.04), 1], [hx(-1.2), hy(0.9)]]), c);
    case 'long':
      return F(sm([[hx(-1.05), hy(0.4)], [hx(-0.95), hy(0.02)], [0, hy(-0.07)], [hx(0.95), hy(0.02)], [hx(1.05), hy(0.4)], [hx(1.18), hy(1.2)], [hx(1.22), hy(2.05)], [hx(0.7), hy(2.12), 1], [hx(-0.7), hy(2.12), 1], [hx(-1.22), hy(2.05)], [hx(-1.18), hy(1.2)]]), c);
    case 'wavy':
      return F(sm([[hx(-1.05), hy(0.4)], [hx(-0.95), hy(0.02)], [0, hy(-0.07)], [hx(0.95), hy(0.02)], [hx(1.05), hy(0.4)], [hx(1.25), hy(0.95)], [hx(1.12), hy(1.35)], [hx(1.3), hy(1.75)], [hx(0.82), hy(1.95), 1], [hx(-0.82), hy(1.95), 1], [hx(-1.3), hy(1.75)], [hx(-1.12), hy(1.35)], [hx(-1.25), hy(0.95)]]), c);
    case 'curly':
      return F(sm(bumpy(0, hy(0.42), W + 0.22 * H, 0.62 * H, 22, 0.07)), c);
    case 'pony':
      return (
        <g>
          {F(sm([[hx(0.5), hy(0.2)], [hx(1.25), hy(0.3)], [hx(1.5), hy(0.9)], [hx(1.35), hy(1.55)], [hx(1.05), hy(1.2)], [hx(0.9), hy(0.6)]]), c, { k: 'tail' })}
          {cap}
        </g>
      );
    case 'buns':
      return (
        <g>
          {F(sm(bumpy(0, hy(-0.12), 0.24 * H, 0.2 * H, 12, 0.06)), c, { k: 'bun' })}
          {cap}
        </g>
      );
    case 'puffs':
      return (
        <g>
          {F(sm(bumpy(hx(-0.85), hy(0.02), 0.3 * H, 0.28 * H, 16, 0.07)), c, { k: 'pl' })}
          {F(sm(bumpy(hx(0.85), hy(0.02), 0.3 * H, 0.28 * H, 16, 0.07)), c, { k: 'pr' })}
          {cap}
        </g>
      );
    case 'hijab':
      return F(sm([[hx(-1) - 0.12 * H, hy(0.5)], [hx(-1) - 0.04 * H, hy(0)], [0, hy(-0.1)], [hx(1) + 0.04 * H, hy(0)], [hx(1) + 0.12 * H, hy(0.5)], [hx(1) + 0.18 * H, hy(1.05)], [SW + 0.02 * H, SHY + 0.5 * H], [0, SHY + 0.72 * H], [-SW - 0.02 * H, SHY + 0.5 * H], [hx(-1) - 0.18 * H, hy(1.05)]]), L.hairC);
    default:
      return cap;
  }
}

function HairFront({ L }: { L: Look }) {
  const c = L.hairC;
  const strand = (d: string, k: string) => Ln(d, 0.42, k, 0.85);
  const hi = (d: string) => <path d={d} fill="#ffffff" opacity={0.08} pointerEvents="none" />;
  switch (L.hair) {
    case 'messy':
      return (
        <g>
          {F(sm([[hx(-1) - 0.05 * H, hy(0.56), 1], [hx(-1) - 0.06 * H, hy(0.14)], [hx(-0.35), hy(-0.08)], [hx(0.4), hy(-0.07)], [hx(1) + 0.07 * H, hy(0.14)], [hx(1) + 0.05 * H, hy(0.54), 1], [hx(1) - 0.06 * H, hy(0.36), 1], [hx(0.62), hy(0.43), 1], [hx(0.38), hy(0.3), 1], [hx(0.08), hy(0.42), 1], [hx(-0.2), hy(0.31), 1], [hx(-0.48), hy(0.44), 1], [hx(-0.72), hy(0.33), 1], [hx(-1) + 0.02 * H, hy(0.44), 1]]), c)}
          {strand(sm([[hx(-0.3), hy(0.02)], [hx(-0.36), hy(0.2)], [hx(-0.48), hy(0.4)]], false), 'a')}
          {strand(sm([[hx(0.3), hy(0.02)], [hx(0.36), hy(0.16)], [hx(0.38), hy(0.28)]], false), 'b')}
          {hi(sm([[hx(-0.6), hy(0.08)], [0, hy(0)], [hx(0.5), hy(0.06)], [hx(0.2), hy(0.12)], [hx(-0.3), hy(0.14)]]))}
        </g>
      );
    case 'short':
      return (
        <g>
          {F(sm([[hx(-1) - 0.04 * H, hy(0.5), 1], [hx(-1) - 0.04 * H, hy(0.12)], [hx(-0.3), hy(-0.07)], [hx(0.4), hy(-0.06)], [hx(1) + 0.05 * H, hy(0.14)], [hx(1) + 0.04 * H, hy(0.5), 1], [hx(0.86), hy(0.3)], [hx(0.4), hy(0.24), 1], [hx(0.1), hy(0.3)], [hx(-0.5), hy(0.3)], [hx(-0.86), hy(0.36)]]), c)}
          {strand(sm([[hx(0.35), hy(0.02)], [hx(0.42), hy(0.22)]], false), 'p')}
          {hi(sm([[hx(-0.6), hy(0.08)], [0, hy(0)], [hx(0.5), hy(0.06)], [hx(0.2), hy(0.12)], [hx(-0.3), hy(0.14)]]))}
        </g>
      );
    case 'curtain':
      return (
        <g>
          {F(sm([[hx(-1) - 0.05 * H, hy(0.62), 1], [hx(-1) - 0.05 * H, hy(0.14)], [hx(-0.3), hy(-0.07)], [hx(0.3), hy(-0.07)], [hx(1) + 0.05 * H, hy(0.14)], [hx(1) + 0.05 * H, hy(0.62), 1], [hx(1) - 0.08 * H, hy(0.44)], [hx(0.4), hy(0.3)], [hx(0.06), hy(0.2), 1], [hx(-0.06), hy(0.2), 1], [hx(-0.4), hy(0.3)], [hx(-1) + 0.08 * H, hy(0.44)]]), c)}
          {strand(sm([[0, hy(-0.04)], [hx(0.02), hy(0.1)], [0, hy(0.2)]], false), 'p')}
          {strand(sm([[hx(0.25), hy(0.08)], [hx(0.6), hy(0.24)], [hx(0.82), hy(0.44)]], false), 'r')}
          {strand(sm([[hx(-0.25), hy(0.08)], [hx(-0.6), hy(0.24)], [hx(-0.82), hy(0.44)]], false), 'l')}
        </g>
      );
    case 'bob':
      return (
        <g>
          {F(sm([[hx(-1.12), hy(0.96), 1], [hx(-1.08), hy(0.12)], [hx(-0.3), hy(-0.08)], [hx(0.4), hy(-0.07)], [hx(1.08), hy(0.12)], [hx(1.12), hy(0.96), 1], [hx(0.88), hy(0.86), 1], [hx(0.86), hy(0.4)], [hx(0.6), hy(0.36), 1], [hx(0.3), hy(0.4), 1], [0, hy(0.36), 1], [hx(-0.32), hy(0.4), 1], [hx(-0.62), hy(0.36), 1], [hx(-0.86), hy(0.4)], [hx(-0.88), hy(0.86), 1]]), c)}
          {strand(sm([[hx(-0.95), hy(0.5)], [hx(-0.98), hy(0.9)]], false), 's1')}
          {strand(sm([[hx(0.95), hy(0.5)], [hx(0.98), hy(0.9)]], false), 's2')}
        </g>
      );
    case 'long':
      return (
        <g>
          {F(sm([[hx(-1.08), hy(1.5), 1], [hx(-1.06), hy(0.14)], [hx(-0.3), hy(-0.07)], [hx(0.35), hy(-0.07)], [hx(1.06), hy(0.14)], [hx(1.08), hy(1.5), 1], [hx(0.86), hy(1.2)], [hx(0.84), hy(0.5)], [hx(0.4), hy(0.26)], [hx(0.04), hy(0.18), 1], [hx(-0.4), hy(0.28)], [hx(-0.84), hy(0.5)], [hx(-0.86), hy(1.2)]]), c)}
          {strand(sm([[hx(0.04), hy(0.0)], [hx(0.05), hy(0.16)]], false), 'p')}
        </g>
      );
    case 'wavy':
      return (
        <g>
          {F(sm([[hx(-1) - 0.06 * H, hy(0.9), 1], [hx(-1) - 0.06 * H, hy(0.14)], [hx(-0.3), hy(-0.07)], [hx(0.4), hy(-0.06)], [hx(1) + 0.06 * H, hy(0.16)], [hx(1) + 0.08 * H, hy(0.9), 1], [hx(1) - 0.04 * H, hy(0.62)], [hx(1) - 0.08 * H, hy(0.36)], [hx(0.2), hy(0.2)], [hx(-0.3), hy(0.34)], [hx(-1) + 0.06 * H, hy(0.44)], [hx(-1) + 0.02 * H, hy(0.66)]]), c)}
          {strand(sm([[hx(0.5), hy(0)], [hx(0.1), hy(0.14)], [hx(-0.4), hy(0.3)]], false), 's')}
          {strand(sm([[hx(1) + 0.02 * H, hy(0.5)], [hx(1) - 0.03 * H, hy(0.66)], [hx(1) + 0.03 * H, hy(0.84)]], false), 't')}
        </g>
      );
    case 'curly':
      return (
        <g>
          {F(sm([...bumpy(0, hy(0.3), W + 0.12 * H, 0.38 * H, 14, 0.09, Math.PI, Math.PI * 2), [hx(1.05), hy(0.55), 1], [hx(0.7), hy(0.34)], [hx(0.3), hy(0.3)], [0, hy(0.34)], [hx(-0.4), hy(0.3)], [hx(-0.8), hy(0.36)], [hx(-1.05), hy(0.55), 1]]), c)}
          {strand(sm([[hx(-0.4), hy(0.05)], [hx(-0.3), hy(0.15)], [hx(-0.45), hy(0.22)]], false), 'c1')}
          {strand(sm([[hx(0.3), hy(0.02)], [hx(0.42), hy(0.12)], [hx(0.3), hy(0.2)]], false), 'c2')}
        </g>
      );
    case 'pony':
    case 'buns':
      return (
        <g>
          {F(sm([[hx(-1) - 0.03 * H, hy(0.5), 1], [hx(-1) - 0.02 * H, hy(0.12)], [0, hy(-0.04)], [hx(1) + 0.02 * H, hy(0.12)], [hx(1) + 0.03 * H, hy(0.5), 1], [hx(1) - 0.1 * H, hy(0.26)], [hx(0.1), hy(0.16)], [hx(-0.5), hy(0.3)], [hx(-1) + 0.06 * H, hy(0.36)]]), c)}
          {strand(sm([[hx(-0.2), hy(0.02)], [hx(0.3), hy(0.06)], [hx(0.7), hy(0.16)]], false), 'b')}
          {/* loose face-framing strands */}
          {Ln(sm([[hx(-0.98), hy(0.38)], [hx(-1.02), hy(0.62)], [hx(-0.94), hy(0.8)]], false), 0.75, 'f1', 1.1)}
          {L.hair === 'pony' && F(sm([[hx(0.92), hy(0.22)], [hx(1.12), hy(0.2)], [hx(1.14), hy(0.32)], [hx(0.94), hy(0.34)]]), mix(c, '#c9a46a', 0.3), { k: 'tie', sw: 0.9 })}
        </g>
      );
    case 'braids':
      return (
        <g>
          {[-1, 1].map((s) => (
            <g key={s}>
              {[0, 1, 2, 3, 4].map((i) => F(sm(bumpy(s * (W + 0.02 * H), hy(0.82 + i * 0.22), 0.1 * H - i * 0.004 * H, 0.13 * H, 8, 0.05)), c, { k: `b${s}${i}`, sw: 1.1 }))}
              {F(sm([[s * (W - 0.03 * H), hy(1.9)], [s * (W + 0.07 * H), hy(1.9)], [s * (W + 0.05 * H), hy(1.97)], [s * (W - 0.01 * H), hy(1.97)]]), mix(c, '#c9a46a', 0.3), { k: `t${s}`, sw: 0.8 })}
            </g>
          ))}
          {F(sm([[hx(-1) - 0.03 * H, hy(0.8), 1], [hx(-1) - 0.03 * H, hy(0.12)], [0, hy(-0.05)], [hx(1) + 0.03 * H, hy(0.12)], [hx(1) + 0.03 * H, hy(0.8), 1], [hx(0.88), hy(0.4)], [hx(0.04), hy(0.2), 1], [hx(-0.88), hy(0.4)]]), c)}
        </g>
      );
    case 'puffs':
      return F(sm([[hx(-1) - 0.03 * H, hy(0.48), 1], [hx(-1), hy(0.14)], [0, hy(0.0)], [hx(1), hy(0.14)], [hx(1) + 0.03 * H, hy(0.48), 1], [hx(0.8), hy(0.3)], [hx(0.04), hy(0.2), 1], [hx(-0.8), hy(0.3)]]), c);
    case 'hijab': {
      const outer = sm([[hx(-1) - 0.1 * H, hy(0.5)], [hx(-1) - 0.04 * H, hy(0.02)], [0, hy(-0.09)], [hx(1) + 0.04 * H, hy(0.02)], [hx(1) + 0.1 * H, hy(0.5)], [hx(1) + 0.06 * H, hy(1)], [0, hy(1.16)], [hx(-1) - 0.06 * H, hy(1)]]);
      const face = sm([[hx(-1) + 0.06 * H, hy(0.55)], [hx(-1) + 0.1 * H, hy(0.22)], [0, hy(0.12)], [hx(1) - 0.1 * H, hy(0.22)], [hx(1) - 0.06 * H, hy(0.55)], [hx(0.5), hy(0.94)], [0, hy(1)], [hx(-0.5), hy(0.94)]]);
      return (
        <g>
          <path d={outer + face} fillRule="evenodd" fill={L.hairC} stroke={LINE} strokeWidth={LW} strokeLinejoin="round" />
          {Ln(sm([[hx(1) - 0.02 * H, hy(0.2)], [hx(1) + 0.04 * H, hy(0.6)], [hx(0.55), hy(1.1)]], false), 0.4, 'f1')}
          {Sh(sm([[hx(-1) + 0.06 * H, hy(0.55)], [hx(-1) + 0.1 * H, hy(0.22)], [0, hy(0.12)], [hx(1) - 0.1 * H, hy(0.22)], [hx(1) - 0.06 * H, hy(0.3)], [0, hy(0.2)], [hx(-1) + 0.12 * H, hy(0.32)]]), 0.8)}
        </g>
      );
    }
    default:
      return null;
  }
}

/* ───────── hats, glasses, headphones, hair accessories ───────── */

function HeadWear({ L }: { L: Look }) {
  const out: ReactNode[] = [];
  const ey = Y0 + 0.6 * H;
  const ex = 0.43 * W;
  if (L.glasses !== 'none') {
    const r = 0.1 * H;
    out.push(
      <g key="gl" fill="none" stroke="#4a3a30" strokeWidth={0.95}>
        {L.glasses === 'square' ? (
          <>
            <rect x={-ex - r} y={ey - r * 0.8} width={2 * r} height={1.6 * r} rx={1} />
            <rect x={ex - r} y={ey - r * 0.8} width={2 * r} height={1.6 * r} rx={1} />
          </>
        ) : (
          <>
            <circle cx={-ex} cy={ey} r={r} />
            <circle cx={ex} cy={ey} r={r} />
          </>
        )}
        <path d={`M${-ex + r} ${ey - 0.01 * H} q${ex - r} ${-0.04 * H} ${2 * (ex - r)} 0`} />
      </g>,
    );
  }
  if (L.acc === 'headphones') {
    const c = '#3a3f3c';
    out.push(F(sm([[hx(-1) - 0.1 * H, hy(0.5), 1], [hx(-1) - 0.06 * H, hy(0.02)], [0, hy(-0.14)], [hx(1) + 0.06 * H, hy(0.02)], [hx(1) + 0.1 * H, hy(0.5), 1], [hx(1) + 0.04 * H, hy(0.5), 1], [hx(1), hy(0.06)], [0, hy(-0.08)], [hx(-1), hy(0.06)], [hx(-1) - 0.04 * H, hy(0.5), 1]]), c, { k: 'band' }));
    for (const s of [-1, 1]) out.push(F(sm([[s * (W - 0.04 * H), hy(0.44)], [s * (W + 0.13 * H), hy(0.42)], [s * (W + 0.15 * H), hy(0.74)], [s * (W - 0.02 * H), hy(0.76)]]), c, { k: `cup${s}` }));
  }
  if (L.acc === 'bow') out.push(<g key="bow" transform={`translate(${hx(0.62)} ${hy(0.06)}) rotate(18)`}>{F('M0 0 L-4 -2.6 L-4 2.6Z M0 0 L4 -2.6 L4 2.6Z', '#8c6a6e', { sw: 0.9 })}<circle r={1.1} fill="#6f5256" /></g>);
  if (L.acc === 'flower') out.push(<g key="fl" transform={`translate(${hx(0.7)} ${hy(0.12)})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-1.9} rx={1.3} ry={2} fill="#efe4d0" stroke={LINE} strokeWidth={0.6} transform={`rotate(${a})`} />)}<circle r={1.1} fill="#d9b25c" /></g>);
  if (L.acc === 'sprout') out.push(<g key="sp" transform={`translate(${hx(-0.66)} ${hy(0.1)}) rotate(-20)`}>{F('M-3 0 H3 V1.4 H-3Z', '#c9a46a', { sw: 0.7 })}{F('M1 0 C1 -3 4 -4.6 6 -4 C5.6 -2 4 -0.4 1 0Z', '#8fa684', { sw: 0.7 })}</g>);
  if (L.hat !== 'none') out.push(<HatFront key="hat" hat={L.hat} c={L.hatC} />);
  return <g>{out}</g>;
}

function HatFront({ hat, c }: { hat: Hat; c: string }) {
  switch (hat) {
    case 'beanie':
      return (
        <g>
          {F(sm([[hx(-1.06), hy(0.34), 1], [hx(-1.02), hy(0.0)], [0, hy(-0.2)], [hx(1.02), hy(0.0)], [hx(1.06), hy(0.34), 1]]), c)}
          {F(sm([[hx(-1.1), hy(0.22), 1], [hx(1.1), hy(0.22), 1], [hx(1.1), hy(0.42), 1], [hx(-1.1), hy(0.42), 1]]), dark(c, 0.06))}
          {[-3, -2, -1, 0, 1, 2, 3].map((i) => Ln(`M${i * 0.26 * W} ${hy(0.25)} l0 ${0.14 * H}`, 0.3, i, 0.6))}
        </g>
      );
    case 'cap':
      return (
        <g>
          {F(sm([[hx(-1.04), hy(0.3), 1], [hx(-0.96), hy(-0.02)], [0, hy(-0.14)], [hx(0.96), hy(-0.02)], [hx(1.04), hy(0.3), 1]]), c)}
          {F(sm([[hx(-0.95), hy(0.26)], [0, hy(0.2)], [hx(0.95), hy(0.26)], [hx(0.8), hy(0.4)], [0, hy(0.44)], [hx(-0.8), hy(0.4)]]), dark(c, 0.08))}
          <circle cx={0} cy={hy(-0.13)} r={0.8} fill={dark(c, 0.2)} />
        </g>
      );
    case 'bucket':
      return (
        <g>
          {F(sm([[hx(-0.92), hy(0.22), 1], [hx(-0.86), hy(-0.06)], [0, hy(-0.16)], [hx(0.86), hy(-0.06)], [hx(0.92), hy(0.22), 1]]), c)}
          {F(sm([[hx(-1.3), hy(0.4)], [hx(-0.92), hy(0.18), 1], [hx(0.92), hy(0.18), 1], [hx(1.3), hy(0.4)], [0, hy(0.42)]]), dark(c, 0.06))}
          {Ln(`M${hx(-0.88)} ${hy(0.12)} H${hx(0.88)}`, 0.35, 'st', 0.6)}
        </g>
      );
    case 'beret':
      return (
        <g transform={`rotate(-10 0 ${hy(0.1)})`}>
          {F(sm([[hx(-1.12), hy(0.18)], [hx(-0.7), hy(-0.12)], [hx(0.2), hy(-0.2)], [hx(1.05), hy(-0.04)], [hx(1.1), hy(0.16)], [0, hy(0.24)]]), c)}
          <path d={`M${hx(0.05)} ${hy(-0.18)} l0.4 -1.6`} stroke={LINE} strokeWidth={1.1} strokeLinecap="round" />
        </g>
      );
    case 'sunhat':
      return (
        <g>
          {F(sm([[hx(-1.7), hy(0.36)], [hx(-1.0), hy(0.16)], [hx(1.0), hy(0.16)], [hx(1.7), hy(0.36)], [hx(1.0), hy(0.46)], [hx(-1.0), hy(0.46)]]), '#e2d2ad')}
          {F(sm([[hx(-0.9), hy(0.24), 1], [hx(-0.8), hy(-0.08)], [0, hy(-0.16)], [hx(0.8), hy(-0.08)], [hx(0.9), hy(0.24), 1]]), '#e8d9b6')}
          {F(sm([[hx(-0.9), hy(0.12), 1], [hx(0.9), hy(0.12), 1], [hx(0.9), hy(0.24), 1], [hx(-0.9), hy(0.24), 1]]), c, { sw: 0.9 })}
        </g>
      );
    default:
      return null;
  }
}

/* ───────── torso ───────── */

/** Torso silhouette: neck → sloped trapezius → round shoulder → slight waist → hem, mirrored, with a scooped neckline. */
function torsoPts(hem: number, flare = 0, neck = 1.6): P[] {
  return [
    ...sym([
      [-3.7, SHY - 0.5, 1],
      [-7.6, SHY + 0.8],
      [-10.3, SHY + 2.7],
      [-11.0, SHY + 5.8],
      [-10.2, SHY + 10.8],
      [-9.4, SHY + 17.2],
      [-9.8 - flare, hem - 2.6],
      [-10.0 - flare, hem, 1],
    ]),
    [0, SHY + neck],
  ];
}

function topHem(o: Outfit) {
  return o === 'dress' ? HIPY - 2.5 : o === 'overalls' ? HIPY + 1 : o === 'tee' ? HIPY + 3 : o === 'denim' ? HIPY + 2.6 : HIPY + 4.4;
}

/** The hood lying behind the neck (drawn before the neck and torso). */
function Hood({ L }: { L: Look }) {
  if (L.outfit !== 'hoodie') return null;
  return F(sm([[-7.4, SHY + 1.6], [-6.8, SHY - 2.4], [-3, SHY - 3.9], [3, SHY - 3.9], [6.8, SHY - 2.4], [7.4, SHY + 1.6], [3.4, SHY + 2.6], [0, SHY + 1.2], [-3.4, SHY + 2.6]]), dark(L.top, 0.1));
}

function Neck({ L, back = false }: { L: Look; back?: boolean }) {
  const c = back ? dark(L.skin, 0.06) : L.skin;
  return (
    <g>
      {F(sm([[-2.75, CHIN - 3, 1], [2.75, CHIN - 3, 1], [3.0, SHY + 1.8, 1], [-3.0, SHY + 1.8, 1]]), c)}
      {!back && Sh(sm([[-2.75, CHIN - 1], [2.75, CHIN - 1], [2.8, CHIN + 1.6], [0, CHIN + 2.6], [-2.8, CHIN + 1.6]]), 1.2)}
    </g>
  );
}

function TopFront({ L, sitting = false }: { L: Look; sitting?: boolean }) {
  const o = L.outfit;
  // seated, the hem settles on the lap instead of hanging over it
  const hem = topHem(o) - (sitting && o !== 'dress' && o !== 'overalls' ? 3.2 : 0);
  const base = o === 'overalls' ? L.inner : L.top;
  const parts: ReactNode[] = [];
  parts.push(F(sm(torsoPts(hem, o === 'denim' || o === 'cardigan' ? 0.4 : 0, o === 'tee' || o === 'overalls' ? 2.2 : 1.6)), base, { k: 'torso' }));
  // one cel shadow down the right side, and the shade the head casts under the collar
  parts.push(Sh(sm([[5.6, SHY + 7], [10.7, SHY + 5.6], [10.2, SHY + 10.8], [9.4, SHY + 17.2], [9.8, hem - 2.6], [10, hem - 0.4, 1], [6.4, hem - 0.4, 1], [6.2, SHY + 15]]), 1, 'ts'));
  parts.push(<ellipse key="cs" cx={0} cy={SHY + 2.2} rx={4.6} ry={1.3} fill={SHADE_C} opacity={SHADE * 0.8} />);
  const rib = hem - 2.6;
  const hemLine = (k: string) => Ln(sm([[-9.8, rib], [0, rib + 0.4], [9.8, rib]], false), 0.45, k);
  switch (o) {
    case 'hoodie':
      parts.push(hemLine('hem'));
      parts.push(F(sm([[-6.4, rib - 0.6, 1], [-4.8, rib - 7.4], [4.8, rib - 7.4], [6.4, rib - 0.6, 1]]), L.top, { k: 'pocket', sw: 1 }));
      parts.push(Ln(`M-1.5 ${SHY + 2.2} l-0.3 7.2 M1.5 ${SHY + 2.2} l0.3 6.6`, 0.6, 'str'));
      parts.push(<circle key="t1" cx={-1.8} cy={SHY + 9.6} r={0.55} fill={L.inner} />, <circle key="t2" cx={1.8} cy={SHY + 9} r={0.55} fill={L.inner} />);
      break;
    case 'sweater':
      parts.push(hemLine('hem'));
      for (let i = -6; i <= 6; i++) parts.push(Ln(`M${i * 1.5} ${rib + 0.7} l0 1.6`, 0.26, `rib${i}`, 0.6));
      parts.push(Ln(sm([[-3.7, SHY - 0.3], [0, SHY + 2.8], [3.7, SHY - 0.3]], false), 0.5, 'nk'));
      for (const x of [-2.2, 2.2]) parts.push(Ln(sm([[x, SHY + 4], [x + 0.8, SHY + 7.5], [x, SHY + 11], [x + 0.8, SHY + 14.5], [x, rib - 0.5]], false), 0.3, `c${x}`));
      break;
    case 'tee':
      parts.push(Ln(sm([[-3.5, SHY - 0.2], [0, SHY + 3.6], [3.5, SHY - 0.2]], false), 0.5, 'neck'));
      parts.push(Ln(sm([[-5, SHY + 13], [-4.2, SHY + 20]], false), 0.22, 'fold'));
      break;
    case 'cardigan':
      parts.push(F(sm([[-3.5, SHY - 0.2, 1], [3.5, SHY - 0.2, 1], [1.6, hem - 0.4, 1], [-1.6, hem - 0.4, 1]]), L.inner, { k: 'tee' }));
      parts.push(Ln(sm([[-3.3, SHY + 0.2], [0, SHY + 2.4], [3.3, SHY + 0.2]], false), 0.45, 'teeneck'));
      for (let i = 0; i < 4; i++) parts.push(<circle key={`b${i}`} cx={-2.6 + i * 0.25} cy={SHY + 6 + i * 4.6} r={0.55} fill={dark(L.top, 0.45)} />);
      parts.push(hemLine('hem'));
      break;
    case 'denim':
      parts.push(F(sm([[-3.2, SHY - 0.2, 1], [3.2, SHY - 0.2, 1], [2.6, hem - 0.4, 1], [-2.6, hem - 0.4, 1]]), L.inner, { k: 'inner' }));
      parts.push(F(sm([[-4, SHY - 0.9, 1], [-1.4, SHY + 4, 1], [-6.6, SHY + 2.8, 1]]), L.top, { k: 'cl', sw: 1 }));
      parts.push(F(sm([[4, SHY - 0.9, 1], [1.4, SHY + 4, 1], [6.6, SHY + 2.8, 1]]), L.top, { k: 'cr', sw: 1 }));
      for (const s of [-1, 1]) {
        parts.push(F(sm([[s * 4.4, SHY + 7.4, 1], [s * 8.2, SHY + 7.4, 1], [s * 8.0, SHY + 11.4, 1], [s * 4.6, SHY + 11.4, 1]]), L.top, { k: `pk${s}`, sw: 0.8 }));
        parts.push(<circle key={`pb${s}`} cx={s * 6.3} cy={SHY + 8.8} r={0.42} fill="#c9a46a" />);
      }
      parts.push(Ln(`M-9.8 ${hem - 2.2} L-2.6 ${hem - 2.2} M2.6 ${hem - 2.2} L9.8 ${hem - 2.2}`, 0.4, 'w'));
      parts.push(Ln(`M-2.6 ${SHY + 4} L-2.6 ${hem} M2.6 ${SHY + 4} L2.6 ${hem}`, 0.35, 'pl'));
      break;
    case 'varsity':
      parts.push(F(sm([[-3, SHY - 0.2, 1], [3, SHY - 0.2, 1], [1, hem - 0.4, 1], [-1, hem - 0.4, 1]]), L.inner, { k: 'inner', sw: 0.8 }));
      parts.push(F(sm([[-9.8, rib, 1], [9.8, rib, 1], [10, hem, 1], [-10, hem, 1]]), dark(L.top, 0.12), { k: 'band', sw: 0.9 }));
      for (let i = 0; i < 4; i++) parts.push(<circle key={`vb${i}`} cx={-1.9} cy={SHY + 5 + i * 4.3} r={0.5} fill={L.inner} />);
      parts.push(<text key="lt" x={-8.6} y={SHY + 11.4} fontSize={6.2} fontFamily="Georgia, serif" fontWeight={700} fill={L.inner} stroke={LINE} strokeWidth={0.4}>S</text>);
      break;
    case 'pajamas':
      parts.push(F(sm([[-4, SHY - 0.8, 1], [0, SHY + 5.4, 1], [-6.8, SHY + 2.6, 1]]), mix(L.top, '#ffffff', 0.25), { k: 'cl', sw: 0.9 }));
      parts.push(F(sm([[4, SHY - 0.8, 1], [0, SHY + 5.4, 1], [6.8, SHY + 2.6, 1]]), mix(L.top, '#ffffff', 0.25), { k: 'cr', sw: 0.9 }));
      parts.push(Ln(`M0.6 ${SHY + 5.4} L0.6 ${hem}`, 0.45, 'pl'));
      for (let i = 0; i < 3; i++) parts.push(<circle key={`pb${i}`} cx={1.6} cy={SHY + 9 + i * 5} r={0.5} fill={L.inner} />);
      parts.push(F(sm([[-8.2, SHY + 8.4, 1], [-4.2, SHY + 8.4, 1], [-4.3, SHY + 12.4, 1], [-8.0, SHY + 12.4, 1]]), L.top, { k: 'pp', sw: 0.8 }));
      break;
    case 'dress':
      parts.push(Ln(sm([[-3.6, SHY - 0.2], [0, SHY + 3], [3.6, SHY - 0.2]], false), 0.5, 'neck'));
      for (let i = 0; i < 3; i++) parts.push(<circle key={`db${i}`} cx={0} cy={SHY + 5 + i * 4.2} r={0.45} fill={dark(L.top, 0.4)} />);
      break;
    case 'overalls': {
      const bib = sm([[-6.2, SHY + 9.5, 1], [6.2, SHY + 9.5, 1], [7.6, hem, 1], [-7.6, hem, 1]]);
      parts.push(Ln(sm([[-3.4, SHY + 0.1], [0, SHY + 2.8], [3.4, SHY + 0.1]], false), 0.45, 'nk'));
      parts.push(F(bib, L.bottomC, { k: 'bib' }));
      parts.push(F(sm([[-7.6, SHY + 0.9, 1], [-5.6, SHY + 0.3, 1], [-4.6, SHY + 10, 1], [-6.6, SHY + 10, 1]]), L.bottomC, { k: 'sl' }));
      parts.push(F(sm([[5.6, SHY + 0.3, 1], [7.6, SHY + 0.9, 1], [6.6, SHY + 10, 1], [4.6, SHY + 10, 1]]), L.bottomC, { k: 'sr' }));
      parts.push(<circle key="ob1" cx={-5.4} cy={SHY + 10.6} r={0.65} fill="#c9a46a" />, <circle key="ob2" cx={5.4} cy={SHY + 10.6} r={0.65} fill="#c9a46a" />);
      parts.push(F(sm([[-3, SHY + 12.4, 1], [3, SHY + 12.4, 1], [3, SHY + 16.4, 1], [-3, SHY + 16.4, 1]]), L.bottomC, { k: 'op', sw: 0.8 }));
      parts.push(Sh(sm([[3.4, SHY + 9.5, 1], [6.2, SHY + 9.5, 1], [7.6, hem, 1], [4.4, hem, 1]]), 0.9, 'bs'));
      break;
    }
  }
  return <g>{parts}</g>;
}

function Scarf() {
  const c = '#b98a7a';
  return (
    <g>
      {F(sm([[-7.4, SHY - 1.4], [0, SHY + 1.8], [7.4, SHY - 1.4], [7.8, SHY + 2.2], [0, SHY + 5.4], [-7.8, SHY + 2.2]]), c)}
      {F(sm([[1.8, SHY + 2.8, 1], [5.6, SHY + 2.4, 1], [6.2, SHY + 16, 1], [2.6, SHY + 16.2, 1]]), dark(c, 0.06))}
      {Ln(`M2.5 ${SHY + 13.4} L6 ${SHY + 13.2}`, 0.35)}
      {Ln(`M3 ${SHY + 16.2} v1.4 M4.4 ${SHY + 16.1} v1.5 M5.8 ${SHY + 16} v1.3`, 0.6, 'fr', 0.8)}
    </g>
  );
}

/* ───────── arms (skeletal, drawn as one continuous limb) ─────────
 * Every arm is rendered twice with identical joints: first a "line" pass (a
 * stroke a little wider than the limb, in the outline colour), then a "fill"
 * pass (the limb's colour). Upper arm and forearm therefore share a single
 * clean silhouette with a round elbow — no seams, no stacked capsules — and
 * the SMIL joint animations stay in lock-step because both passes carry the
 * same keyframes. */

const AW = 5.9; // sleeve width
const SKW = 3.7; // bare arm width

/** Hand, drawn pointing down from the wrist at (0,0): a palm, a thumb and finger creases. */
function Hand({ skin, rot = 0 }: { skin: string; rot?: number }) {
  const u = 2.5;
  return (
    <g transform={rot ? `rotate(${rot})` : undefined}>
      {F(sm([[-0.4 * u, 0.5 * u], [-1.25 * u, 0.95 * u], [-1.2 * u, 1.55 * u], [-0.5 * u, 1.3 * u]]), skin, { sw: 1 })}
      {F(sm([[-0.85 * u, 0.0], [0.85 * u, 0.0], [0.95 * u, 1.15 * u], [0.6 * u, 2.05 * u], [-0.1 * u, 2.25 * u], [-0.72 * u, 1.9 * u], [-0.92 * u, 1.0 * u]]), skin, { sw: 1 })}
      {Ln(`M${0.1 * u} ${1.4 * u} l${0.05 * u} ${0.55 * u} M${0.45 * u} ${1.25 * u} l${0.05 * u} ${0.5 * u}`, 0.3, undefined, 0.55)}
    </g>
  );
}

function limb(len: number, width: number, colour: string, line: boolean, k: string) {
  return <path key={k} d={`M0 0 L0 ${len.toFixed(2)}`} stroke={line ? ink(colour) : colour} strokeWidth={line ? width + 2 * LW : width} strokeLinecap="round" fill="none" />;
}
function limbShade(len: number, width: number, side: number, k: string) {
  const x = side * width * 0.27;
  return <path key={k} d={`M${x.toFixed(2)} ${(width * 0.1).toFixed(2)} L${x.toFixed(2)} ${len.toFixed(2)}`} stroke={SHADE_C} strokeOpacity={SHADE} strokeWidth={width * 0.34} fill="none" />;
}

function ArmRig({ a, L, motion, hold, pass, shadeSide, noHand }: { a: ArmPose; L: Look; motion: boolean; hold?: ReactNode; pass: 'line' | 'fill'; shadeSide: number; noHand?: boolean }) {
  const short = L.outfit === 'tee';
  const sleeve = L.outfit === 'varsity' || L.outfit === 'overalls' ? L.inner : L.top;
  const U = UPPER * (a.u ?? 1);
  const Fo = FORE * (a.f ?? 1);
  const line = pass === 'line';
  const w = short ? SKW : AW;
  const wf = short ? SKW * 0.94 : AW * 0.93;
  const col = short ? L.skin : sleeve;
  const cuff = L.outfit === 'pajamas' ? mix(L.top, '#ffffff', 0.3) : L.outfit === 'varsity' ? dark(L.top, 0.12) : dark(sleeve, 0.05);
  return (
    <g transform={`translate(${SJ[0]} ${SJ[1]}) rotate(${-a.a1})`}>
      {motion && a.anim?.up && <Rot v={a.anim.up.map((v) => -v)} dur={a.anim.dur} begin={a.anim.begin} kt={a.anim.kt} />}
      {limb(U, w, col, line, 'u')}
      {!line && limbShade(U, w, shadeSide, 'us')}
      {!line && short && F(sm([[-3.3, 0.4], [-2.3, -2.6], [0, -3.3], [2.3, -2.6], [3.3, 0.4], [3.55, U * 0.5, 1], [-3.55, U * 0.5, 1]]), L.top, { k: 'sl' })}
      {!line && short && limbShade(U * 0.5, 7, shadeSide, 'sls')}
      {!line && !short && Ln(`M${-w * 0.2} ${U - 0.6} q${w * 0.2} 0.8 ${w * 0.4} 0`, 0.3, 'crease', 0.7)}
      {!noHand && (
        <g transform={`translate(0 ${U.toFixed(2)}) rotate(${-(a.a2 - a.a1)})`}>
          {motion && a.anim?.fore && <Rot v={a.anim.fore.map((v) => -v)} dur={a.anim.dur} begin={a.anim.begin} kt={a.anim.kt} />}
          {limb(Fo, wf, col, line, 'f')}
          {!line && limbShade(Fo, wf, shadeSide, 'fs')}
          {!line && (
            <g transform={`translate(0 ${(Fo + (short ? 0.4 : 1.1)).toFixed(2)})`}>
              <Hand skin={L.skin} rot={a.hr} />
              {hold}
            </g>
          )}
          {!line && !short && F(sm([[-wf / 2 - 0.35, Fo - 1.6, 1], [wf / 2 + 0.35, Fo - 1.6, 1], [wf / 2 + 0.45, Fo + 1.3, 1], [-wf / 2 - 0.45, Fo + 1.3, 1]]), cuff, { k: 'cuff', sw: 1 })}
        </g>
      )}
    </g>
  );
}

/** One arm, both passes. The left arm is the mirror image of the right. */
function ArmPair({ a, L, motion, hold, side, noHand }: { a: ArmPose; L: Look; motion: boolean; hold?: ReactNode; side: 'l' | 'r'; noHand?: boolean }) {
  const shadeSide = side === 'r' ? 1 : -1;
  const body = (
    <>
      <ArmRig a={a} L={L} motion={motion} pass="line" shadeSide={shadeSide} noHand={noHand} />
      <ArmRig a={a} L={L} motion={motion} pass="fill" shadeSide={shadeSide} hold={hold} noHand={noHand} />
    </>
  );
  return side === 'l' ? <g transform="scale(-1 1)">{body}</g> : <g>{body}</g>;
}

function Held({ pose, side, snack }: { pose: Pose; side: 'l' | 'r'; snack: 'cookie' | 'mug' }) {
  const u = H * 0.072;
  if (pose === 'eat' && side === 'r') {
    return snack === 'mug' ? (
      <g transform={`translate(${-1.6 * u} ${-0.4 * u}) rotate(180)`}>
        {F(sm([[-2.6, -3.2, 1], [2.6, -3.2, 1], [2.4, 3, 1], [-2.4, 3, 1]]), '#efe7da', { sw: 1 })}
        {Ln('M2.6 -1.6 q2.2 0.6 0 2.8', 0.8)}
      </g>
    ) : (
      <g transform={`translate(${-0.6 * u} ${2.6 * u})`}>
        {F(sm(bumpy(0, 0, 2.6, 2.6, 10, 0.05)), '#cfa278', { sw: 1 })}
        <circle cx={-0.8} cy={-0.6} r={0.45} fill="#6a4a3a" />
        <circle cx={0.9} cy={0.6} r={0.45} fill="#6a4a3a" />
      </g>
    );
  }
  if (pose === 'garden' && side === 'r') {
    return (
      <g transform={`translate(${-0.6 * u} ${2.2 * u}) rotate(-40)`}>
        {F(sm([[0, -3, 1], [7, -3, 1], [7, 4, 1], [0, 4, 1]]), '#9fb4b0', { sw: 1 })}
        {Ln('M7 -1 L11.6 -4', 0.9, 's', 1.4)}
        {Ln('M1 -3 q2.6 -3.4 5 0', 0.8)}
      </g>
    );
  }
  if (pose === 'build' && side === 'r') {
    return (
      <g transform={`translate(0 ${2 * u}) rotate(90)`}>
        {Ln('M0 0 L0 9', 1, 'h', 1.6)}
        {F(sm([[-3, 8.4, 1], [3, 8.4, 1], [3, 11, 1], [-3, 11, 1]]), '#6b6f6c', { sw: 1 })}
      </g>
    );
  }
  if (pose === 'paint' && side === 'r') return <g transform={`translate(0 ${2.2 * u})`}>{Ln('M0 0 L0 7', 0.9, 'b', 1.2)}<circle cx={0} cy={7.6} r={0.9} fill="#b98a7a" /></g>;
  if ((pose === 'write' || pose === 'study') && side === 'r') return <g transform={`translate(${-0.3 * u} ${2 * u}) rotate(40)`}>{Ln('M0 -4 L0 4', 0.9, 'p', 1.3)}</g>;
  if (pose === 'cook' && side === 'r') {
    return (
      <g transform={`translate(0 ${2.2 * u}) rotate(-80)`}>
        {Ln('M0 0 L0 5', 1, 'h', 1.6)}
        {F(sm([[-5.4, 5, 1], [5.4, 5, 1], [4.6, 9, 1], [-4.6, 9, 1]]), '#5d625f', { sw: 1 })}
      </g>
    );
  }
  return null;
}

function ArmsFront({ L, P, pose, dy, motion, snack }: { L: Look; P: PoseDef; pose: Pose; dy: number; motion: boolean; snack: 'cookie' | 'mug' }) {
  const centre: ReactNode[] = [];
  const shY = SHY + dy;
  if (pose === 'read' || pose === 'study' || pose === 'write') {
    const y = pose === 'read' ? shY + 0.6 * H : shY + 0.84 * H;
    centre.push(
      <g key="book" transform={`translate(0 ${y})`}>
        {F(sm([[-0.36 * H, -0.02 * H, 1], [0, 0.03 * H, 1], [0.36 * H, -0.02 * H, 1], [0.36 * H, 0.3 * H, 1], [0, 0.34 * H, 1], [-0.36 * H, 0.3 * H, 1]]), '#f3ede1')}
        {Ln(`M0 ${0.03 * H} L0 ${0.34 * H}`, 0.6, 'sp')}
        {[0.1, 0.16, 0.22].map((t) => Ln(`M${-0.3 * H} ${t * H} L${-0.06 * H} ${(t + 0.01) * H} M${0.06 * H} ${(t + 0.01) * H} L${0.3 * H} ${t * H}`, 0.22, t, 0.6))}
        {pose === 'read' && motion && (
          <path d={`M0 ${0.03 * H} L${0.3 * H} ${-0.01 * H} L${0.3 * H} ${0.3 * H} L0 ${0.34 * H}Z`} fill="#f7f2e8" stroke={LINE} strokeWidth={0.8}>
            <animateTransform attributeName="transform" type="scale" values="1 1;1 1;-1 1;-1 1" keyTimes="0;0.8;0.95;1" dur="6s" repeatCount="indefinite" />
          </path>
        )}
      </g>,
    );
  }
  if (pose === 'sleep' || pose === 'relax') {
    const c = pose === 'relax' ? '#e7d9b4' : '#cfc7dc';
    centre.push(<g key="pillow">{F(sm([[-0.42 * H, shY + 0.34 * H], [0.42 * H, shY + 0.34 * H], [0.46 * H, shY + 0.72 * H], [-0.46 * H, shY + 0.72 * H]]), c)}{Ln(`M${-0.3 * H} ${shY + 0.4 * H} q${0.3 * H} ${0.06 * H} ${0.6 * H} 0`, 0.3)}</g>);
  }
  if (pose === 'cook') centre.push(<g key="bowl">{F(sm([[-0.3 * H, shY + 0.62 * H, 1], [0.3 * H, shY + 0.62 * H, 1], [0.2 * H, shY + 0.84 * H], [-0.2 * H, shY + 0.84 * H]]), '#e9dfd0')}</g>);
  if (pose === 'build') centre.push(<g key="plank">{F(sm([[-0.6 * H, shY + 0.6 * H, 1], [0.2 * H, shY + 0.6 * H, 1], [0.2 * H, shY + 0.72 * H, 1], [-0.6 * H, shY + 0.72 * H, 1]]), '#c9a27a')}</g>);
  if (pose === 'paint') centre.push(<g key="pal" transform={`translate(${-0.4 * H} ${shY + 0.56 * H})`}>{F(sm(bumpy(0, 0, 0.26 * H, 0.17 * H, 10, 0.02)), '#e8d6b2')}{['#9fb39a', '#aec7d4', '#e9b9a3', '#f3d889'].map((c, i) => <circle key={c} cx={(i - 1.5) * 0.11 * H} cy={-0.03 * H + (i % 2) * 0.05 * H} r={0.035 * H} fill={c} />)}</g>);
  const both = (
    <g>
      <ArmPair a={P.l} L={L} motion={motion} side="l" hold={<Held pose={pose} side="l" snack={snack} />} />
      <ArmPair a={P.r} L={L} motion={motion} side="r" hold={<Held pose={pose} side="r" snack={snack} />} />
    </g>
  );
  // arms holding things in front draw over the prop's far edge; the prop sits between the hands
  // pillows are hugged (arms over them); books and notebooks are held up in front of the forearms
  const inFront = pose === 'sleep' || pose === 'relax';
  const overArms = pose === 'read' || pose === 'study' || pose === 'write';
  return (
    <g transform={`translate(0 ${dy})`}>
      <g transform={`translate(0 ${-dy})`}>{inFront || overArms ? null : centre}</g>
      {inFront ? (
        <>
          <g transform={`translate(0 ${-dy})`}>{centre}</g>
          {both}
        </>
      ) : overArms ? (
        <>
          {both}
          <g transform={`translate(0 ${-dy})`}>{centre}</g>
        </>
      ) : (
        both
      )}
    </g>
  );
}

/* ───────── legs ───────── */

/** Front-view shoe at ankle x, sole on y = 0; toes turn out a touch. */
function Shoe({ kind, c, x, back = false }: { kind: ShoeKind; c: string; x: number; back?: boolean }) {
  const s = Math.sign(x) || 1;
  const t = s * 0.35;
  const body = sm([[x - 3.9 + t, -0.15, 1], [x - 4.15 + t, -2.4], [x - 2.7, -4.7], [x + 2.7, -4.7], [x + 4.15 + t, -2.4], [x + 3.9 + t, -0.15, 1]]);
  const sole = sm([[x - 4.0 + t, -1.5, 1], [x + 4.0 + t, -1.5, 1], [x + 3.9 + t, -0.15, 1], [x - 3.9 + t, -0.15, 1]]);
  return (
    <g>
      {kind === 'boots' && F(sm([[x - 3.3, -9.5, 1], [x + 3.3, -9.5, 1], [x + 3.6, -3.5, 1], [x - 3.6, -3.5, 1]]), c)}
      {F(body, c)}
      {kind === 'sneakers' && F(sole, mix(c, '#ffffff', 0.5), { sw: 0.9 })}
      {kind === 'sneakers' && !back && Ln(`M${x - 1.4} -4.1 l2.8 0 M${x - 1.2} -3.1 l2.4 0`, 0.45, 'lace', 0.7)}
      {(kind === 'loafers' || kind === 'boots') && F(sole, dark(c, 0.25), { sw: 0.9 })}
      {kind === 'loafers' && !back && Ln(`M${x - 2.2} -3.6 q2.2 1 4.4 0`, 0.5, 'vamp', 0.7)}
      {kind === 'maryjanes' && !back && Ln(`M${x - 3.2} -3.4 L${x + 3.2} -3.4`, 0.9, 'strap', 1.1)}
      {kind === 'slippers' && Ln(`M${x - 3} -3.6 q3 -1.4 6 0`, 0.4, 'fl', 0.7)}
      {!back && <path d={`M${x - 2.4} -4 q1.4 -0.7 2.6 -0.6`} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={0.8} fill="none" strokeLinecap="round" />}
    </g>
  );
}

const ANK = 5.3; // ankle x when standing

/** One trouser leg (front view), s = −1 left / +1 right. */
function trouserLeg(s: number, hemO: number, hemI: number, hemY: number) {
  return sm([[0, HIPY - 1, 1], [s * 9.7, HIPY - 1, 1], [s * 10.2, HIPY + 6], [s * 9.3, -27], [s * 8.5, -16], [s * hemO, hemY, 1], [s * hemI, hemY, 1], [s * 1.8, -16], [s * 1.1, -29], [0, -34.5, 1]]);
}
function skinLeg(s: number, top: number) {
  const x = s * ANK;
  return sm([[x - 3.1, top, 1], [x + 3.1, top, 1], [x + 2.5, -16], [x + 2.0, -4.2, 1], [x - 2.0, -4.2, 1], [x - 2.4, -16]]);
}

function LegsFront({ L, sitting, walking, back = false }: { L: Look; sitting: boolean; walking: boolean; back?: boolean }) {
  const shoeC = back ? dark(L.shoeC, 0.08) : L.shoeC;
  const bc = back ? dark(L.bottomC, 0.04) : L.bottomC;
  const skin = back ? dark(L.skin, 0.05) : L.skin;
  const skirtish = L.bottom === 'skirt' || L.bottom === 'dress';
  const parts: ReactNode[] = [];
  if (sitting) {
    // hips on the seat, thighs coming toward us (the lap), shins hanging to the floor
    const W0 = HIPY + SIT_DY;
    const kx = 5.4;
    const shoes = [<Shoe key="sl" kind={L.shoe} c={shoeC} x={-kx - 0.2} back={back} />, <Shoe key="sr" kind={L.shoe} c={shoeC} x={kx + 0.2} back={back} />];
    if (skirtish) {
      for (const s of [-1, 1]) parts.push(F(sm([[s * kx - 2.5, -13, 1], [s * kx + 2.5, -13, 1], [s * kx + 2.0, -4.2, 1], [s * kx - 2.0, -4.2, 1]]), skin, { k: `sk${s}` }));
      parts.push(...shoes);
      parts.push(F(sm([[-10, W0 - 1, 1], [10, W0 - 1, 1], [11.4, W0 + 5], [12.6, -8.4, 1], [6, -7.6], [0, -8.2], [-6, -7.6], [-12.6, -8.4, 1], [-11.4, W0 + 5]]), bc, { k: 'skirt' }));
      parts.push(Sh(sm([[-11.8, -12.4], [0, -13.2], [11.8, -12.4], [12.6, -8.4, 1], [6, -7.6], [0, -8.2], [-6, -7.6], [-12.6, -8.4, 1]]), 0.9, 'ks'));
      parts.push(Ln(sm([[-5, W0 + 4], [-6, -9]], false), 0.28, 'f1'), Ln(sm([[0.5, W0 + 6], [0, -8.6]], false), 0.28, 'f2'), Ln(sm([[5.4, W0 + 4], [6.2, -9]], false), 0.28, 'f3'));
      return <g>{parts}</g>;
    }
    const shorts = L.bottom === 'shorts';
    const wide = L.bottom === 'wide' || L.bottom === 'pajamas' ? 1.1 : 0;
    for (const s of [-1, 1]) {
      const x = s * kx;
      if (shorts) parts.push(F(sm([[x - 2.7, -13.6, 1], [x + 2.7, -13.6, 1], [x + 2.1, -4.2, 1], [x - 2.1, -4.2, 1]]), skin, { k: `sh${s}` }));
      else {
        parts.push(F(sm([[x - 3.5, -14.6, 1], [x + 3.5, -14.6, 1], [x + 3.4 + wide, -4.0, 1], [x - 3.4 - wide, -4.0, 1]]), bc, { k: `shin${s}` }));
        parts.push(Sh(sm([[x + 1.2, -14, 1], [x + 3.5, -14, 1], [x + 3.4 + wide, -4.2, 1], [x + 1.4, -4.2, 1]]), 0.9, `ss${s}`));
      }
    }
    parts.push(...shoes);
    if (!shorts) for (const s of [-1, 1]) parts.push(Ln(`M${s * kx - 3.3 - wide} -5.6 L${s * kx + 3.3 + wide} -5.6`, 0.3, `hb${s}`, 0.7));
    const lapBottom = shorts ? -15.2 : -12.2;
    parts.push(F(sm([[-10.2, W0 - 1.2, 1], [10.2, W0 - 1.2, 1], [11.2, W0 + 3.4], [10.4, lapBottom - 1.2], [7.6, lapBottom + 0.2], [3.4, lapBottom], [0.8, lapBottom - 1.2], [0, lapBottom - 1.8, 1], [-0.8, lapBottom - 1.2], [-3.4, lapBottom], [-7.6, lapBottom + 0.2], [-10.4, lapBottom - 1.2], [-11.2, W0 + 3.4]]), bc, { k: 'lap' }));
    parts.push(Sh(sm([[-10.8, lapBottom - 3.4], [-5.4, lapBottom - 2.4], [0, lapBottom - 3.4], [5.4, lapBottom - 2.4], [10.8, lapBottom - 3.4], [10.4, lapBottom - 1.2], [7.6, lapBottom + 0.2], [3.4, lapBottom], [0.8, lapBottom - 1.2], [0, lapBottom - 1.8, 1], [-0.8, lapBottom - 1.2], [-3.4, lapBottom], [-7.6, lapBottom + 0.2], [-10.4, lapBottom - 1.2]]), 1, 'lps'));
    parts.push(Ln(`M0 ${W0 + 1} L0 ${lapBottom - 1.8}`, 0.4, 'crease'));
    return <g>{parts}</g>;
  }

  const shoes = (s: number) => <Shoe key={`shoe${s}`} kind={L.shoe} c={shoeC} x={s * ANK} back={back} />;
  const lift = (s: number, child: ReactNode) => (
    <g key={`lg${s}`}>
      {walking && <Move v={s < 0 ? ['0 0', '0 -1.8', '0 0', '0 0', '0 0'] : ['0 0', '0 0', '0 0', '0 -1.8', '0 0']} kt={[0, 0.25, 0.5, 0.75, 1]} dur={1.05} />}
      {child}
    </g>
  );

  if (skirtish) {
    const hem = L.bottom === 'dress' ? -10 : -9;
    for (const s of [-1, 1]) parts.push(lift(s, <>{F(skinLeg(s, hem - 3), skin)}{shoes(s)}</>));
    const top = L.bottom === 'dress' ? HIPY - 3.5 : HIPY - 1.5;
    parts.push(
      <g key="skirt">
        {walking && <Rot v={[0, 1.6, 0, -1.6, 0]} dur={1.05} />}
        {F(sm([[-9.5, top, 1], [9.5, top, 1], [10.6, HIPY + 6], [13.4, hem, 1], [6.4, hem + 0.7], [0, hem + 0.2], [-6.4, hem + 0.7], [-13.4, hem, 1], [-10.6, HIPY + 6]]), bc)}
        {Sh(sm([[3.6, top + 1, 1], [9.5, top, 1], [10.6, HIPY + 6], [13.4, hem, 1], [6.4, hem + 0.7], [5.2, HIPY + 14]]), 1)}
        {Ln(sm([[-4.2, HIPY + 6], [-6.4, hem + 0.5]], false), 0.28, 'f1')}
        {Ln(sm([[1, HIPY + 8], [0.6, hem]], false), 0.28, 'f2')}
        {Ln(sm([[5.4, HIPY + 6], [7.4, hem + 0.4]], false), 0.28, 'f3')}
        {L.bottom === 'dress' ? Ln(sm([[-9.5, top + 0.4], [0, top + 1], [9.5, top + 0.4]], false), 0.45, 'waist') : Ln(sm([[-9.5, top + 2.2], [0, top + 2.6], [9.5, top + 2.2]], false), 0.4, 'band')}
      </g>,
    );
    return <g>{parts}</g>;
  }

  const shorts = L.bottom === 'shorts';
  const wide = L.bottom === 'wide' || L.bottom === 'pajamas';
  const cargo = L.bottom === 'cargo';
  for (const s of [-1, 1]) {
    const hemO = wide ? 10.4 : cargo ? 9.0 : 8.4;
    const hemI = wide ? 0.9 : cargo ? 1.3 : 1.8;
    const hemY = shorts ? -27 : -3.9;
    parts.push(
      lift(
        s,
        <>
          {shorts && F(skinLeg(s, -30), skin)}
          {shoes(s)}
          {F(trouserLeg(s, shorts ? 9.4 : hemO, shorts ? 1.0 : hemI, hemY), bc)}
          {Sh(
            s > 0
              ? sm([[6.6, HIPY, 1], [9.7, HIPY - 1, 1], [10.2, HIPY + 6], [9.3, -27], [8.5, -16], [shorts ? 9.4 : hemO, hemY, 1], [shorts ? 6.4 : hemO - 3, hemY, 1], [6, -16], [6.4, -27]])
              : sm([[-1.1, -29], [-1.8, -16], [-(shorts ? 1 : hemI), hemY, 1], [-(shorts ? 3.6 : hemI + 2.6), hemY, 1], [-4.4, -16], [-3.9, -29], [-3.2, -33]]),
            0.85,
          )}
          {!shorts && Ln(sm([[s * 5.4, -21], [s * 5.2, -17.6]], false), 0.25, 'knee', 0.8)}
          {!shorts && Ln(`M${s * hemI} ${hemY - 1.6} L${s * hemO} ${hemY - 1.6}`, wide ? 0 : 0.28, 'hem', 0.7)}
          {cargo && F(sm([[s * 6, -28, 1], [s * 9.4, -28, 1], [s * 9.2, -22, 1], [s * 6.2, -22, 1]]), bc, { sw: 0.8 })}
          {cargo && Ln(`M${s * 6} -26.4 L${s * 9.4} -26.4`, 0.4, 'flap', 0.7)}
          {L.bottom === 'pajamas' && Ln(sm([[s * 9.9, HIPY + 4], [s * 9.4, -18], [s * 10.2, -4.6]], false), 0.35, 'pipe', 0.7)}
        </>,
      ),
    );
  }
  // waistband and fly, over both legs
  parts.push(Ln(`M-9.7 ${HIPY + 1.6} L9.7 ${HIPY + 1.6}`, 0.35, 'wb', 0.8));
  if (!shorts) parts.push(Ln(sm([[0.4, HIPY + 1.6], [0.6, -36.5], [-0.6, -34.8]], false), 0.35, 'fly', 0.7));
  return <g>{parts}</g>;
}

/* ───────── bags ───────── */

function BackpackBehind({ L }: { L: Look }) {
  return F(sm([[-9.4, SHY + 3], [-8.4, SHY - 1.8], [-4, SHY - 3], [4, SHY - 3], [8.4, SHY - 1.8], [9.4, SHY + 3], [10.6, SHY + 20, 1], [-10.6, SHY + 20, 1]]), L.bagC);
}
function BagStraps({ L }: { L: Look }) {
  if (L.bag === 'backpack') {
    return (
      <g>
        {[-1, 1].map((s) => F(sm([[s * 4.4, SHY - 0.1, 1], [s * 6.9, SHY + 0.4, 1], [s * 7.9, SHY + 16, 1], [s * 5.7, SHY + 16, 1]]), dark(L.bagC, 0.06), { k: s, sw: 1 }))}
      </g>
    );
  }
  if (L.bag === 'satchel') return Ln(sm([[-6.2, SHY + 0.4], [1.5, SHY + 10], [8.4, HIPY - 3]], false), 0.95, 'sat', 1.9);
  if (L.bag === 'tote') return <g>{Ln(sm([[-6.2, SHY + 0.4], [-8.8, SHY + 10], [-10.6, HIPY - 4]], false), 0.95, 'tote', 1.6)}</g>;
  return null;
}
function BagFront({ L, sitting }: { L: Look; sitting: boolean }) {
  if (sitting) return null;
  if (L.bag === 'tote') {
    return (
      <g>
        {F(sm([[-8.4, HIPY - 4.4, 1], [-16.2, HIPY - 4.4, 1], [-17.2, HIPY + 10.6, 1], [-7.6, HIPY + 10.6, 1]]), L.bagC)}
        {Sh(sm([[-11, HIPY - 4.4, 1], [-8.4, HIPY - 4.4, 1], [-7.6, HIPY + 10.6, 1], [-10.4, HIPY + 10.6, 1]]), 0.8)}
        {Ln(sm([[-14, HIPY + 1.4], [-10.6, HIPY + 1.4]], false), 0.35)}
      </g>
    );
  }
  if (L.bag === 'satchel') {
    return (
      <g>
        {F(sm([[5.6, HIPY - 4.6, 1], [13.6, HIPY - 4.6, 1], [13.6, HIPY + 3.8, 1], [5.6, HIPY + 3.8, 1]]), L.bagC)}
        {F(sm([[5.6, HIPY - 4.6, 1], [13.6, HIPY - 4.6, 1], [13.6, HIPY - 0.6, 1], [9.6, HIPY + 0.4, 1], [5.6, HIPY - 0.6, 1]]), dark(L.bagC, 0.06), { sw: 1 })}
        <circle cx={9.6} cy={HIPY - 0.2} r={0.55} fill="#c9a46a" />
      </g>
    );
  }
  return null;
}

/* ───────── props on the ground & effects ───────── */

function GroundProp({ pose }: { pose: Pose }) {
  if (pose === 'garden') {
    return (
      <g transform="translate(33 0)">
        {F('M-6 -8 H6 L4.6 0 H-4.6Z', '#c98e6e')}
        {F('M-7 -9.6 H7 V-7.4 H-7Z', '#d69c7c')}
        {Ln('M0 -9 v-6', 0.8, 's', 1.2)}
        {F(sm([[0, -14], [-4, -17], [-1, -18]]), '#8fa684', { sw: 0.9 })}
        {F(sm([[0, -14.6], [4, -18], [1, -19]]), '#8fa684', { sw: 0.9 })}
      </g>
    );
  }
  if (pose === 'paint') {
    return (
      <g transform="translate(36 0)">
        {Ln('M-9 0 L-3 -40 M9 0 L3 -40 M0 -3 L0 -34', 0.9, 'e', 1.6)}
        {F('M-11 -38 H11 V-19 H-11Z', '#f6f1e6')}
        <path d="M-8 -26 q5 -6 9 -2 q3 4 6 -2" stroke="#9fb39a" strokeWidth={2} fill="none" strokeLinecap="round" />
        <circle cx={4} cy={-32} r={2.4} fill="#e9c98a" />
        {Ln('M-11 -19 H11', 0.9, 'l', 1.8)}
      </g>
    );
  }
  return null;
}

function Effects({ pose, motion }: { pose: Pose; motion: boolean }) {
  if (pose === 'sleep') {
    return (
      <g fill="none" stroke="#8c8a9c" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
        <path d="M18 -94 h5 l-5 6 h5" />
        <path d="M26 -104 h3.6 l-3.6 4.4 h3.6">{motion && <animate attributeName="opacity" values="0;1;0" dur="3s" repeatCount="indefinite" />}</path>
      </g>
    );
  }
  if (pose === 'cheer' || pose === 'proud') {
    const star = (x: number, y: number, s: number, d: number) => (
      <path key={`${x}`} d={`M${x} ${y - s} C${x + s * 0.15} ${y - s * 0.15} ${x + s * 0.15} ${y - s * 0.15} ${x + s} ${y} C${x + s * 0.15} ${y + s * 0.15} ${x + s * 0.15} ${y + s * 0.15} ${x} ${y + s} C${x - s * 0.15} ${y + s * 0.15} ${x - s * 0.15} ${y + s * 0.15} ${x - s} ${y} C${x - s * 0.15} ${y - s * 0.15} ${x - s * 0.15} ${y - s * 0.15} ${x} ${y - s}Z`} fill="#e9cf86">
        {motion && <animate attributeName="opacity" values="0.2;1;0.2" dur="2s" begin={`${d}s`} repeatCount="indefinite" />}
      </path>
    );
    return <g>{[star(-30, -92, 3.2, 0), star(31, -100, 2.6, -0.7), star(-22, -110, 2, -1.3)]}</g>;
  }
  if (pose === 'play') {
    return (
      <path d="M30 -52 c-1.6 -2.2 -4.4 -0.6 -2.6 1.6 l2.6 2.4 2.6 -2.4 c1.8 -2.2 -1 -3.8 -2.6 -1.6z" fill="#d9a49a" stroke={LINE} strokeWidth={0.6}>
        {motion && <animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 -6" keyTimes="0;0.8;1" dur="2.2s" repeatCount="indefinite" />}
        {motion && <animate attributeName="opacity" values="0;1;0" dur="2.2s" repeatCount="indefinite" />}
      </path>
    );
  }
  return null;
}

/* ═════════════════════════ back view ═════════════════════════ */

function Back({ L, P, pose, sitting, motion }: { L: Look; P: PoseDef; pose: Pose; sitting: boolean; motion: boolean }) {
  const dy = sitting ? SIT_DY : 0;
  const reach = sitting && pose !== 'sit' && pose !== 'relax';
  const hem = sitting ? HIPY + 2 : topHem(L.outfit);
  const tilt = -P.tilt * 0.6;
  const arms = reach ? (
    <g transform={`translate(0 ${dy})`}>
      <ArmPair a={{ a1: 16, a2: 16, u: 0.82 }} L={L} motion={false} side="l" noHand />
      <ArmPair a={{ a1: 16, a2: 16, u: 0.82 }} L={L} motion={false} side="r" noHand />
    </g>
  ) : (
    <g transform={`translate(0 ${dy})`}>
      <ArmPair a={P.r} L={L} motion={motion} side="l" />
      <ArmPair a={P.l} L={L} motion={motion} side="r" />
    </g>
  );
  return (
    <g>
      <ellipse cx={0} cy={0.4} rx={0.6 * H} ry={1.9} fill={SHADE_C} opacity={0.14} />
      {sitting ? (
        <g>
          <Shoe kind={L.shoe} c={dark(L.shoeC, 0.1)} x={-5.6} back />
          <Shoe kind={L.shoe} c={dark(L.shoeC, 0.1)} x={5.6} back />
        </g>
      ) : (
        <LegsFront L={L} sitting={false} walking={pose === 'walk' && motion} back />
      )}
      <g>
        {motion && <Move v={['0 0', '0 -0.5', '0 0']} dur={4} />}
        <g transform={`translate(0 ${dy})`}>
          <Neck L={L} back />
          {F(sm(torsoPts(hem, 0, -0.6)), dark(L.outfit === 'overalls' ? L.inner : L.top, 0.03))}
          {Sh(sm([[5.6, SHY + 7], [10.7, SHY + 5.6], [10.2, SHY + 10.8], [9.4, SHY + 17.2], [9.8, hem - 2.6], [10, hem - 0.4, 1], [6.4, hem - 0.4, 1], [6.2, SHY + 15]]), 0.9)}
          {Ln(sm([[-5.4, SHY + 6], [0, SHY + 7.6], [5.4, SHY + 6]], false), 0.22, 'yoke')}
          {L.outfit === 'hoodie' && F(sm([[-7.2, SHY - 1.4], [-3.4, SHY - 3.6], [3.4, SHY - 3.6], [7.2, SHY - 1.4], [6.4, SHY + 7], [0, SHY + 10.6], [-6.4, SHY + 7]]), dark(L.top, 0.1))}
          {L.outfit === 'overalls' && F(sm([[-7.4, SHY + 0.8, 1], [-5.4, SHY + 0.4, 1], [6.2, SHY + 13, 1], [4.4, SHY + 14.4, 1]]), L.bottomC, { sw: 1 })}
          {L.outfit === 'overalls' && F(sm([[7.4, SHY + 0.8, 1], [5.4, SHY + 0.4, 1], [-6.2, SHY + 13, 1], [-4.4, SHY + 14.4, 1]]), L.bottomC, { sw: 1 })}
          {L.outfit === 'varsity' && <text x={-5.6} y={SHY + 13} fontSize={7.4} fontFamily="Georgia, serif" fontWeight={700} fill={L.inner} stroke={LINE} strokeWidth={0.4}>SL</text>}
          {!sitting && L.outfit !== 'dress' && Ln(sm([[-9.8, hem - 2.6], [0, hem - 2.2], [9.8, hem - 2.6]], false), 0.4, 'hemb')}
          {L.bag === 'backpack' && (
            <g>
              {F(sm([[-8.6, SHY + 1.4], [-5, SHY - 1.6], [5, SHY - 1.6], [8.6, SHY + 1.4], [9.6, SHY + 21, 1], [-9.6, SHY + 21, 1]]), L.bagC)}
              {F(sm([[-6.6, SHY + 11, 1], [6.6, SHY + 11, 1], [7, SHY + 19, 1], [-7, SHY + 19, 1]]), dark(L.bagC, 0.06), { sw: 1 })}
              {Ln(`M-6.6 ${SHY + 13} L6.6 ${SHY + 13}`, 0.35)}
            </g>
          )}
          {L.bag === 'tote' && Ln(sm([[6.2, SHY + 0.4], [8.8, SHY + 10], [10.6, HIPY - 4]], false), 0.95, 'tb', 1.6)}
        </g>
        {arms}
        <g transform={`translate(0 ${dy})`}>
          <g transform={`rotate(${tilt} 0 ${CHIN})`}>
            {L.hair !== 'hijab' && [-1, 1].map((s) => F(sm([[s * W * 0.96, Y0 + 0.5 * H], [s * (W + 0.07 * H), Y0 + 0.5 * H], [s * (W + 0.07 * H), Y0 + 0.66 * H], [s * W * 0.94, Y0 + 0.68 * H]]), L.skin, { k: s }))}
            {F(HEAD, L.skin)}
            <HairBackView L={L} />
            {L.acc === 'headphones' && F(sm([[hx(-1) - 0.1 * H, hy(0.5), 1], [hx(-1) - 0.06 * H, hy(0.02)], [0, hy(-0.14)], [hx(1) + 0.06 * H, hy(0.02)], [hx(1) + 0.1 * H, hy(0.5), 1], [hx(1) + 0.04 * H, hy(0.5), 1], [hx(1), hy(0.06)], [0, hy(-0.08)], [hx(-1), hy(0.06)], [hx(-1) - 0.04 * H, hy(0.5), 1]]), '#3a3f3c')}
            {L.hat !== 'none' && <HatFront hat={L.hat} c={dark(L.hatC, 0.05)} />}
          </g>
        </g>
        {L.bag === 'tote' && !sitting && <g transform="scale(-1 1)"><BagFront L={L} sitting={false} /></g>}
      </g>
    </g>
  );
}

function HairBackView({ L }: { L: Look }) {
  const c = L.hairC;
  const crown = F(sm([[hx(-1.06), hy(0.72)], [hx(-1.04), hy(0.1)], [0, hy(-0.07)], [hx(1.04), hy(0.1)], [hx(1.06), hy(0.72)], [hx(0.6), hy(0.86)], [0, hy(0.8)], [hx(-0.6), hy(0.86)]]), c, { k: 'crown' });
  switch (L.hair) {
    case 'hijab':
      return F(sm([[hx(-1.1), hy(0.5)], [hx(-1.04), hy(0)], [0, hy(-0.1)], [hx(1.04), hy(0)], [hx(1.1), hy(0.5)], [hx(1.2), hy(1.05)], [SW + 0.4, SHY + 12], [0, SHY + 18], [-SW - 0.4, SHY + 12], [hx(-1.2), hy(1.05)]]), c);
    case 'long':
    case 'wavy':
    case 'bob':
    case 'curly':
    case 'puffs':
    case 'buns':
    case 'pony':
    case 'braids':
      return (
        <g>
          <HairBack L={{ ...L, hairC: mix(c, '#000000', 0.02) }} />
          {crown}
          {L.hair === 'pony' && F(sm([[hx(-0.2), hy(0.5)], [hx(0.2), hy(0.5)], [hx(0.24), hy(1.5)], [0, hy(1.7)], [hx(-0.24), hy(1.5)]]), c, { k: 'pt' })}
          {L.hair === 'braids' && [-1, 1].map((s) => <g key={s}>{[0, 1, 2, 3].map((i) => F(sm(bumpy(s * 0.3 * W, hy(0.95 + i * 0.22), 0.1 * H, 0.13 * H, 8, 0.05)), c, { k: `${s}${i}`, sw: 1.1 }))}</g>)}
          {(L.hair === 'long' || L.hair === 'wavy') && Ln(sm([[0, hy(0.1)], [0, hy(0.8)]], false), 0.3, 'part')}
        </g>
      );
    default:
      return crown;
  }
}

/* ═════════════════════════ side view (walking) ═════════════════════════
 * A real walk cycle, not a bounce: contact → down → passing → up. The thigh
 * swings from the hip, the knee folds on the passing position, the foot rolls
 * heel → toe and peels off the ground, and the hips dip on each contact. The
 * arms counter-swing with a soft elbow. Far limbs run half a cycle behind. */

const WALK = 1.05;
const WK = [0, 0.25, 0.5, 0.62, 0.75, 0.88, 1];
const W_THIGH = [-22, -6, 18, 12, -8, -24, -22];
const W_KNEE = [3, 10, 12, 48, 40, 8, 3];
const W_FOOT = [4, -4, -5, -50, -32, 11, 4];
const S_THIGH = 18.4;
const S_SHIN = 17.6;

function SideLeg({ L, pass, near, motion }: { L: Look; pass: 'line' | 'fill'; near: boolean; motion: boolean }) {
  const line = pass === 'line';
  const tone = near ? 0 : 0.1;
  const trousers = L.bottom !== 'skirt' && L.bottom !== 'dress' && L.bottom !== 'shorts';
  const col = dark(trousers ? L.bottomC : L.skin, tone);
  const wide = L.bottom === 'wide' || L.bottom === 'pajamas';
  const tw = trousers ? 7.6 : 3.9;
  const sw = trousers ? (wide ? 8.2 : 6.6) : 3.3;
  const begin = near ? 0 : -WALK / 2;
  const still = !motion;
  return (
    <g transform={`translate(0 ${HIPY + 3}) rotate(${still ? (near ? -8 : 10) : 0})`}>
      {motion && <Rot v={W_THIGH} kt={WK} dur={WALK} begin={begin} />}
      {limb(S_THIGH, tw, col, line, 't')}
      {!line && L.bottom === 'shorts' && (
        <>
          <path d="M0 0 L0 8" stroke={LINE} strokeWidth={8.4 + 2 * LW} strokeLinecap="round" />
          <path d="M0 0 L0 8" stroke={dark(L.bottomC, tone)} strokeWidth={8.4} strokeLinecap="round" />
        </>
      )}
      <g transform={`translate(0 ${S_THIGH}) rotate(${still ? (near ? 4 : 6) : 0})`}>
        {motion && <Rot v={W_KNEE} kt={WK} dur={WALK} begin={begin} />}
        {limb(S_SHIN, sw, col, line, 's')}
        {!line && trousers && Ln(`M${-sw / 2} ${S_SHIN - 1.4} L${sw / 2} ${S_SHIN - 1.4}`, 0.3, 'h', 0.7)}
        {!line && (
          <g transform={`translate(0 ${S_SHIN}) rotate(${still ? (near ? 4 : -16) : 0})`}>
            {motion && <Rot v={W_FOOT} kt={WK} dur={WALK} begin={begin} />}
            <SideShoe kind={L.shoe} c={dark(L.shoeC, tone)} />
          </g>
        )}
      </g>
    </g>
  );
}

function SideShoe({ kind, c }: { kind: ShoeKind; c: string }) {
  const d = sm([[-2.9, -1.6], [-3.0, 2.4], [-1.8, 4.0, 1], [6.4, 4.0, 1], [7.4, 2.8], [6.2, 1.0], [2.6, -0.6], [0.6, -2.0]]);
  return (
    <g>
      {kind === 'boots' && F(sm([[-3, -6.4, 1], [2.6, -6.4, 1], [2.8, 0, 1], [-3, 0, 1]]), c)}
      {F(d, c)}
      {kind === 'sneakers' && F(sm([[-3.0, 2.6, 1], [7.3, 2.6, 1], [6.6, 4.0, 1], [-1.8, 4.0, 1]]), mix(c, '#ffffff', 0.5), { sw: 0.9 })}
      {(kind === 'loafers' || kind === 'boots') && F(sm([[-3.0, 3.0, 1], [7.0, 3.0, 1], [6.6, 4.0, 1], [-1.8, 4.0, 1]]), dark(c, 0.25), { sw: 0.9 })}
      {kind === 'maryjanes' && Ln('M1.2 -0.6 L2.4 2.2', 0.9, 'strap', 1.1)}
    </g>
  );
}

function SideArm({ L, pass, near, motion }: { L: Look; pass: 'line' | 'fill'; near: boolean; motion: boolean }) {
  const line = pass === 'line';
  const tone = near ? 0 : 0.1;
  const short = L.outfit === 'tee';
  const sleeve = dark(L.outfit === 'varsity' || L.outfit === 'overalls' ? L.inner : L.top, tone);
  const col = short ? dark(L.skin, tone) : sleeve;
  const w = short ? SKW : AW * 0.96;
  const begin = near ? 0 : -WALK / 2;
  return (
    <g transform={`translate(-0.4 ${SHY + 4.6}) rotate(${motion ? 0 : near ? 6 : -6})`}>
      {motion && <Rot v={[16, 0, -16, 0, 16]} dur={WALK} begin={begin} />}
      {limb(UPPER, w, col, line, 'u')}
      {!line && short && F(sm([[-3.2, 0.4], [-2.2, -2.6], [0, -3.3], [2.2, -2.6], [3.2, 0.4], [3.5, UPPER * 0.5, 1], [-3.5, UPPER * 0.5, 1]]), dark(L.top, tone), { k: 'sl' })}
      <g transform={`translate(0 ${UPPER}) rotate(${motion ? 0 : -14})`}>
        {motion && <Rot v={[-10, -18, -30, -18, -10]} dur={WALK} begin={begin} />}
        {limb(FORE, w * 0.93, col, line, 'f')}
        {!line && (
          <g transform={`translate(0 ${FORE + (short ? 0.4 : 1.1)})`}>
            <Hand skin={dark(L.skin, tone)} rot={-8} />
          </g>
        )}
        {!line && !short && F(sm([[-w * 0.47 - 0.35, FORE - 1.6, 1], [w * 0.47 + 0.35, FORE - 1.6, 1], [w * 0.47 + 0.45, FORE + 1.3, 1], [-w * 0.47 - 0.45, FORE + 1.3, 1]]), dark(sleeve, 0.05), { k: 'cuff', sw: 1 })}
      </g>
    </g>
  );
}

function Side({ L, motion, seed }: { L: Look; motion: boolean; seed: number }) {
  const D = W * 1.08;
  const hem = topHem(L.outfit);
  const skirtish = L.bottom === 'skirt' || L.bottom === 'dress';
  const skirtHem = L.bottom === 'dress' ? -10 : -9;
  const hairProfile: Record<string, P[]> = {
    messy: [[W * 0.9, Y0 + 0.36 * H, 1], [W * 0.98, Y0 + 0.16 * H], [0.1 * H, Y0 - 0.08 * H], [-D - 0.06 * H, Y0 + 0.12 * H], [-D - 0.04 * H, Y0 + 0.66 * H, 1], [-0.16 * H, Y0 + 0.5 * H, 1], [0.02 * H, Y0 + 0.38 * H, 1], [W * 0.5, Y0 + 0.42 * H, 1], [W * 0.6, Y0 + 0.3 * H, 1]],
    curtain: [[W * 0.9, Y0 + 0.44 * H, 1], [W * 0.96, Y0 + 0.16 * H], [0.1 * H, Y0 - 0.07 * H], [-D - 0.06 * H, Y0 + 0.14 * H], [-D - 0.04 * H, Y0 + 0.7 * H, 1], [-0.14 * H, Y0 + 0.5 * H], [W * 0.4, Y0 + 0.3 * H]],
    long: [[W * 0.92, Y0 + 0.4 * H, 1], [W * 0.98, Y0 + 0.16 * H], [0.1 * H, Y0 - 0.07 * H], [-D - 0.06 * H, Y0 + 0.16 * H], [-D - 0.04 * H, Y0 + 0.8 * H, 1], [-0.12 * H, Y0 + 0.6 * H], [W * 0.36, Y0 + 0.32 * H]],
    bob: [[W * 0.92, Y0 + 0.38 * H, 1], [W * 0.98, Y0 + 0.14 * H], [0.1 * H, Y0 - 0.08 * H], [-D - 0.1 * H, Y0 + 0.2 * H], [-D - 0.12 * H, Y0 + 0.9 * H], [-D * 0.3, Y0 + 1.02 * H, 1], [-0.06 * H, Y0 + 0.6 * H], [W * 0.36, Y0 + 0.32 * H]],
    curly: bumpy(-0.1 * H, Y0 + 0.36 * H, D + 0.12 * H, 0.52 * H, 18, 0.08, Math.PI * 0.85, Math.PI * 2.15),
    short: [[W * 0.86, Y0 + 0.34 * H, 1], [W * 0.92, Y0 + 0.14 * H], [0.06 * H, Y0 - 0.05 * H], [-D - 0.03 * H, Y0 + 0.16 * H], [-D, Y0 + 0.62 * H, 1], [-0.14 * H, Y0 + 0.44 * H], [W * 0.36, Y0 + 0.26 * H]],
  };
  const alias: Record<string, string> = { wavy: 'long', braids: 'long', pony: 'short', buns: 'short', puffs: 'curly' };
  const base = hairProfile[L.hair] ?? hairProfile[alias[L.hair] ?? 'short'] ?? hairProfile.short;
  const longBack = L.hair === 'long' || L.hair === 'wavy' || L.hair === 'braids';
  const torsoC = L.outfit === 'overalls' ? L.inner : L.top;
  // torso in profile: chest forward, a gentle S down the back
  const torso = sm([[2.4, SHY - 0.8, 1], [4.6, SHY + 2.4], [6.0, SHY + 8], [5.4, SHY + 16], [6.0, hem - 2], [6.2, hem, 1], [-6.0, hem, 1], [-5.8, hem - 2], [-5.4, SHY + 14], [-5.6, SHY + 5], [-4.4, SHY + 0.6], [-2.2, SHY - 1.2, 1]]);
  return (
    <g>
      <ellipse cx={1} cy={0.4} rx={0.56 * H} ry={1.9} fill={SHADE_C} opacity={0.14} />
      <g>
        {motion && <Move v={['0 1.4', '0 -0.4', '0 1.4', '0 -0.4', '0 1.4']} kt={[0, 0.25, 0.5, 0.75, 1]} dur={WALK} begin={-(seed % 7) / 100} />}
        {longBack && F(sm([[0.1 * H, Y0 + 0.02 * H], [-D, Y0 + 0.2 * H], [-D - 0.1 * H, Y0 + 0.9 * H], [-D + 0.04 * H, Y0 + (L.hair === 'wavy' ? 1.5 : 1.7) * H], [-D - 0.06 * H, Y0 + (L.hair === 'wavy' ? 1.9 : 2.05) * H], [-0.1 * H, Y0 + 1.9 * H, 1], [-0.06 * H, Y0 + 0.9 * H]]), dark(L.hairC, 0.06))}
        {L.hair === 'pony' && (
          <g>
            {motion && <Rot v={[0, 6, 0, 6, 0]} dur={WALK} />}
            {F(sm([[-D + 0.04 * H, Y0 + 0.2 * H], [-D - 0.32 * H, Y0 + 0.4 * H], [-D - 0.36 * H, Y0 + 1.1 * H], [-D - 0.1 * H, Y0 + 0.86 * H], [-D, Y0 + 0.44 * H]]), dark(L.hairC, 0.06))}
          </g>
        )}
        {L.hair === 'buns' && F(sm(bumpy(-D * 0.6, Y0 - 0.04 * H, 0.22 * H, 0.2 * H, 12, 0.06)), dark(L.hairC, 0.06))}
        {L.hair === 'puffs' && F(sm(bumpy(-D * 0.5, Y0 + 0.02 * H, 0.32 * H, 0.3 * H, 16, 0.07)), dark(L.hairC, 0.06))}
        {L.bag === 'backpack' && F(sm([[-4.6, SHY - 0.6], [-13, SHY + 1], [-14.2, SHY + 12], [-12.6, SHY + 22, 1], [-4.6, SHY + 22, 1]]), L.bagC)}
        <SideArm L={L} pass="line" near={false} motion={motion} />
        <SideArm L={L} pass="fill" near={false} motion={motion} />
        <SideLeg L={L} pass="line" near={false} motion={motion} />
        <SideLeg L={L} pass="fill" near={false} motion={motion} />
        <SideLeg L={L} pass="line" near motion={motion} />
        <SideLeg L={L} pass="fill" near motion={motion} />
        {skirtish ? (
          <g>
            {motion && <Rot v={[0, 2.4, 0, -2.4, 0]} dur={WALK} />}
            {F(sm([[-6, HIPY - 2, 1], [6.2, HIPY - 2, 1], [7.4, HIPY + 6], [10.4, skirtHem, 1], [0.6, skirtHem + 0.6], [-9.8, skirtHem, 1], [-7.2, HIPY + 6]]), L.bottomC)}
            {Sh(sm([[-6, HIPY - 2, 1], [-1.4, HIPY - 2, 1], [-2.6, skirtHem + 0.4, 1], [-9.8, skirtHem, 1], [-7.2, HIPY + 6]]), 0.9)}
            {Ln(sm([[1.6, HIPY + 6], [3.4, skirtHem + 0.4]], false), 0.28)}
          </g>
        ) : (
          L.bottom !== 'shorts' && F(sm([[-6.2, HIPY - 1.4, 1], [6.4, HIPY - 1.4, 1], [6.8, HIPY + 4], [4.4, HIPY + 8.6], [-3.6, HIPY + 8.8], [-6.8, HIPY + 4]]), L.bottomC)
        )}
        {L.bottom === 'shorts' && F(sm([[-6.2, HIPY - 1.4, 1], [6.4, HIPY - 1.4, 1], [6.8, HIPY + 4], [4.4, HIPY + 8.6], [-3.6, HIPY + 8.8], [-6.8, HIPY + 4]]), L.bottomC)}
        <g transform={`rotate(1.5 0 ${HIPY})`}>
          {F(sm([[-2.4, CHIN - 3.4, 1], [2.6, CHIN - 2.6, 1], [3.0, SHY + 1.6, 1], [-2.8, SHY + 1.6, 1]]), L.skin)}
          {L.outfit === 'hoodie' && F(sm([[-2.2, SHY - 1.6], [-7.2, SHY - 1], [-7.6, SHY + 4.6], [-3, SHY + 4]]), dark(L.top, 0.08))}
          {F(torso, torsoC)}
          {Sh(sm([[-5.6, SHY + 5], [-1.6, SHY + 6], [-1.2, hem - 0.4, 1], [-6, hem - 0.4, 1], [-5.8, hem - 2], [-5.4, SHY + 14]]), 0.9)}
          {L.outfit === 'overalls' && F(sm([[1.4, SHY + 9, 1], [6, SHY + 9, 1], [6.2, hem, 1], [-6, hem, 1], [-5.6, SHY + 11, 1]]), L.bottomC)}
          {(L.outfit === 'cardigan' || L.outfit === 'denim' || L.outfit === 'varsity') && F(sm([[2.4, SHY - 0.6, 1], [4.6, SHY + 2.4], [5.6, SHY + 8], [3.4, SHY + 8, 1], [1.8, SHY + 1, 1]]), L.inner, { sw: 1 })}
          {L.outfit !== 'dress' && Ln(sm([[-5.8, hem - 2.4], [6.0, hem - 2.2]], false), 0.38)}
        </g>
        {L.bag === 'backpack' && F(sm([[-1.2, SHY - 0.8, 1], [1.4, SHY - 0.4, 1], [-3.4, SHY + 16, 1], [-5.6, SHY + 15.6, 1]]), dark(L.bagC, 0.06), { sw: 1 })}
        {F(sm([[-D, Y0 + 0.46 * H], [-D * 0.78, Y0 + 0.1 * H], [0.05 * H, Y0], [W * 0.82, Y0 + 0.16 * H], [W * 0.98, Y0 + 0.44 * H], [W * 1.08, Y0 + 0.64 * H, 1], [W * 0.96, Y0 + 0.7 * H], [W * 0.98, Y0 + 0.8 * H], [W * 0.78, Y0 + 0.94 * H], [W * 0.3, CHIN], [-0.1 * H, Y0 + 0.88 * H], [-D * 0.7, Y0 + 0.8 * H]]), L.skin)}
        {Sh(sm([[-D * 0.7, Y0 + 0.62 * H], [-0.08 * H, Y0 + 0.74 * H], [W * 0.3, CHIN - 0.02 * H], [-0.1 * H, Y0 + 0.88 * H], [-D * 0.7, Y0 + 0.8 * H]]), 0.6)}
        {!['hijab', 'long', 'wavy', 'bob', 'braids', 'curly', 'puffs'].includes(L.hair) && F(sm([[-0.12 * H, Y0 + 0.5 * H], [0.02 * H, Y0 + 0.5 * H], [0.03 * H, Y0 + 0.68 * H], [-0.1 * H, Y0 + 0.7 * H]]), L.skin)}
        <ellipse cx={W * 0.58} cy={Y0 + 0.6 * H} rx={0.024 * H} ry={0.054 * H} fill={L.eyeC}>
          {motion && <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.1;1 1" keyTimes="0;0.94;0.96;1" dur="4.8s" additive="sum" repeatCount="indefinite" />}
        </ellipse>
        <path d={`M${W * 0.58 - 0.05 * H} ${Y0 + 0.47 * H} q${0.05 * H} ${-0.03 * H} ${0.1 * H} 0`} stroke={calmHair(mix(L.hairC, '#000000', 0.25))} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <path d={`M${W * 0.84} ${Y0 + 0.82 * H} q${0.03 * H} ${0.015 * H} ${0.06 * H} 0`} stroke={LINE} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        {L.hair === 'hijab'
          ? F(sm([[W * 0.86, Y0 + 0.26 * H], [0.1 * H, Y0 - 0.08 * H], [-D - 0.1 * H, Y0 + 0.14 * H], [-D - 0.14 * H, Y0 + 0.8 * H], [-8.4, SHY + 11], [6.4, SHY + 12], [7.4, SHY + 4], [W * 0.5, CHIN + 0.02 * H], [W * 0.5, Y0 + 0.9 * H], [W * 0.46, Y0 + 0.6 * H]]), L.hairC)
          : F(sm(base), L.hairC)}
        {L.glasses !== 'none' && <g fill="none" stroke="#4a3a30" strokeWidth={0.95}><path d={`M${W * 0.58 - 0.06 * H} ${Y0 + 0.51 * H} l${0.13 * H} 0 l0 ${0.17 * H} l${-0.13 * H} 0Z`} /><path d={`M${W * 0.58 - 0.06 * H} ${Y0 + 0.56 * H} L${-0.04 * H} ${Y0 + 0.56 * H}`} /></g>}
        {L.acc === 'headphones' && (
          <g>
            {Ln(sm([[-0.04 * H, Y0 + 0.5 * H], [-0.02 * H, Y0], [-0.04 * H, Y0 - 0.12 * H]], false), 1, 'hb', 2.4)}
            {F(sm([[-0.16 * H, Y0 + 0.44 * H], [0.06 * H, Y0 + 0.44 * H], [0.07 * H, Y0 + 0.74 * H], [-0.15 * H, Y0 + 0.76 * H]]), '#3a3f3c')}
          </g>
        )}
        {L.hat !== 'none' && <g transform={`translate(${-0.06 * H} 0)`}><HatFront hat={L.hat} c={L.hatC} /></g>}
        {L.bag === 'tote' && (
          <g>
            {Ln(sm([[0.6, SHY + 0.4], [-1.6, HIPY - 4]], false), 0.95, 'ts', 1.6)}
            {F(sm([[-6.4, HIPY - 4.4, 1], [2.4, HIPY - 4.4, 1], [3, HIPY + 10.4, 1], [-7, HIPY + 10.4, 1]]), L.bagC)}
          </g>
        )}
        <SideArm L={L} pass="line" near motion={motion} />
        <SideArm L={L} pass="fill" near motion={motion} />
      </g>
    </g>
  );
}

/* ═════════════════════════ portraits ═════════════════════════ */

export type AvatarFrame = 'full' | 'head' | 'face' | 'body' | 'feet';
const FRAMES: Record<AvatarFrame, string> = {
  full: '-24 -62 48 66',
  head: '-17 -64 34 34',
  face: '-12 -60.5 24 24',
  body: '-17 -45 34 40',
  feet: '-11 -10 22 12',
};
export function AvatarPortrait({ cfg, pose = 'stand', frame = 'full', className, title }: { cfg: AvatarConfig; pose?: Pose; frame?: AvatarFrame; className?: string; title?: string }) {
  return (
    <svg viewBox={FRAMES[frame]} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <Avatar cfg={cfg} pose={pose} />
    </svg>
  );
}

/** Lightness of a skin tone (scenes use it to pick contrasting outlines). */
export const skinIsDark = (skin: string) => lum(skin) < 0.45;
