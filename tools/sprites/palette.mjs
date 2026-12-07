// Recolours CC0 kit colours into the StudyLand palette (docs/ASSET_STYLE_GUIDE.md §5).
// Each source colour is matched to a family anchor; the family's target colour is
// used, keeping the source's lightness offset so baked gradients survive.

const hex = (h) => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Default family targets; scenes override with `tint: { roof: '#…', wall: '#…', … }`. */
export const DEFAULTS = {
  roof: '#e98aa9', // rose shingles
  roofAlt: '#8fb9a3', // sage shingles
  wall: '#fff6ea', // cream plaster
  stone: '#d8cfc4', // warm stone
  stoneDark: '#b4a899',
  wood: '#d9a077', // honey
  woodLight: '#ecc39a',
  cream: '#fbe6cc',
  blue: '#8fb3e0',
  woodDark: '#a8775a', // walnut beams
  sand: '#f1d6b0',
  leaf: '#76c47f',
  leafDark: '#4f9f6a',
  leafFall: '#f2a65a',
  grass: '#94d47a',
  glass: '#bfe3f2',
  metal: '#5d5a63',
  water: '#9fd8f0',
  accent: '#ef6f86',
  gold: '#f2bd4b',
  lilac: '#c6b3f2',
  white: '#fffaf3',
};

// Fantasy Town Kit colormap families (anchor colours sampled from colormap.png)
const FAMILIES = [
  ['roof', ['f3545a', 'c3495c']],
  ['accent', ['cf534f', 'ff6d40', 'f378f0', 'f278f0']],
  ['roofAlt', ['51b296', '65c7b2']],
  ['woodLight', ['f1976c', 'f0976c', 'eeba88', 'f2bf99', 'f1be98']],
  ['wood', ['ff9e44', 'ff7e44', 'c58262', 'd68e6c']],
  ['gold', ['ffc044', 'ffd566']],
  ['woodDark', ['b06041', 'af6041', '9a5942', 'ad684f']],
  ['wall', ['c5cef7', 'ffffff', 'fefeff']],
  ['stone', ['a0a8c9']],
  ['stoneDark', ['868ba1', '858aa0']],
  ['cream', ['fde4c7', 'fde4c6', 'f1d0b2']],
  ['metal', ['4f5260', '545867', '38383d', '474752']],
  ['leaf', ['61cb8b', '60ca8b', '51b985', '51b885']],
  ['glass', ['d0e8ff', 'cfe7ff']],
  ['blue', ['6794d9']],
  ['lilac', ['a878e8', 'a778e8']],
].flatMap(([fam, list]) => list.map((h) => ({ fam, c: hex(h), hsl: rgb2hsl(hex(h)) })));

// Nature Kit material names → family
const MATERIALS = {
  leafsGreen: 'leaf',
  leafsDark: 'leafDark',
  leafsFall: 'leafFall',
  grass: 'grass',
  stone: 'stone',
  stoneDark: 'stoneDark',
  water: 'water',
  wood: 'wood',
  woodBark: 'woodDark',
  woodBarkDark: 'woodDark',
  woodDark: 'woodDark',
  woodInner: 'sand',
  woodBirch: 'white',
  dirt: 'wood',
  dirtDark: 'woodDark',
  colorRed: 'accent',
  colorRedDark: 'accent',
  colorPurple: 'lilac',
  colorYellow: 'gold',
  colorWhite: 'white',
  colorTan: 'sand',
  corn: 'gold',
  // Furniture Kit (prefixed by the loader so they never touch the other kits)
  'furniture.wood': 'wood',
  'furniture.woodDark': 'woodDark',
  'furniture.metal': 'metal',
  'furniture.metalDark': 'metal',
  'furniture.metalMedium': 'stoneDark',
  'furniture.metalLight': 'stone',
  'furniture.carpet': 'accent',
  'furniture.carpetWhite': 'cream',
  'furniture.carpetBlue': 'blue',
  'furniture.carpetDarker': 'woodDark',
  'furniture.glass': 'glass',
  'furniture.lamp': 'cream',
  'furniture.plant': 'leaf',
  'furniture._defaultMat': 'white',
  'furniture.fur': 'sand',
};

const cache = new Map();
/** rgb (0-255 floats) → treated rgb. `strip` = { top, t } for palette-atlas textures. */
export function treat(rgb, matName, tint = {}, strip = null) {
  const key = `${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])}|${matName}|${JSON.stringify(tint)}|${strip ? strip.top.join(',') + ':' + strip.t.toFixed(2) : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let fam = MATERIALS[matName];
  let dl = 0;
  const ref = strip ? strip.top : rgb;
  if (!fam) {
    let best = Infinity;
    for (const f of FAMILIES) {
      const d = (f.c[0] - ref[0]) ** 2 + (f.c[1] - ref[1]) ** 2 + (f.c[2] - ref[2]) ** 2;
      if (d < best) { best = d; fam = f.fam; }
    }
  }
  // keep a gentle version of the atlas gradient (lighter at the top of each strip)
  if (strip) dl = (0.5 - strip.t) * 0.09;
  const target = (fam === 'roofAlt' ? tint.roofAlt ?? tint.roof : tint[fam]) ?? DEFAULTS[fam === 'roofAlt' ? 'roof' : fam] ?? null;
  let out;
  if (target) {
    const t = rgb2hsl(hex(target));
    out = hsl2rgb([t[0], t[1], Math.max(0, Math.min(1, t[2] + dl))]);
  } else out = rgb;
  // warm pastel finish: 6% toward StudyLand cream
  out = out.map((v, i) => v * 0.94 + [255, 246, 232][i] * 0.06);
  cache.set(key, out);
  return out;
}
