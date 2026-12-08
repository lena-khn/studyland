// StudyLand sprite renderer — turns CC0 low-poly OBJ models into transparent
// 2:1 dimetric sprites that match the engine grid (src/engine/iso.ts):
// one tile = 64×32 px on screen, heights use true orthographic foreshortening.
//
// Dependency-free (node:zlib only). Usage:
//   node tools/sprites/render.mjs <raw-assets-dir> [filter]
// Raw kits live outside the repo (see docs/ASSET_LICENSES.md for sources).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.mjs';
import { SCENES, KITS } from './scenes.mjs';
import { treat } from './palette.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const RAW = process.argv[2];
const FILTER = process.argv[3] ?? '';
if (!RAW) {
  console.error('usage: node tools/sprites/render.mjs <raw-assets-dir> [filter]');
  process.exit(1);
}

// ---------- camera ----------
const OUT_SCALE = 2; // output px per engine px (crisp on retina, drawn at 1×)
const SS = 3; // supersampling factor
const K = OUT_SCALE * SS;
const HW = 32 * K; // half tile width
const HH = 16 * K; // half tile height
const VZ = 39.19 * K; // px per world unit of height (cos 30° × 45.25)
const ISO_DEPTH = (gx, gy, h) => 0.6124 * (gx + gy) + 0.5 * h; // larger = closer to camera
let VSCALE = 1; // per-scene vertical scale (house-engine items are drawn taller than the town)
const ISO_PROJ = (gx, gy, h) => [(gx - gy) * HW, (gx + gy) * HH - h * VZ * VSCALE];
// 'faceY': flat front view of the y = const plane (for parts animated in-plane, e.g. windmill sails)
const FACE_PROJ = (gx, gy, h) => [gx * 45.25 * K, -h * 45.25 * K];
const FACE_DEPTH = (gx, gy) => gy;
let proj = ISO_PROJ;
let DEPTH = ISO_DEPTH;

// light: top brightest, +y (left-front) face base, +x (right-front) face darker
const L = (() => {
  const v = [-0.18, 0.55, 0.82];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();
const SHADOW_DIR = [-L[0] / L[2], -L[1] / L[2]]; // ground offset per unit height

// ---------- loading ----------
const texCache = new Map();
function loadTex(path) {
  if (!texCache.has(path)) texCache.set(path, decodePng(readFileSync(path)));
  return texCache.get(path);
}
function parseMtl(path) {
  const mats = {};
  if (!existsSync(path)) return mats;
  let cur = null;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const [k, ...r] = line.trim().split(/\s+/);
    if (k === 'newmtl') mats[(cur = r.join(' '))] = { kd: [1, 1, 1] };
    else if (k === 'Kd' && cur) mats[cur].kd = r.map(Number);
    else if (k === 'map_Kd' && cur) mats[cur].map = join(dirname(path), r.join(' '));
  }
  return mats;
}
const modelCache = new Map();
function loadModel(ref) {
  if (modelCache.has(ref)) return modelCache.get(ref);
  const [kit, name] = ref.split(':');
  const dir = join(RAW, KITS[kit]);
  const objPath = join(dir, `${name}.obj`);
  const text = readFileSync(objPath, 'utf8');
  const V = [], T = [], tris = [];
  let mats = {}, mat = null;
  for (const line of text.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    const k = parts[0];
    if (k === 'v') V.push(parts.slice(1, 4).map(Number));
    else if (k === 'vt') T.push(parts.slice(1, 3).map(Number));
    else if (k === 'mtllib') mats = parseMtl(join(dir, parts.slice(1).join(' ')));
    else if (k === 'usemtl') mat = mats[parts.slice(1).join(' ')] ?? { kd: [1, 1, 1], name: parts[1] };
    else if (k === 'f') {
      const idx = parts.slice(1).map((s) => s.split('/').map((n) => (n ? parseInt(n, 10) : 0)));
      for (let i = 1; i + 1 < idx.length; i++) {
        const tri = [idx[0], idx[i], idx[i + 1]];
        tris.push({
          v: tri.map(([vi]) => V[vi < 0 ? V.length + vi : vi - 1]),
          t: tri.map(([, ti]) => (ti ? T[ti < 0 ? T.length + ti : ti - 1] : null)),
          mat,
          matName: (kit === 'furniture' ? 'furniture.' : '') + (Object.keys(mats).find((n) => mats[n] === mat) ?? ''),
        });
      }
    }
  }
  const m = { tris };
  modelCache.set(ref, m);
  return m;
}

// ---------- scene assembly ----------
function rotY(p, r) {
  const [x, y, z] = p;
  switch (((r % 4) + 4) % 4) {
    case 1: return [z, y, -x];
    case 2: return [-x, y, -z];
    case 3: return [-z, y, x];
    default: return [x, y, z];
  }
}
function buildTris(scene) {
  const out = [];
  for (const part of scene.parts) {
    const model = loadModel(part.m);
    const s = part.s ?? 1;
    const sv = Array.isArray(s) ? s : [s, s, s];
    const [ox, oy, oz] = part.at ?? [0, 0, 0];
    for (const t of model.tris) {
      // Kenney space: x right, y up, z toward viewer-left → engine gx = x, gy = z, h = y
      const w = t.v.map((p) => {
        const q = rotY([p[0] * sv[0], p[1] * sv[1], p[2] * sv[2]], part.rot ?? 0);
        return [q[0] + ox, q[2] + oz, q[1] + oy];
      });
      out.push({ w, t: t.t, mat: t.mat, matName: t.matName, tint: { ...(scene.tint ?? {}), ...(part.tint ?? {}) }, glow: part.glow });
    }
  }
  return out;
}

// ---------- shading ----------
function sampleColor(tri, bu, bv, bw) {
  const m = tri.mat ?? { kd: [1, 1, 1] };
  let c = m.kd.map((v) => v * 255);
  let strip = null;
  if (m.map && tri.t[0]) {
    const tex = loadTex(m.map);
    const u = tri.t[0][0] * bu + tri.t[1][0] * bv + tri.t[2][0] * bw;
    const v = tri.t[0][1] * bu + tri.t[1][1] * bv + tri.t[2][1] * bw;
    const x = Math.min(tex.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * tex.width)));
    const y = Math.min(tex.height - 1, Math.max(0, Math.floor((1 - (v - Math.floor(v))) * tex.height)));
    const i = (y * tex.width + x) * 4;
    c = [tex.data[i] * m.kd[0], tex.data[i + 1] * m.kd[1], tex.data[i + 2] * m.kd[2]];
    // palette atlases are laid out in vertical gradient strips: identify the strip
    const sw = tex.width / 16, sh = tex.height / 4;
    const sx = Math.floor(x / sw) * sw, sy = Math.floor(y / sh) * sh;
    const j = (sy * tex.width + sx) * 4;
    strip = { top: [tex.data[j], tex.data[j + 1], tex.data[j + 2]], t: (y - sy) / sh };
  }
  return { c, strip };
}

function render(scene) {
  VSCALE = scene.vscale ?? 1;
  proj = scene.camera === 'faceY' ? FACE_PROJ : ISO_PROJ;
  DEPTH = scene.camera === 'faceY' ? FACE_DEPTH : ISO_DEPTH;
  const tris = buildTris(scene);
  if (!tris.length) throw new Error(`empty scene ${scene.name}`);
  // bounds (include ground shadow footprint)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const pad = 6 * K;
  for (const t of tris)
    for (const [gx, gy, h] of t.w) {
      for (const [sx, sy] of [proj(gx, gy, h), proj(gx + SHADOW_DIR[0] * Math.max(0, h), gy + SHADOW_DIR[1] * Math.max(0, h), 0)]) {
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
    }
  // snap so the grid origin lands on a whole output pixel
  const ox = Math.ceil((-minX + pad) / SS) * SS;
  const oy = Math.ceil((-minY + pad) / SS) * SS;
  const W = Math.ceil((maxX - minX + 2 * pad) / SS) * SS + SS;
  const H = Math.ceil((maxY - minY + 2 * pad) / SS) * SS + SS;
  const color = new Float32Array(W * H * 3);
  const alpha = new Uint8Array(W * H);
  const zbuf = new Float32Array(W * H).fill(-Infinity);
  const shadow = new Uint8Array(W * H);

  const raster = (P, cb) => {
    const [a, b, c] = P;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) return;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
        const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        cb(x, y, w0, w1, w2);
      }
  };

  // shadow pass: project every triangle along the light onto the ground plane
  for (const t of tris) {
    const P = t.w.map(([gx, gy, h]) => {
      const hh = Math.max(0, h);
      const [sx, sy] = proj(gx + SHADOW_DIR[0] * hh, gy + SHADOW_DIR[1] * hh, 0);
      return [sx + ox, sy + oy];
    });
    raster(P, (x, y) => (shadow[y * W + x] = 1));
  }

  // colour pass
  let minH = Infinity, maxH = -Infinity;
  for (const t of tris) for (const p of t.w) { minH = Math.min(minH, p[2]); maxH = Math.max(maxH, p[2]); }
  for (const t of tris) {
    const [p0, p1, p2] = t.w;
    const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const nl = Math.hypot(...n) || 1;
    n = n.map((v) => v / nl);
    // engine space is left-handed relative to Kenney's after the axis swap: flip so normals face out
    n = n.map((v) => -v);
    const toCam = scene.camera === 'faceY' ? [0, 1, 0] : [0.6124, 0.6124, 0.5];
    const facing = n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2];
    if (facing < 0) n = n.map((v) => -v); // treat as two-sided (thin cards, leaves)
    const lambert = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
    const sky = 0.5 + 0.5 * n[2]; // hemisphere: up-facing gets more sky fill
    const P = t.w.map(([gx, gy, h]) => {
      const [sx, sy] = proj(gx, gy, h);
      return [sx + ox, sy + oy];
    });
    const D = t.w.map(([gx, gy, h]) => DEPTH(gx, gy, h));
    raster(P, (x, y, w0, w1, w2) => {
      const z = D[0] * w0 + D[1] * w1 + D[2] * w2;
      const i = y * W + x;
      if (z <= zbuf[i]) return;
      zbuf[i] = z;
      const sc = sampleColor(t, w0, w1, w2);
      const base = treat(sc.c, t.matName, t.tint, sc.strip);
      const h = t.w[0][2] * w0 + t.w[1][2] * w1 + t.w[2][2] * w2;
      // soft ambient occlusion near the ground
      const ao = 0.82 + 0.18 * Math.min(1, Math.max(0, (h - minH) / 0.35));
      const lit = t.glow ? 1.08 : (0.72 + 0.1 * sky + 0.32 * lambert) * ao;
      color[i * 3] = base[0] * lit;
      color[i * 3 + 1] = base[1] * lit;
      color[i * 3 + 2] = base[2] * lit;
      alpha[i] = 255;
    });
  }

  // downsample with a box filter; shadow is blurred and drawn beneath the object
  const w = W / SS, h = H / SS;
  const out = new Uint8Array(w * h * 4);
  const sh = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0, s = 0;
      for (let j = 0; j < SS; j++)
        for (let k = 0; k < SS; k++) {
          const i = (y * SS + j) * W + x * SS + k;
          if (alpha[i]) { r += color[i * 3]; g += color[i * 3 + 1]; b += color[i * 3 + 2]; a++; }
          s += shadow[i];
        }
      const o = (y * w + x) * 4;
      if (a) { out[o] = Math.min(255, r / a); out[o + 1] = Math.min(255, g / a); out[o + 2] = Math.min(255, b / a); }
      out[o + 3] = Math.round((a / (SS * SS)) * 255);
      sh[y * w + x] = s / (SS * SS);
    }
  // blur the shadow mask (two box passes ≈ gaussian)
  const blur = (src, rad) => {
    const tmp = new Float32Array(w * h), dst = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let d = -rad; d <= rad; d++) { const xx = x + d; if (xx >= 0 && xx < w) { s += src[y * w + xx]; c++; } }
      tmp[y * w + x] = s / c;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let d = -rad; d <= rad; d++) { const yy = y + d; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; c++; } }
      dst[y * w + x] = s / c;
    }
    return dst;
  };
  const shB = blur(blur(sh, 2 * OUT_SCALE), 2 * OUT_SCALE);
  const SHADOW = [47, 74, 58]; // #2f4a3a, the style-guide contact shadow ink
  const strength = scene.camera === 'faceY' ? 0 : scene.shadow ?? 0.26;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const sa = shB[i] * strength;
    const oa = out[o + 3] / 255;
    if (sa <= 0) continue;
    // composite object over shadow
    const a = oa + sa * (1 - oa);
    if (a <= 0) continue;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round((out[o + c] * oa + SHADOW[c] * sa * (1 - oa)) / a);
    out[o + 3] = Math.round(a * 255);
  }
  // trim transparent margins
  let tx0 = w, ty0 = h, tx1 = 0, ty1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out[(y * w + x) * 4 + 3] > 2) {
    tx0 = Math.min(tx0, x); tx1 = Math.max(tx1, x); ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y);
  }
  const cw = tx1 - tx0 + 1, ch = ty1 - ty0 + 1;
  const crop = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) crop.set(out.subarray(((y + ty0) * w + tx0) * 4, ((y + ty0) * w + tx0 + cw) * 4), y * cw * 4);
  return {
    png: encodePng(cw, ch, crop),
    // sizes & anchor in engine px (1× display); anchor = grid origin (0,0,0)
    width: cw / OUT_SCALE,
    height: ch / OUT_SCALE,
    anchorX: (ox / SS - tx0) / OUT_SCALE,
    anchorY: (oy / SS - ty0) / OUT_SCALE,
    top: (maxH - 0) * 39.19,
  };
}

const manifest = {};
const manifestPath = join(ROOT, 'src/assets/sprites/manifest.json');
if (existsSync(manifestPath)) Object.assign(manifest, JSON.parse(readFileSync(manifestPath, 'utf8')));
for (const scene of SCENES) {
  if (FILTER && !scene.name.includes(FILTER)) continue;
  const t0 = Date.now();
  const r = render(scene);
  const file = join(ROOT, 'public/sprites', `${scene.name}.png`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, r.png);
  manifest[scene.name] = { w: +r.width.toFixed(1), h: +r.height.toFixed(1), ax: +r.anchorX.toFixed(1), ay: +r.anchorY.toFixed(1) };
  console.log(`${scene.name}  ${r.width}×${r.height}  ${(r.png.length / 1024).toFixed(1)}kB  ${Date.now() - t0}ms`);
}
mkdirSync(dirname(manifestPath), { recursive: true });
const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
writeFileSync(manifestPath, JSON.stringify(sorted, null, 1) + '\n');
