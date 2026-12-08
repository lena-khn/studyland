/**
 * Cached geometry for every doll part. Built once per style and shared by all
 * dolls in a scene; colours live in materials, so changing a colour never
 * rebuilds geometry.
 */
import * as THREE from 'three';
import { HEAD, bodyLathe, faceShape, facePatch, faceStroke, hairCapGeometry, hairDrapeGeometry, headGeometry, limbGeometry, lumpGeometry, onHead, roundedBox, taper, taperedTube, type HairCut } from './geom';

const memo = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}

/* ── proportions (feet at y = 0) ── */
export const BODY = {
  neckY: 0.3,
  shoulderX: 0.094,
  shoulderY: 0.268,
  hipX: 0.047,
  hipY: 0.1,
  armLen: 0.118,
  legLen: 0.07,
};

/* ── face layout in face space ── */
export const FACE = {
  eyeU: 0.405,
  eyeV: -0.235,
  eyeRU: 0.21,
  eyeRV: 0.255,
  mouthV: -0.57,
  blushU: 0.64,
  blushV: -0.46,
};

export const head = () => once('head', headGeometry);
export const hairCap = (cut: HairCut) => once(`cap:${cut}`, () => hairCapGeometry(cut));
export const hairDrape = (cut: HairCut) => once(`drape:${cut}`, () => hairDrapeGeometry(cut));

/* ── eyes (built for the doll's left side, +u; the right side is mirrored) ── */

export type EyeStyle = 'lashes' | 'round' | 'sparkle' | 'gentle';
export const EYE_STYLES: EyeStyle[] = ['lashes', 'round', 'sparkle', 'gentle'];

export interface EyeSet {
  origin: THREE.Vector3;
  rvWorld: number;
  dome: THREE.BufferGeometry;
  /** highlights depend on the side so both eyes catch the light from the same window */
  hlBig: [THREE.BufferGeometry, THREE.BufferGeometry];
  hlSmall: [THREE.BufferGeometry, THREE.BufferGeometry];
  sparkle: [THREE.BufferGeometry, THREE.BufferGeometry];
  lash: THREE.BufferGeometry;
  flicks: THREE.BufferGeometry[];
  arc: THREE.BufferGeometry;
  closed: THREE.BufferGeometry;
  brow: THREE.BufferGeometry;
}

export function eyeSet(style: EyeStyle): EyeSet {
  return once(`eye:${style}`, () => {
    const { eyeU: u0, eyeV: v0 } = FACE;
    const scale = style === 'gentle' ? 0.9 : style === 'round' ? 1.02 : 1;
    const ru = FACE.eyeRU * scale;
    const rv = FACE.eyeRV * scale * (style === 'gentle' ? 0.92 : 1);
    const origin = onHead(u0, v0, 0);
    const rvWorld = onHead(u0, v0 + rv, 0).distanceTo(origin);
    const dome = facePatch(u0, v0, ru, rv, (r) => -0.002 + 0.015 * Math.sqrt(Math.max(0, 1 - r * r)), origin, 12, 48);
    const hl = (dx: number, dy: number, k: number, side: number) => facePatch(u0 + dx * ru * side, v0 + dy * rv, ru * k, rv * k * 0.92, () => 0.0145, origin, 3, 24);
    const hlBig: [THREE.BufferGeometry, THREE.BufferGeometry] = [hl(0.3, 0.34, 0.33, 1), hl(0.3, 0.34, 0.33, -1)];
    const hlSmall: [THREE.BufferGeometry, THREE.BufferGeometry] = [hl(-0.34, -0.42, 0.14, 1), hl(-0.34, -0.42, 0.14, -1)];
    const sparkle: [THREE.BufferGeometry, THREE.BufferGeometry] = [hl(-0.05, 0.5, 0.09, 1), hl(-0.05, 0.5, 0.09, -1)];
    const rim = (k: number, a0: number, a1: number, n = 14, dv = 0, kv = k) =>
      Array.from({ length: n }, (_, i) => {
        const th = a0 + ((a1 - a0) * i) / (n - 1);
        return [u0 + ru * k * Math.cos(th), v0 + dv + rv * kv * Math.sin(th)] as [number, number];
      });
    // the upper lash line: inner corner → over the top → outer corner, thickest at the outer half
    const lashR = style === 'round' ? 0.0062 : style === 'gentle' ? 0.0056 : 0.0078;
    const lash = faceStroke(rim(1.04, Math.PI * 0.97, -0.06 * Math.PI, 18), 0.0105, taper(lashR, 0.66), origin);
    const flicks: THREE.BufferGeometry[] = [];
    if (style === 'lashes' || style === 'sparkle') {
      const f = (a: number, len: number, rise: number, r: number) => {
        const p0: [number, number] = [u0 + ru * 1.02 * Math.cos(a), v0 + rv * 1.02 * Math.sin(a)];
        const p1: [number, number] = [p0[0] + ru * len * 0.6, p0[1] + rv * rise * 0.5];
        const p2: [number, number] = [p0[0] + ru * len, p0[1] + rv * rise];
        return faceStroke([p0, p1, p2], 0.0095, (t) => r * Math.pow(1 - t, 0.8) + 0.0006, origin, 12);
      };
      flicks.push(f(0.3 * Math.PI, 0.3, 0.3, 0.0048), f(0.08 * Math.PI, 0.34, 0.12, 0.0045));
    }
    const arc = faceStroke(rim(0.92, Math.PI * 0.98, 0.02 * Math.PI, 16, -0.2 * rv, 0.55), 0.004, taper(0.0072, 0.5), origin);
    const closed = faceStroke(rim(0.9, Math.PI * 1.02, Math.PI * 1.98, 16, 0.05 * rv, 0.32), 0.004, taper(0.0068, 0.55), origin);
    const by = v0 + rv + 0.13;
    const brow = faceStroke(
      [
        [u0 - 0.13, by - 0.012],
        [u0 - 0.03, by + 0.012],
        [u0 + 0.09, by + 0.004],
      ],
      0.004,
      taper(0.0058, 0.4),
      origin,
      14,
    );
    return { origin, rvWorld, dome, hlBig, hlSmall, sparkle, lash, flicks, arc, closed, brow };
  });
}

/* ── mouths ── */
export function mouths() {
  return once('mouths', () => {
    const v0 = FACE.mouthV;
    const origin = onHead(0, v0, 0);
    const stroke = (pts: Array<[number, number]>, r: number) => faceStroke(pts, 0.003, taper(r, 0.5), origin, 16);
    const D = (w: number, h: number) => {
      const out: Array<[number, number]> = [];
      const n = 20;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI + (Math.PI * i) / n; // bottom half-ellipse
        out.push([Math.cos(a) * 1, -Math.abs(Math.sin(a)) * 1]);
      }
      // gently curved top lip
      for (let i = 1; i < n; i++) {
        const x = 1 - (2 * i) / n;
        out.push([x, 0.18 * (1 - x * x)]);
      }
      return faceShape(out.reverse(), 0, v0 + 0.012, w, h, 0.0025, origin);
    };
    const ellipse = (w: number, h: number, dv: number, lift: number) =>
      faceShape(
        Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)] as [number, number]),
        0,
        v0 + dv,
        w,
        h,
        lift,
        origin,
      );
    return {
      origin,
      v: stroke(
        [
          [-0.06, v0 + 0.022],
          [-0.022, v0 - 0.006],
          [0, v0 - 0.012],
          [0.022, v0 - 0.006],
          [0.06, v0 + 0.022],
        ],
        0.0058,
      ),
      smile: stroke(
        [
          [-0.085, v0 + 0.025],
          [-0.045, v0 - 0.01],
          [0, v0 - 0.02],
          [0.045, v0 - 0.01],
          [0.085, v0 + 0.025],
        ],
        0.0058,
      ),
      flat: stroke(
        [
          [-0.035, v0 + 0.002],
          [0, v0 - 0.004],
          [0.035, v0 + 0.002],
        ],
        0.005,
      ),
      o: ellipse(0.03, 0.036, -0.01, 0.0025),
      open: D(0.075, 0.07),
      openTongue: ellipse(0.042, 0.022, -0.036, 0.0035),
      grin: D(0.1, 0.075),
      grinTongue: ellipse(0.055, 0.024, -0.04, 0.0035),
    };
  });
}

export function blush() {
  return once('blush', () => {
    const origin = onHead(FACE.blushU, FACE.blushV, 0);
    return { origin, geo: facePatch(FACE.blushU, FACE.blushV, 0.2, 0.13, () => 0.0018, origin, 6, 32) };
  });
}

/* ── ears ── */
export function ear() {
  return once('ear', () => {
    const outer = new THREE.SphereGeometry(1, 40, 28);
    outer.scale(0.078, 0.1, 0.036);
    const inner = new THREE.SphereGeometry(1, 32, 20);
    inner.scale(0.048, 0.066, 0.02);
    return { outer, inner };
  });
}

/* ── body lathes ── */
export type TopKind = 'dress' | 'top' | 'none';

export const torso = {
  dress: () =>
    once('t:dress', () =>
      bodyLathe([
        [0.0, 0.314],
        [0.05, 0.312],
        [0.084, 0.3],
        [0.099, 0.272],
        [0.106, 0.232],
        [0.118, 0.172],
        [0.134, 0.112],
        [0.146, 0.078],
        [0.143, 0.065],
        [0.126, 0.06],
        [0.0, 0.06],
      ]),
    ),
  top: () =>
    once('t:top', () =>
      bodyLathe([
        [0.0, 0.314],
        [0.05, 0.312],
        [0.086, 0.3],
        [0.102, 0.272],
        [0.11, 0.228],
        [0.116, 0.18],
        [0.12, 0.152],
        [0.118, 0.14],
        [0.104, 0.136],
        [0.0, 0.136],
      ]),
    ),
  /** ribbed knit hem band (sweaters, hoodies) */
  hem: () =>
    once('t:hem', () => {
      const g = new THREE.TorusGeometry(0.111, 0.009, 12, 56);
      g.rotateX(Math.PI / 2);
      g.scale(1, 1, 0.84);
      g.translate(0, 0.143, 0);
      return g;
    }),
  hips: () =>
    once('t:hips', () =>
      bodyLathe([
        [0.0, 0.17],
        [0.108, 0.17],
        [0.114, 0.14],
        [0.112, 0.112],
        [0.098, 0.08],
        [0.06, 0.066],
        [0.0, 0.064],
      ]),
    ),
  skirt: () =>
    once('t:skirt', () =>
      bodyLathe([
        [0.0, 0.17],
        [0.112, 0.17],
        [0.124, 0.142],
        [0.14, 0.098],
        [0.148, 0.078],
        [0.144, 0.068],
        [0.126, 0.064],
        [0.0, 0.064],
      ]),
    ),
  collar: () =>
    once('t:collar', () => {
      const g = new THREE.TorusGeometry(0.06, 0.012, 10, 40);
      g.rotateX(Math.PI / 2);
      g.scale(1, 1, 0.85);
      g.translate(0, 0.306, 0.004);
      return g;
    }),
  hood: () =>
    once('t:hood', () => {
      const g = new THREE.TorusGeometry(0.075, 0.032, 14, 40, Math.PI * 1.25);
      g.rotateZ(-Math.PI * 0.125);
      g.rotateX(Math.PI / 2 + 0.5);
      g.translate(0, 0.3, -0.06);
      return g;
    }),
  pocket: () =>
    once('t:pocket', () => {
      const g = roundedBox(0.12, 0.05, 0.02, 0.01, 3);
      g.translate(0, 0.185, 0.094);
      return g;
    }),
  bib: () =>
    once('t:bib', () => {
      const g = roundedBox(0.11, 0.08, 0.02, 0.012, 3);
      g.translate(0, 0.205, 0.088);
      return g;
    }),
  placket: () =>
    once('t:placket', () => {
      const g = roundedBox(0.022, 0.16, 0.012, 0.005, 2);
      g.translate(0, 0.222, 0.097);
      return g;
    }),
};

export const limb = {
  arm: () => once('l:arm', () => limbGeometry(0.03, BODY.armLen, 1.04)),
  sleeveShort: () => once('l:sleeveS', () => limbGeometry(0.037, 0.05, 1.05)),
  sleeveLong: () => once('l:sleeveL', () => limbGeometry(0.035, BODY.armLen - 0.02, 1.06)),
  cuff: () =>
    once('l:cuff', () => {
      const g = new THREE.TorusGeometry(0.031, 0.008, 8, 24);
      g.rotateX(Math.PI / 2);
      g.translate(0, -BODY.armLen + 0.028, 0);
      return g;
    }),
  hand: () =>
    once('l:hand', () => {
      const g = lumpGeometry(0.03, 0, 0);
      g.scale(1, 1.05, 0.95);
      g.translate(0, -BODY.armLen + 0.004, 0);
      return g;
    }),
  leg: () => once('l:leg', () => limbGeometry(0.036, BODY.legLen, 1)),
  pantLeg: (len: number) => once(`l:pant${len}`, () => limbGeometry(0.043, len, 1.02)),
  foot: () =>
    once('l:foot', () => {
      const g = lumpGeometry(1, 0, 0);
      g.scale(0.04, 0.03, 0.052);
      g.translate(0, -BODY.legLen - 0.002, 0.012);
      return g;
    }),
  sole: () =>
    once('l:sole', () => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 28);
      g.scale(0.043, 0.012, 0.056);
      g.translate(0, -BODY.legLen - 0.024, 0.012);
      return g;
    }),
  boot: () =>
    once('l:boot', () => {
      const g = limbGeometry(0.042, 0.045, 1.04);
      g.translate(0, -BODY.legLen + 0.042, 0);
      return g;
    }),
  strap: () =>
    once('l:strap', () => {
      const g = new THREE.TorusGeometry(0.035, 0.006, 8, 24, Math.PI);
      g.rotateY(Math.PI / 2);
      g.translate(0, -BODY.legLen + 0.006, 0.02);
      return g;
    }),
  slipper: () =>
    once('l:slipper', () => {
      const g = lumpGeometry(1, 0, 0.04);
      g.scale(0.048, 0.036, 0.06);
      g.translate(0, -BODY.legLen - 0.002, 0.014);
      return g;
    }),
};

/* ── hair extras ── */
export const hairBits = {
  topBun: () =>
    once('h:topBun', () => {
      const g = lumpGeometry(0.088, 0.07);
      const p = onHead(0.55, 1.08, 0.055);
      g.translate(p.x, p.y, p.z);
      return g;
    }),
  bunTufts: () =>
    once('h:tufts', () => {
      const base = onHead(0.55, 1.08, 0.12);
      const tuft = (dx: number, dz: number, h: number, curl: number) =>
        taperedTube(
          [base.clone(), base.clone().add(new THREE.Vector3(dx * 0.4, h * 0.5, dz * 0.4)), base.clone().add(new THREE.Vector3(dx, h, dz)), base.clone().add(new THREE.Vector3(dx + curl, h * 0.92, dz))],
          (t) => 0.011 * Math.pow(1 - t, 0.9) + 0.001,
          20,
          8,
        );
      return [tuft(0.02, 0.0, 0.11, 0.03), tuft(-0.025, 0.01, 0.085, -0.03), tuft(0.045, -0.02, 0.07, 0.035)];
    }),
  twinBuns: () =>
    once('h:twin', () => {
      const a = lumpGeometry(0.078, 0.07);
      const b = a.clone();
      const pa = onHead(0.95, 0.78, 0.05);
      a.translate(pa.x, pa.y, pa.z);
      b.translate(-pa.x, pa.y, pa.z);
      return [a, b];
    }),
  puffs: () =>
    once('h:puffs', () => {
      const a = lumpGeometry(0.1, 0, 0.09);
      const b = a.clone();
      const pa = onHead(1.2, 0.55, 0.06);
      a.translate(pa.x, pa.y, pa.z);
      b.translate(-pa.x, pa.y, pa.z);
      return [a, b];
    }),
  pony: () =>
    once('h:pony', () => {
      const s = onHead(Math.PI, 0.35, 0.02);
      return taperedTube(
        [s.clone(), s.clone().add(new THREE.Vector3(0, 0.0, -0.06)), s.clone().add(new THREE.Vector3(0.01, -0.12, -0.09)), s.clone().add(new THREE.Vector3(-0.01, -0.26, -0.06)), s.clone().add(new THREE.Vector3(0.02, -0.33, -0.03))],
        (t) => 0.05 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.6 + 0.002,
        36,
        14,
      );
    }),
  tie: (u: number, v: number, r = 0.03) =>
    once(`h:tie${u}:${v}`, () => {
      const g = new THREE.TorusGeometry(r, 0.01, 10, 24);
      const p = onHead(u, v, 0.035);
      const n = p.clone().normalize();
      g.lookAt(n);
      g.translate(p.x, p.y, p.z);
      return g;
    }),
  braids: () =>
    once('h:braids', () => {
      const out: THREE.BufferGeometry[] = [];
      for (const side of [1, -1]) {
        const top = onHead(side * 1.75, -0.35, 0.02);
        for (let i = 0; i < 5; i++) {
          const r = 0.042 - i * 0.004;
          const g = lumpGeometry(r, 0.05);
          g.scale(1, 1.15, 1);
          g.translate(top.x * (1 - i * 0.04), top.y - 0.03 - i * 0.05, top.z + 0.012 * i);
          out.push(g);
        }
      }
      return out;
    }),
  curl: () =>
    once('h:curl', () => {
      // one sculpted forehead curl, like the reference figure
      const o = new THREE.Vector3();
      return faceStroke(
        [
          [-0.03, 0.56],
          [-0.13, 0.42],
          [-0.15, 0.27],
          [-0.09, 0.2],
          [-0.04, 0.23],
        ],
        0.01,
        (t) => 0.009 * Math.pow(1 - t, 0.8) + 0.0012,
        o,
        18,
      );
    }),
};

/* ── hats ── */
const yTop = HEAD.b; // head-local top of the skin
export const hats = {
  beanie: () =>
    once('hat:beanie', () => {
      const crown = new THREE.SphereGeometry(1, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.56);
      crown.scale(0.365, 0.355, 0.345);
      crown.translate(0, 0.02, -0.01);
      const cuff = new THREE.TorusGeometry(1, 0.075, 12, 56);
      cuff.rotateX(Math.PI / 2);
      cuff.scale(0.36, 0.5, 0.34);
      cuff.rotateX(-0.18);
      cuff.translate(0, 0.02, -0.01);
      const pom = lumpGeometry(0.055, 0, 0.12);
      pom.translate(0, yTop + 0.085, -0.02);
      return [crown, cuff, pom];
    }),
  sunhat: () =>
    once('hat:sunhat', () => {
      const crown = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
      crown.scale(0.3, 0.2, 0.29);
      crown.translate(0, yTop - 0.02, -0.01);
      const brim = new THREE.LatheGeometry(
        [new THREE.Vector2(0.27, 0.012), new THREE.Vector2(0.38, 0.0), new THREE.Vector2(0.5, -0.04), new THREE.Vector2(0.52, -0.05), new THREE.Vector2(0.5, -0.052), new THREE.Vector2(0.38, -0.008), new THREE.Vector2(0.27, 0.004)],
        64,
      );
      brim.translate(0, yTop - 0.02, -0.01);
      const band = new THREE.TorusGeometry(0.295, 0.014, 10, 56);
      band.rotateX(Math.PI / 2);
      band.translate(0, yTop + 0.0, -0.01);
      return [crown, brim, band];
    }),
  cap: () =>
    once('hat:cap', () => {
      const crown = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52);
      crown.scale(0.355, 0.33, 0.34);
      crown.translate(0, 0.04, -0.01);
      const brim = new THREE.CylinderGeometry(1, 1, 1, 40, 1, false, -Math.PI * 0.5, Math.PI);
      brim.scale(0.2, 0.012, 0.17);
      brim.rotateY(Math.PI / 2);
      brim.rotateX(0.18);
      brim.translate(0, 0.1, 0.27);
      const button = new THREE.SphereGeometry(0.018, 16, 12);
      button.translate(0, 0.04 + 0.33, -0.01);
      return [crown, brim, button];
    }),
  beret: () =>
    once('hat:beret', () => {
      const g = lumpGeometry(1, 0.0, 0);
      g.scale(0.34, 0.1, 0.32);
      g.rotateZ(0.22);
      g.translate(0.03, yTop + 0.02, -0.02);
      const stem = new THREE.CylinderGeometry(0.008, 0.012, 0.03, 10);
      stem.translate(0.05, yTop + 0.13, -0.02);
      return [g, stem];
    }),
  bucket: () =>
    once('hat:bucket', () => {
      const crown = new THREE.LatheGeometry(
        [new THREE.Vector2(0.0, 0.17), new THREE.Vector2(0.22, 0.17), new THREE.Vector2(0.27, 0.15), new THREE.Vector2(0.33, 0.0), new THREE.Vector2(0.43, -0.07), new THREE.Vector2(0.44, -0.08), new THREE.Vector2(0.42, -0.082), new THREE.Vector2(0.32, -0.02)],
        56,
      );
      crown.translate(0, yTop - 0.02, -0.01);
      return [crown];
    }),
};

/* ── glasses ── */
export type GlassesKind = 'round' | 'square' | 'heart';
export function glasses(kind: GlassesKind) {
  return once(`gl:${kind}`, () => {
    const { eyeU: u0, eyeV: v0, eyeRU: ru, eyeRV: rv } = FACE;
    const o = new THREE.Vector3();
    const lift = 0.03;
    const ring = (side: number) => {
      const pts: Array<[number, number]> = [];
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2;
        let x: number;
        let y: number;
        if (kind === 'square') {
          const c = Math.cos(t);
          const s = Math.sin(t);
          x = Math.sign(c) * Math.pow(Math.abs(c), 0.45);
          y = Math.sign(s) * Math.pow(Math.abs(s), 0.45) * 0.86;
        } else if (kind === 'heart') {
          x = Math.pow(Math.sin(t), 3);
          y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15;
        } else {
          x = Math.cos(t);
          y = Math.sin(t);
        }
        pts.push([side * u0 + x * ru * 1.32, v0 + y * rv * 1.18]);
      }
      return faceStroke(pts, lift, () => 0.0065, o, 80);
    };
    const bridge = faceStroke(
      [
        [-u0 + ru * 1.3, v0 + 0.06],
        [0, v0 + 0.1],
        [u0 - ru * 1.3, v0 + 0.06],
      ],
      lift + 0.004,
      () => 0.0055,
      o,
      16,
    );
    const temple = (side: number) =>
      faceStroke(
        [
          [side * (u0 + ru * 1.32), v0 + 0.05],
          [side * 1.05, v0 + 0.07],
          [side * 1.4, v0 + 0.06],
        ],
        0.018,
        () => 0.005,
        o,
        16,
      );
    return [ring(1), ring(-1), bridge, temple(1), temple(-1)];
  });
}

/* ── headphones, accessories ── */
export const extras = {
  headphones: () =>
    once('x:hp', () => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        // an arc from one ear, over the crown, to the other ear
        const a = -0.2 + (i / 16) * (Math.PI + 0.4);
        const p = new THREE.Vector3(Math.cos(a) * (HEAD.a + 0.055), Math.sin(a) * (HEAD.b + 0.06) + 0.01, -0.02);
        pts.push(p);
      }
      const band = taperedTube(pts, () => 0.016, 48, 10);
      const cup = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 28);
      cup.rotateZ(Math.PI / 2);
      const cupL = cup.clone();
      cupL.translate(HEAD.a + 0.035, -0.03, -0.02);
      const cupR = cup.clone();
      cupR.translate(-HEAD.a - 0.035, -0.03, -0.02);
      const pad = new THREE.TorusGeometry(0.05, 0.016, 10, 28);
      pad.rotateY(Math.PI / 2);
      const padL = pad.clone();
      padL.translate(HEAD.a + 0.058, -0.03, -0.02);
      const padR = pad.clone();
      padR.translate(-HEAD.a - 0.058, -0.03, -0.02);
      return { band, cups: [cupL, cupR], pads: [padL, padR] };
    }),
  bow: () =>
    once('x:bow', () => {
      const p = onHead(0.85, 0.72, 0.045);
      const loop = (dx: number) => {
        const g = lumpGeometry(1, 0, 0);
        g.scale(0.05, 0.035, 0.025);
        g.rotateZ(dx > 0 ? -0.35 : 0.35);
        g.translate(p.x + dx, p.y, p.z);
        return g;
      };
      const knot = new THREE.SphereGeometry(0.02, 16, 12);
      knot.translate(p.x, p.y, p.z + 0.008);
      return [loop(0.045), loop(-0.045), knot];
    }),
  flower: () =>
    once('x:flower', () => {
      const p = onHead(0.95, 0.62, 0.04);
      const n = p.clone().normalize();
      const out: THREE.BufferGeometry[] = [];
      const t1 = new THREE.Vector3(0, 1, 0).cross(n).normalize();
      const t2 = n.clone().cross(t1).normalize();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const g = new THREE.SphereGeometry(0.026, 16, 12);
        const c = p.clone().add(t1.clone().multiplyScalar(Math.cos(a) * 0.03)).add(t2.clone().multiplyScalar(Math.sin(a) * 0.03));
        g.translate(c.x, c.y, c.z);
        out.push(g);
      }
      const center = new THREE.SphereGeometry(0.018, 16, 12);
      center.translate(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012);
      return { petals: out, center };
    }),
  sprout: () =>
    once('x:sprout', () => {
      const b = new THREE.Vector3(0, HEAD.b + 0.02, 0);
      const stem = taperedTube([b.clone(), b.clone().add(new THREE.Vector3(0, 0.05, 0.005)), b.clone().add(new THREE.Vector3(0.005, 0.09, 0))], () => 0.006, 12, 8);
      const leaf = (s: number) => {
        const g = lumpGeometry(1, 0, 0);
        g.scale(0.045, 0.012, 0.025);
        g.rotateZ(s * 0.45);
        g.translate(s * 0.04, HEAD.b + 0.12, 0);
        return g;
      };
      return { stem, leaves: [leaf(1), leaf(-1)] };
    }),
  scarf: () =>
    once('x:scarf', () => {
      const ring = new THREE.TorusGeometry(0.085, 0.026, 14, 40);
      ring.rotateX(Math.PI / 2);
      ring.scale(1, 1, 0.9);
      ring.translate(0, 0.295, 0);
      const tail = roundedBox(0.04, 0.1, 0.02, 0.009, 2);
      tail.rotateZ(0.12);
      tail.translate(0.04, 0.24, 0.085);
      return [ring, tail];
    }),
};

/* ── bags ── */
export const bags = {
  backpack: () =>
    once('b:back', () => {
      const body = roundedBox(0.16, 0.15, 0.075, 0.03, 4);
      body.translate(0, 0.2, -0.12);
      const flap = roundedBox(0.15, 0.06, 0.08, 0.025, 3);
      flap.translate(0, 0.255, -0.12);
      const strapG = (x: number) => {
        const g = new THREE.TorusGeometry(0.07, 0.009, 8, 24, Math.PI * 1.1);
        g.rotateY(Math.PI / 2);
        g.rotateX(-Math.PI * 0.55);
        g.translate(x, 0.22, -0.02);
        return g;
      };
      return { body, flap, straps: [strapG(0.06), strapG(-0.06)] };
    }),
  tote: () =>
    once('b:tote', () => {
      const body = roundedBox(0.09, 0.1, 0.03, 0.012, 3);
      body.translate(-0.145, 0.12, 0.0);
      const handle = new THREE.TorusGeometry(0.035, 0.006, 8, 24, Math.PI);
      handle.translate(-0.145, 0.17, 0);
      return { body, handle };
    }),
  satchel: () =>
    once('b:satchel', () => {
      const body = roundedBox(0.085, 0.07, 0.03, 0.015, 3);
      body.translate(-0.12, 0.14, 0.06);
      const flap = roundedBox(0.087, 0.035, 0.034, 0.012, 3);
      flap.translate(-0.12, 0.162, 0.062);
      const strap = taperedTube(
        [new THREE.Vector3(0.09, 0.3, 0.0), new THREE.Vector3(0.05, 0.28, 0.095), new THREE.Vector3(-0.04, 0.22, 0.11), new THREE.Vector3(-0.115, 0.17, 0.075)],
        () => 0.006,
        24,
        6,
      );
      return { body, flap, strap };
    }),
};
