/**
 * Sculpting maths for the StudyLand doll family.
 *
 * Nothing here is a raw primitive: the head is a soft superellipsoid with
 * cheeks and a face plane pushed into it; hair is a displaced shell over that
 * same surface (so the hairline rolls into the skin like a sculpted cap);
 * eyes, lashes, brows and mouths are built in the face's own angular space and
 * projected onto the head, so they follow its curvature from any angle.
 *
 * Units: one doll is ~1 unit tall, feet at y = 0, facing +z.
 * Face space: u = horizontal angle (0 = nose line, +u = the doll's left),
 *             v = vertical angle (0 = head centre, +v = up).
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const HEAD = { a: 0.322, b: 0.305, c: 0.288, n: 2.25, cy: 0.585 };

export const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const sq = (v: number) => v * v;

/** Distance from the head centre to its skin along unit direction (x, y, z). */
export function headR(x: number, y: number, z: number): number {
  const { a, b, c, n } = HEAD;
  let r = Math.pow(Math.abs(x / a) ** n + Math.abs(y / b) ** n + Math.abs(z / c) ** n, -1 / n);
  // full baby cheeks: the lower front of the face puffs out and sideways
  const cheek = Math.exp(-sq(y + 0.4) / 0.05) * smooth(-0.15, 0.55, z) * (0.55 + 0.45 * smooth(0, 0.55, Math.abs(x)));
  r *= 1 + 0.075 * cheek;
  // a gently flattened face plane, like a vinyl figure's face sculpt
  r *= 1 - 0.035 * Math.pow(Math.max(0, z), 8);
  // the underside rounds off into a soft chin instead of a point
  r *= 1 - 0.06 * Math.pow(Math.max(0, -y), 4);
  // slightly fuller crown
  r *= 1 + 0.03 * Math.pow(Math.max(0, y), 3);
  return r;
}

export function dirUV(u: number, v: number, out = new THREE.Vector3()) {
  return out.set(Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v));
}

/** A point on (or `lift` above) the skin, in head-local space (head centre at the origin). */
export function onHead(u: number, v: number, lift = 0, out = new THREE.Vector3()) {
  dirUV(u, v, out);
  return out.multiplyScalar(headR(out.x, out.y, out.z) + lift);
}

export function headNormal(u: number, v: number, out = new THREE.Vector3()) {
  const e = 1e-3;
  const pu = onHead(u + e, v).sub(onHead(u - e, v));
  const pv = onHead(u, v + e).sub(onHead(u, v - e));
  return out.crossVectors(pu, pv).normalize();
}

function finish(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}

/** Displace a unit sphere by a radius function of direction. */
export function radial(fn: (d: THREE.Vector3) => number, ws = 128, hs = 96) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  const p = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const r = fn(d);
    p.setXYZ(i, d.x * r, d.y * r, d.z * r);
  }
  return finish(g);
}

export function headGeometry() {
  return radial((d) => headR(d.x, d.y, d.z));
}

/* ───────────── hair ───────────── */

export type HairCut = 'bob' | 'long' | 'buns' | 'short' | 'curly' | 'pony' | 'braids' | 'puffs';

/** Lower edge of the hair, as a face-space v for each u, per haircut. */
function hairline(cut: HairCut, u: number): number {
  const au = Math.abs(u);
  // the fringe: a centre part sweeping into soft bangs, with pointed strand tips
  const lift = cut === 'short' ? 0.1 : cut === 'pony' || cut === 'buns' ? 0.04 : 0;
  // centre part peak, then a steep arch so the bangs sweep down past the temples
  const arch = 0.5 + lift - 1.05 * au * au + 0.07 * Math.exp(-(au * au) / 0.006);
  // a few soft strand points along the fringe, larger towards the sides
  const tips = 0.05 * Math.pow(Math.max(0, Math.sin(au * 6.5 + 0.4)), 8) * smooth(0.2, 0.7, au);
  const fringe = arch - tips;
  // sides and back: down to the nape
  const back = cut === 'short' ? -0.5 : cut === 'curly' ? -0.62 : -0.78;
  const side = cut === 'short' ? -0.18 : -0.36;
  const k = smooth(0.85, 1.3, au);
  const sideV = side + (back - side) * smooth(1.55, 2.4, au);
  return Math.max(fringe, -1.4) * (1 - k) + sideV * k;
}

function hairNoise(d: THREE.Vector3, curly: boolean) {
  // sculpted strand grooves running from the crown
  const u = Math.atan2(d.x, d.z);
  let g = 0.0045 * Math.pow(0.5 + 0.5 * Math.cos(u * 20), 3) * smooth(-0.2, 0.6, d.y);
  // the centre part
  g -= 0.006 * Math.exp(-sq(u) / 0.004) * smooth(0.45, 0.8, d.y);
  if (curly) g += 0.02 * Math.pow(Math.abs(Math.sin(d.x * 19) * Math.sin(d.y * 17 + 1) * Math.sin(d.z * 18 + 2)), 0.6);
  return g;
}

/** The hair cap: a thick sculpted shell whose uncovered part sinks under the skin. */
export function hairCapGeometry(cut: HairCut) {
  const thick = cut === 'curly' ? 0.045 : 0.028;
  return radial((d) => {
    const u = Math.atan2(d.x, d.z);
    const v = Math.asin(Math.max(-1, Math.min(1, d.y)));
    const m = smooth(-0.03, 0.032, v - hairline(cut, u));
    const r = headR(d.x, d.y, d.z);
    return r + (thick + hairNoise(d, cut === 'curly')) * Math.pow(m, 0.4) - 0.02 * (1 - m);
  }, 220, 165);
}

/**
 * Hair that falls below the skull (bobs, long hair): a thick curtain around the
 * sides and back with a rolled lower edge and pointed strand tips.
 */
export function hairDrapeGeometry(cut: HairCut) {
  const long = cut === 'long';
  const curly = cut === 'curly';
  const u0 = long ? 1.5 : 1.78; // where the curtain starts, each side (behind the ears)
  const v0 = -0.12;
  const baseL = long ? 0.46 : curly ? 0.12 : 0.17;
  const thick = curly ? 0.045 : 0.028;
  const NU = 96;
  const NS = 40;
  const pos: number[] = [];
  const idx: number[] = [];
  const top = new THREE.Vector3();
  for (let i = 0; i <= NU; i++) {
    // from the doll's left cheek, round the back, to the right cheek
    const t = i / NU;
    const u = u0 + t * (2 * Math.PI - 2 * u0);
    const uu = u > Math.PI ? u - 2 * Math.PI : u;
    onHead(uu, v0, thick, top);
    const hr = Math.hypot(top.x, top.z);
    const hx = top.x / hr;
    const hz = top.z / hr;
    const edge = smooth(0, 0.14, Math.min(t, 1 - t));
    const tips = 1 - 0.22 * Math.pow(Math.abs(Math.sin(uu * (long ? 7 : 9))), 0.7);
    const L = baseL * tips * (0.25 + 0.75 * edge);
    const rb = Math.min(0.014, L * 0.3);
    const th = (curly ? 0.034 : 0.02) * (0.4 + 0.6 * edge);
    for (let j = 0; j <= NS; j++) {
      const s = j / NS;
      let dr: number;
      let dy: number;
      const Lr = L - rb;
      if (s < 0.45) {
        const k = s / 0.45;
        dr = 0;
        dy = -k * Lr;
      } else if (s < 0.55) {
        const ph = ((s - 0.45) / 0.1) * Math.PI;
        dr = -th / 2 + (th / 2) * Math.cos(ph);
        dy = -Lr - rb * Math.sin(ph);
      } else {
        const k = (s - 0.55) / 0.45;
        dr = -th;
        dy = -Lr * (1 - k);
      }
      // soft inward curl towards the ends (bob), slight outward fall for long hair
      const fall = -dy / Math.max(L, 1e-3);
      const curl = long ? 0.015 * fall : -0.035 * fall * fall;
      const r = hr + dr + curl + (curly ? 0.01 * Math.sin(dy * 90 + uu * 8) : 0);
      pos.push(hx * r, top.y + dy, hz * r);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NS; j++) {
      const a = i * (NS + 1) + j;
      const b = a + NS + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A soft lump (buns, puffs, curls): a sphere with gentle sculpted swirl grooves. */
export function lumpGeometry(r: number, swirl = 0.06, bumps = 0) {
  return radial((d) => {
    const a = Math.atan2(d.x, d.z) + d.y * 2.2;
    let k = 1 - swirl * Math.pow(0.5 + 0.5 * Math.cos(a * 7), 4) * (1 - Math.abs(d.y));
    if (bumps) k += bumps * Math.pow(Math.abs(Math.sin(d.x * 9) * Math.sin(d.y * 8 + 1) * Math.sin(d.z * 9 + 2)), 0.5);
    return r * k;
  }, 48, 36);
}

/* ───────────── tubes ───────────── */

/** A tube along smooth points whose radius follows `radius(t)`; ends are closed. */
export function taperedTube(points: THREE.Vector3[], radius: (t: number) => number, segs = 32, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, c);
    const r = Math.max(1e-4, radius(t));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j < radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      pos.push(c.x + r * (Math.cos(th) * N.x + Math.sin(th) * B.x), c.y + r * (Math.cos(th) * N.y + Math.sin(th) * B.y), c.z + r * (Math.cos(th) * N.z + Math.sin(th) * B.z));
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  // caps
  const s = curve.getPointAt(0);
  const e = curve.getPointAt(1);
  const si = pos.length / 3;
  pos.push(s.x, s.y, s.z, e.x, e.y, e.z);
  const last = segs * radial;
  for (let j = 0; j < radial; j++) {
    idx.push(si, j, (j + 1) % radial);
    idx.push(si + 1, last + ((j + 1) % radial), last + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tube drawn on the face: points given in face space (u, v), lifted off the skin. */
export function faceStroke(uv: Array<[number, number]>, lift: number, radius: (t: number) => number, origin?: THREE.Vector3, segs = 28) {
  const pts = uv.map(([u, v]) => {
    const p = onHead(u, v, lift);
    return origin ? p.sub(origin) : p;
  });
  return taperedTube(pts, radius, segs, 8);
}

/** Taper profile: thick in the middle, fine at both ends. */
export const taper = (r: number, bias = 0.5) => (t: number) => r * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t < bias ? (t / bias) * 0.5 : 0.5 + ((t - bias) / (1 - bias)) * 0.5))), 0.55);

/* ───────────── face patches (eyes, highlights, blush, mouths) ───────────── */

/**
 * An elliptical patch of the face centred at (u0, v0) with angular radii
 * (ru, rv), raised by `lift(rho)` (rho = 0 centre … 1 rim). Positions are
 * relative to `origin`. UVs map the ellipse to the unit square.
 */
export function facePatch(u0: number, v0: number, ru: number, rv: number, lift: (rho: number) => number, origin: THREE.Vector3, rings = 10, segs = 40) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  onHead(u0, v0, lift(0), p).sub(origin);
  pos.push(p.x, p.y, p.z);
  uvs.push(0.5, 0.5);
  for (let r = 1; r <= rings; r++) {
    const rho = r / rings;
    for (let s = 0; s < segs; s++) {
      const th = (s / segs) * Math.PI * 2;
      onHead(u0 + ru * rho * Math.cos(th), v0 + rv * rho * Math.sin(th), lift(rho), p).sub(origin);
      pos.push(p.x, p.y, p.z);
      uvs.push(0.5 + 0.5 * rho * Math.cos(th), 0.5 + 0.5 * rho * Math.sin(th));
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * segs;
    const b0 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      idx.push(a0 + s, b0 + s, a0 + s1, a0 + s1, b0 + s, b0 + s1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flat 2D outline (in units of the face's angular radii) projected onto the face. */
export function faceShape(outline: Array<[number, number]>, u0: number, v0: number, su: number, sv: number, lift: number, origin: THREE.Vector3) {
  const v2 = outline.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(v2, []);
  const pos: number[] = [];
  const p = new THREE.Vector3();
  for (const [x, y] of outline) {
    onHead(u0 + x * su, v0 + y * sv, lift, p).sub(origin);
    pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(tris.flat());
  g.computeVertexNormals();
  return g;
}

/* ───────────── body ───────────── */

/** A lathe from (radius, height) pairs, flattened front-to-back for a chubby oval body. */
export function bodyLathe(profile: Array<[number, number]>, depth = 0.84, segs = 56) {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(48).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const g = new THREE.LatheGeometry(pts, segs);
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}

/** A rounded limb: capsule-ish, slightly fuller near the end (chubby hands/feet feel). */
export function limbGeometry(r: number, len: number, endBulge = 1.08) {
  const prof: THREE.Vector2[] = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // from the top cap, down the limb, round the end
    const y = -t * len;
    const k = 1 + (endBulge - 1) * smooth(0.5, 1, t);
    let rr = r * k;
    if (t < 0.12) rr *= Math.sqrt(1 - sq(1 - t / 0.12)) * 0.4 + 0.6;
    if (t > 0.82) rr *= Math.sqrt(Math.max(0, 1 - sq((t - 0.82) / 0.18)));
    prof.push(new THREE.Vector2(Math.max(rr, 1e-4), y));
  }
  prof[0].x = 1e-4;
  const g = new THREE.LatheGeometry(prof, 24);
  g.computeVertexNormals();
  return g;
}

/** Rounded-box geometry (furniture, bags, laptops). */
export function roundedBox(w: number, h: number, d: number, r: number, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const c = new THREE.Vector3(Math.max(-inner.x, Math.min(inner.x, v.x)), Math.max(-inner.y, Math.min(inner.y, v.y)), Math.max(-inner.z, Math.min(inner.z, v.z)));
    const off = v.clone().sub(c);
    if (off.lengthSq() > 1e-12) off.normalize().multiplyScalar(r);
    p.setXYZ(i, c.x + off.x, c.y + off.y, c.z + off.z);
  }
  return finish(g);
}
