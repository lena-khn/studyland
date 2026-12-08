/**
 * Bake the landing page's comic ink contour into copies of the world sprites.
 *
 *   node tools/sprites/outline.mjs
 *
 * Reads public/sprites/** /*.png and writes public/sprites-ink/** /*.png: each
 * sprite padded by PAD pixels with a solid ink silhouette (alpha dilated by
 * RADIUS) under the art. Doing this once at build time replaces a live SVG
 * feMorphology filter that re-ran on every repaint and made scrolling janky.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'public/sprites';
const OUT = 'public/sprites-ink';
export const PAD = 5;
const RADIUS = 4;
const INK = [0x1d, 0x2a, 0x24];

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.png') ? [p] : [];
  });
}

const disc = [];
for (let dy = -RADIUS; dy <= RADIUS; dy++) for (let dx = -RADIUS; dx <= RADIUS; dx++) if (dx * dx + dy * dy <= RADIUS * RADIUS + 1) disc.push([dx, dy]);

for (const file of walk(SRC)) {
  const { width: w, height: h, data } = decodePng(readFileSync(file));
  const W = w + PAD * 2;
  const H = h + PAD * 2;
  const solid = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 160) solid[(y + PAD) * W + x + PAD] = 1;
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ink = 0;
      for (const [dx, dy] of disc) {
        const X = x + dx;
        const Y = y + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H && solid[Y * W + X]) {
          ink = 1;
          break;
        }
      }
      const o = (y * W + x) * 4;
      const sx = x - PAD;
      const sy = y - PAD;
      const inside = sx >= 0 && sy >= 0 && sx < w && sy < h;
      const sa = inside ? data[(sy * w + sx) * 4 + 3] / 255 : 0;
      const ba = ink ? 1 : 0;
      const a = sa + ba * (1 - sa);
      for (let c = 0; c < 3; c++) {
        const sc = inside ? data[(sy * w + sx) * 4 + c] : 0;
        out[o + c] = a ? Math.round((sc * sa + INK[c] * ba * (1 - sa)) / a) : 0;
      }
      out[o + 3] = Math.round(a * 255);
    }
  }
  const target = join(OUT, file.slice(SRC.length + 1));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, encodePng(W, H, out));
}
console.log('inked sprites written to', OUT);
