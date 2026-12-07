// Sprite scene definitions. Model refs are "<kit>:<model>"; positions in tiles
// (x → engine +x, z → engine +y, y up). rot = quarter turns around the vertical
// axis; s may be [sx, sy, sz] (negative = mirror). Buildings are original
// StudyLand designs assembled from the Fantasy Town Kit's modular pieces.
export const KITS = {
  town: 'fantasy-town-kit/x/Models/OBJ format',
  nature: 'nature-kit/x/Models/OBJ format',
  furniture: 'furniture-kit/x/Models/OBJ format',
};

const T = (m) => `town:${m}`;
const N = (m) => `nature:${m}`;
const SIDE_ROT = { '+x': 0, '-z': 1, '-x': 2, '+z': 3 };
const cells = (n) => [...Array(n).keys()];

/** A wall-mounted piece (walls, fences, banners…) on one side of a cell. */
const edge = (m, cx, cz, side, y = 0, extra = {}) => ({ m: T(m), at: [cx + 0.5, y, cz + 0.5], rot: SIDE_ROT[side], ...extra });

/**
 * Modular house. Origin = back corner of the footprint; ridge along x.
 * front/side: per floor, per cell wall piece names for the +z / +x faces.
 * wood: boolean or per-floor booleans. stage: foundation | walls | done.
 */
function house({
  w = 2, d = 2, floors = 1, wood = false, front = [], side = [], back = [], roofWin = [], chimney, stage = 'done', ox = 0, oz = 0, high = true, roof = true,
}) {
  const parts = [];
  const isWood = (f) => (Array.isArray(wood) ? wood[f] ?? wood[wood.length - 1] : wood);
  const piece = (name, f) => (name.startsWith('wall') && isWood(f) ? name.replace(/^wall/, 'wall-wood') : name);
  for (const i of cells(w)) for (const j of cells(d)) parts.push({ m: T('planks'), at: [ox + i + 0.5, 0, oz + j + 0.5], tint: { wood: '#d8cbbb', woodDark: '#b9ab9b' } });
  if (stage === 'foundation') return parts;
  const lift = 0.06;
  const top = stage === 'walls' ? 1 : floors;
  for (let f = 0; f < top; f++) {
    const y = f + lift;
    const fr = front[f] ?? front[front.length - 1] ?? [];
    const sd = side[f] ?? side[side.length - 1] ?? [];
    const bk = back[f] ?? [];
    for (const i of cells(w)) {
      parts.push(edge(piece(fr[i] ?? 'wall', f), ox + i, oz + d - 1, '+z', y));
      parts.push(edge(piece(bk[i] ?? 'wall', f), ox + i, oz, '-z', y));
    }
    for (const j of cells(d)) {
      parts.push(edge(piece(sd[j] ?? 'wall', f), ox + w - 1, oz + j, '+x', y));
      parts.push(edge(piece('wall', f), ox, oz + j, '-x', y));
    }
    if (f > 0) for (const i of cells(w)) for (const j of cells(d)) parts.push({ m: T('planks'), at: [ox + i + 0.5, y - 0.04, oz + j + 0.5], s: [1, 0.6, 1] });
  }
  if (stage === 'walls' || !roof) return parts;
  const ry = floors + lift;
  const R = (n) => (high ? n.replace('roof-', 'roof-high-').replace(/^roof$/, 'roof-high') : n);
  if (d === 1) {
    for (const i of cells(w)) parts.push({ m: T(R('roof-gable')), at: [ox + i + 0.5, ry, oz + 0.5] });
  } else {
    for (const i of cells(w)) {
      parts.push({ m: T(roofWin.includes(i) ? R('roof-window') : R('roof')), at: [ox + i + 0.5, ry, oz + 1.5], rot: 1 });
      parts.push({ m: T(R('roof')), at: [ox + i + 0.5, ry, oz + 0.5], rot: 3 });
    }
  }
  // the roof pieces' gable apex uses the atlas's ivy strip; keep it timber
  for (const p of parts) if (p.m.includes(':roof')) p.tint = { leaf: '#a8775a', ...(p.tint ?? {}) };
  if (chimney != null) parts.push({ m: T('chimney'), at: [ox + chimney + 0.2, ry + (high ? 0.3 : 0.1), oz + d * 0.5 - 0.3] });
  return parts;
}

/** Square tower with a pyramid roof. */
function tower({ x = 0, z = 0, floors = 3, front = [], side = [], wood = false, cap = 'roof-high-point' }) {
  return [...house({ w: 1, d: 1, floors, wood, front, side, ox: x, oz: z, roof: false }), { m: T(cap), at: [x + 0.5, floors + 0.06, z + 0.5], tint: { leaf: '#a8775a' } }];
}

const flowerBed = (x, z, kinds = ['flower_redA', 'flower_yellowB', 'flower_purpleA', 'flower_redB']) =>
  kinds.map((k, i) => ({ m: N(k), at: [x + i * 0.17, 0, z + (i % 2) * 0.1], s: 1.5 }));
const bush = (x, z, s = 1.6, kind = 'plant_bushDetailed') => ({ m: N(kind), at: [x, 0, z], s });
const lantern = (x, z, s = 0.62) => ({ m: T('lantern'), at: [x, 0, z], s });
const PAVE = { wood: '#d8cbbb', woodDark: '#b9ab9b' };

/* ───────────── civic buildings (footprints match src/features/town/layout.ts) ───────────── */
const CIVIC = [
  {
    name: 'town/library',
    tint: { roof: '#8eaad0', wall: '#f8ead3' },
    parts: [
      ...house({
        w: 4, d: 2, floors: 2,
        front: [['wall-window-glass', 'wall-doorway-round', 'wall-door', 'wall-window-glass'], ['wall-window-round', 'wall-window-shutters', 'wall-window-shutters', 'wall-window-round']],
        side: [['wall-window-glass', 'wall-window-glass'], ['wall-window-round', 'wall-window-round']],
        roofWin: [0, 3], chimney: 3,
      }),
      edge('banner-green', 1, 2, '-z', 0.2), edge('banner-green', 2, 2, '-z', 0.2),
      lantern(1.0, 2.55), lantern(3.0, 2.55),
      bush(0.4, 2.45), bush(3.6, 2.45), ...flowerBed(0.25, 2.75), ...flowerBed(3.2, 2.75),
      { m: T('planks'), at: [1.5, 0, 2.35], s: [1, 1, 0.7], tint: PAVE },
      { m: T('planks'), at: [2.5, 0, 2.35], s: [1, 1, 0.7], tint: PAVE },
    ],
  },
  {
    name: 'town/university',
    tint: { roof: '#7f9fd6', wall: '#fff6ee', stone: '#e3d7c6' },
    parts: [
      ...house({ w: 4, d: 2, floors: 2, front: [['wall-window-glass', 'wall-window-glass', 'wall-window-glass', 'wall-window-glass'], ['wall-window-round']], side: [['wall-window-glass'], ['wall-window-round']], roofWin: [0, 3] }),
      ...tower({ x: 1.5, z: 2, floors: 3, front: [['wall-doorway-round'], ['wall-window-round'], ['wall-window-stone']], side: [['wall-window-small'], ['wall-window-round'], ['wall-window-stone']] }),
      edge('banner-red', 1, 3, '-z', 0.3, { at: [1.3, 0.3, 3.5] }), edge('banner-red', 3, 3, '-z', 0.3, { at: [3.7, 0.3, 3.5] }),
      lantern(1.2, 3.3), lantern(2.8, 3.3), bush(0.4, 2.6), bush(3.7, 2.6), ...flowerBed(0.2, 2.95), ...flowerBed(3.3, 2.95),
      { m: N('statue_column'), at: [0.6, 0, 3.6], s: 0.8 }, { m: N('statue_column'), at: [3.6, 0, 3.6], s: 0.8 },
    ],
  },
  {
    name: 'town/cafe',
    tint: { roof: '#ef9db7', wall: '#fde3ea', accent: '#ef9db7' },
    parts: [
      ...house({ w: 3, d: 2, floors: 1, wood: true, front: [['wall-window-glass', 'wall-door', 'wall-window-glass']], side: [['wall-window-shutters', 'wall-window-glass']], roofWin: [1], chimney: 0 }),
      edge('overhang', 0, 2, '-z'), edge('overhang', 1, 2, '-z'), edge('overhang', 2, 2, '-z'),
      { m: T('stall-bench'), at: [0.55, 0, 2.55], rot: 1 }, { m: T('stall-stool'), at: [0.3, 0, 2.85] }, { m: T('stall-stool'), at: [0.8, 0, 2.85] },
      { m: T('stall-bench'), at: [2.45, 0, 2.55], rot: 1 }, { m: T('stall-stool'), at: [2.2, 0, 2.85] }, { m: T('stall-stool'), at: [2.7, 0, 2.85] },
      { m: N('pot_large'), at: [3.25, 0, 2.25], s: 0.7 }, bush(3.25, 2.25, 1.2),
    ],
  },
  {
    name: 'town/community',
    tint: { roof: '#a993dc', wall: '#ece3fb' },
    parts: [
      ...house({ w: 4, d: 2, floors: 2, front: [['wall-window-shutters', 'wall-doorway-round', 'wall-doorway-round', 'wall-window-shutters'], ['wall-window-round', 'wall-window-glass', 'wall-window-glass', 'wall-window-round']], side: [['wall-window-shutters'], ['wall-window-round']], roofWin: [1, 2], chimney: 0 }),
      edge('banner-green', 0, 2, '-z', 0.3), edge('banner-green', 3, 2, '-z', 0.3),
      lantern(1.0, 2.6), lantern(3.0, 2.6),
      { m: T('stall-bench'), at: [0.5, 0, 3.0], rot: 1 }, { m: T('stall-bench'), at: [3.5, 0, 3.0], rot: 1 },
      bush(0.2, 2.5), bush(3.85, 2.5), ...flowerBed(1.4, 2.9), ...flowerBed(2.2, 2.9),
    ],
  },
  {
    name: 'town/shop',
    tint: { roof: '#e5896f', wall: '#ffe2cf', accent: '#f7a7bf' },
    parts: [
      ...house({ w: 3, d: 2, floors: 2, wood: [false, true], front: [['wall-window-glass', 'wall-doorway-square-wide', 'wall-window-glass'], ['wall-window-shutters', 'wall-window-round', 'wall-window-shutters']], side: [['wall-window-glass'], ['wall-window-shutters']], roofWin: [1], chimney: 2 }),
      edge('overhang', 0, 2, '-z'), edge('overhang', 2, 2, '-z'),
      { m: T('stall-red'), at: [3.5, 0, 2.3], rot: 1, tint: { roof: '#f7a7bf', accent: '#f7a7bf' } },
      { m: T('cart'), at: [0.0, 0, 2.6], rot: 1, s: 0.8 },
      bush(1.5, 2.7, 1.2), ...flowerBed(1.8, 2.65),
    ],
  },
  {
    name: 'town/office',
    tint: { roof: '#f2c35e', wall: '#fff3dd' },
    parts: [
      ...house({ w: 2, d: 2, floors: 1, wood: true, front: [['wall-door', 'wall-window-shutters']], side: [['wall-window-glass', 'wall-window-shutters']] }),
      edge('poles', 2, 0, '-x'), edge('poles', 2, 1, '-x'),
      { m: T('planks'), at: [2.5, 0.06, 1.6], s: [0.8, 3, 0.7] },
      { m: N('log_stack'), at: [2.45, 0, 0.6], s: 1.1 },
      { m: T('cart-high'), at: [0.6, 0, 2.6], rot: 1, s: 0.75 },
      lantern(1.6, 2.35),
    ],
  },
  {
    name: 'town/greenhouse',
    tint: { roof: '#d3eef2', roofAlt: '#d3eef2', wall: '#f3fbff', glass: '#cbeef0', wood: '#e9f3f0', woodDark: '#8fc1a9' },
    parts: [
      ...house({ w: 3, d: 2, floors: 1, front: [['wall-window-glass', 'wall-doorway-square', 'wall-window-glass']], side: [['wall-window-glass', 'wall-window-glass']], back: [['wall-window-glass', 'wall-window-glass', 'wall-window-glass']] }),
      { m: N('pot_large'), at: [0.3, 0, 2.4], s: 0.8 }, bush(0.3, 2.4, 1.4, 'plant_bushLarge'), { m: N('pot_large'), at: [2.7, 0, 2.4], s: 0.8 }, bush(2.7, 2.4, 1.4, 'plant_bushLarge'),
      ...flowerBed(3.2, 0.3, ['flower_redA', 'flower_purpleB', 'flower_yellowA']), ...flowerBed(3.2, 0.9), ...flowerBed(3.2, 1.5, ['flower_yellowC', 'flower_redC', 'flower_purpleC']),
      { m: N('crops_leafsStageB'), at: [3.5, 0, 2.2], s: 0.9 },
    ],
  },
  {
    name: 'town/showcase',
    tint: { roof: '#e98aa9', wall: '#fff8f0', stone: '#e8dccb' },
    parts: [
      ...house({ w: 4, d: 2, floors: 2, front: [['wall-window-glass', 'wall-window-glass', 'wall-window-glass', 'wall-window-glass'], ['wall-window-round']], side: [['wall-window-glass'], ['wall-window-round']], chimney: 0 }),
      ...tower({ x: 1.5, z: 1.5, floors: 4, front: [['wall-doorway-round'], ['wall-window-round'], ['wall-window-stone'], ['wall-window-round']], side: [['wall-window-small'], ['wall-window-round'], ['wall-window-stone'], ['wall-window-round']] }),
      lantern(1.25, 2.85), lantern(2.75, 2.85), bush(0.4, 2.5), bush(3.6, 2.5), ...flowerBed(0.2, 2.85), ...flowerBed(3.3, 2.85),
    ],
  },
  {
    name: 'town/station',
    tint: { roof: '#9a7564', wall: '#f1d2b0' },
    parts: [
      ...house({ w: 2, d: 2, floors: 1, wood: true, front: [['wall-window-glass', 'wall-doorway-square-wide']], side: [['wall-door', 'wall-window-glass']], chimney: 0 }),
      // platform canopy towards the tracks (+x)
      ...[0.5, 1.5, 2.5, 3.5].flatMap((z) => [{ m: T('pillar-wood'), at: [2.75, 0, z + 0.4] }, { m: T('roof-flat'), at: [2.75, 1.02, z + 0.5], s: [0.8, 1, 1] }]),
      { m: T('stall-bench'), at: [2.55, 0, 2.9] }, { m: T('stall-bench'), at: [2.55, 0, 3.9] },
      lantern(2.95, 2.5, 0.55), { m: T('cart'), at: [0.8, 0, 3.0], s: 0.75 }, bush(0.2, 2.5),
    ],
  },
  {
    name: 'town/beachcafe',
    tint: { roof: '#f5b9cc', wall: '#e2f1fa', accent: '#9fd3f0' },
    parts: [
      ...house({ w: 3, d: 1, floors: 1, wood: true, front: [['wall-window-glass', 'wall-doorway-square-wide', 'wall-window-glass']], side: [['wall-window-shutters']] }),
      edge('overhang', 0, 1, '-z'), edge('overhang', 1, 1, '-z'), edge('overhang', 2, 1, '-z'),
      { m: T('stall-bench'), at: [0.6, 0, 1.55], rot: 1 }, { m: T('stall-stool'), at: [0.35, 0, 1.8] }, { m: T('stall-stool'), at: [0.85, 0, 1.8] },
      { m: T('stall-green'), at: [3.45, 0, 0.6], rot: 1, tint: { roofAlt: '#9fd3f0', roof: '#9fd3f0' } },
      { m: N('tree_palmShort'), at: [-0.2, 0, 1.4], s: 1.1 },
    ],
  },
];

/* ───────────── homes: six architectures, not recolours ───────────── */
const HOMES = [
  {
    name: 'home/cottage-rose',
    tint: { roof: '#ef9db7', wall: '#fff3e2' },
    parts: [...house({ w: 2, d: 2, front: [['wall-door', 'wall-window-shutters']], side: [['wall-window-round', 'wall-window-shutters']], roofWin: [1], chimney: 0 }), bush(2.25, 2.2, 1.3), ...flowerBed(1.0, 2.25), lantern(0.1, 2.15, 0.55)],
  },
  {
    name: 'home/cabin-sage',
    tint: { roof: '#86bf9b', wall: '#eef7ec', wood: '#d39a6c' },
    parts: [...house({ w: 2, d: 2, wood: true, front: [['wall-window-small', 'wall-door']], side: [['wall-window-shutters', 'wall-window-small']], chimney: 1 }), { m: N('log_stack'), at: [2.3, 0, 0.6], s: 0.9 }, { m: N('stump_round'), at: [0.3, 0, 2.4], s: 1.2 }, bush(1.0, 2.3, 1.2)],
  },
  {
    name: 'home/twostory-sky',
    tint: { roof: '#8eaad0', wall: '#eaf4fb' },
    parts: [...house({ w: 2, d: 2, floors: 2, front: [['wall-door', 'wall-window-glass'], ['wall-window-shutters', 'wall-window-shutters']], side: [['wall-window-glass'], ['wall-window-round']], chimney: 1 }), bush(0.2, 2.3, 1.3), ...flowerBed(1.2, 2.3), lantern(0.65, 2.15, 0.55)],
  },
  {
    name: 'home/garden-butter',
    tint: { roof: '#f2c35e', wall: '#fff6dc' },
    parts: [
      ...house({ w: 2, d: 1, wood: true, front: [['wall-door', 'wall-window-shutters']], side: [['wall-window-round']] }),
      ...flowerBed(0.1, 1.35), ...flowerBed(1.0, 1.35, ['flower_yellowA', 'flower_purpleB', 'flower_redC']),
      edge('fence', 0, 1, '+z', 0, { at: [0.5, 0, 1.6] }), edge('fence', 1, 1, '+z', 0, { at: [1.5, 0, 1.6] }),
      bush(2.2, 0.5, 1.4), { m: N('tree_fat'), at: [2.35, 0, 1.4], s: 0.7, tint: { leaf: '#f5b9cc', leafDark: '#ee9fb8' } },
    ],
  },
  {
    name: 'home/victorian-lilac',
    tint: { roof: '#a993dc', wall: '#f4edff' },
    parts: [
      ...house({ w: 2, d: 2, floors: 2, front: [['wall-window-glass', 'wall-door'], ['wall-window-round', 'wall-window-shutters']], side: [['wall-window-shutters'], ['wall-window-round']], roofWin: [0] }),
      ...flowerBed(0.1, 2.3), lantern(2.2, 2.2, 0.55), bush(2.3, 1.2, 1.2),
    ],
  },
  {
    name: 'home/cottage-peach',
    tint: { roof: '#e5896f', wall: '#ffe7d6' },
    parts: [...house({ w: 2, d: 2, front: [['wall-window-shutters', 'wall-door']], side: [['wall-window-shutters', 'wall-window-shutters']], chimney: 1, high: false }), ...flowerBed(0.1, 2.25), bush(2.25, 2.0, 1.3), { m: N('pot_large'), at: [1.95, 0, 2.3], s: 0.5 }],
  },
];

/* construction stages for a plot that is being built */
const STAGES = ['foundation', 'walls', 'done'].map((stage) => ({
  name: `home/stage-${stage === 'done' ? 'roof' : stage}`,
  tint: { roof: '#ef9db7', wall: '#fff3e2' },
  parts: [
    ...house({ w: 2, d: 2, stage, front: [['wall-door', 'wall-window-shutters']], side: [['wall-window-round', 'wall-window-shutters']] }),
    edge('poles', 1, 1, '+x', 0, { at: [2.6, 0, 1.5] }), edge('poles', 1, 0, '+x', 0, { at: [2.6, 0, 0.5] }),
    { m: N('log_stack'), at: [2.6, 0, 2.4], s: 0.8 },
    { m: T('planks'), at: [0.6, 0.0, 2.55], s: [0.7, 3, 0.5] },
  ],
}));

/* ───────────── nature & props ───────────── */
const TREES = {
  round: { kind: 'tree_default', tint: {}, s: 1.15 },
  oak: { kind: 'tree_oak', tint: {}, s: 1.5 },
  blossom: { kind: 'tree_fat', tint: { leaf: '#f6b7cb', leafDark: '#ee9fb8' }, s: 1.25 },
  fruit: { kind: 'tree_detailed', tint: { leaf: '#7cc47a' }, s: 1.2 },
  birch: { kind: 'tree_thin', tint: { leaf: '#a9d77a', white: '#fbf6ee' }, s: 1.2 },
  pine: { kind: 'tree_pineRoundA', tint: { leaf: '#5fae7c', leafDark: '#4a9469' }, s: 1.15 },
  tallpine: { kind: 'tree_pineTallA_detailed', tint: { leaf: '#5fae7c', leafDark: '#4a9469' }, s: 1.4 },
  autumn: { kind: 'tree_default_fall', tint: { leafFall: '#f2a65a' }, s: 1.15 },
  palm: { kind: 'tree_palmTall', tint: {}, s: 1.1 },
};
const NATURE = [
  ...Object.entries(TREES).map(([k, v]) => ({ name: `nature/tree-${k}`, shadow: 0.22, tint: v.tint, parts: [{ m: N(v.kind), at: [0, 0, 0], s: v.s }] })),
  { name: 'nature/bush', shadow: 0.2, parts: [bush(0, 0, 1.5)] },
  { name: 'nature/bush-flower', shadow: 0.2, parts: [bush(0, 0, 1.4), { m: N('flower_redA'), at: [0.12, 0.05, 0.15], s: 1.4 }, { m: N('flower_yellowB'), at: [-0.15, 0.05, 0.12], s: 1.3 }] },
  { name: 'nature/flowers', shadow: 0.12, parts: flowerBed(-0.25, -0.05) },
  { name: 'nature/rock', shadow: 0.2, parts: [{ m: N('rock_largeA'), at: [0, 0, 0], s: 0.8 }, { m: N('rock_smallC'), at: [0.35, 0, 0.3], s: 0.9 }] },
  { name: 'nature/stump', shadow: 0.18, parts: [{ m: N('stump_roundDetailed'), at: [0, 0, 0], s: 1.3 }, { m: N('mushroom_redGroup'), at: [0.25, 0, 0.15], s: 1.2 }] },
  { name: 'nature/lily', shadow: 0, parts: [{ m: N('lily_large'), at: [0, 0, 0], s: 1.6 }] },
  { name: 'nature/canoe', shadow: 0.15, parts: [{ m: N('canoe'), at: [0, 0, 0], s: 1.3, rot: 1 }] },
  { name: 'prop/lantern', shadow: 0.2, parts: [lantern(0, 0, 0.62)] },
  { name: 'prop/bench', shadow: 0.2, parts: [{ m: T('stall-bench'), at: [0, 0, 0], rot: 1 }] },
  { name: 'prop/bench-y', shadow: 0.2, parts: [{ m: T('stall-bench'), at: [0, 0, 0] }] },
  { name: 'prop/stall-rose', shadow: 0.22, tint: { roof: '#f7a7bf', accent: '#f7a7bf' }, parts: [{ m: T('stall-red'), at: [0, 0, 0], rot: 1 }] },
  { name: 'prop/stall-mint', shadow: 0.22, tint: { roof: '#9ed6b7', roofAlt: '#9ed6b7' }, parts: [{ m: T('stall-green'), at: [0, 0, 0], rot: 1 }] },
  { name: 'prop/cart', shadow: 0.2, parts: [{ m: T('cart-high'), at: [0, 0, 0], rot: 1, s: 0.8 }] },
  // landmarks
  {
    name: 'landmark/windmill',
    tint: { roof: '#e5896f', wall: '#fff3e2' },
    parts: [...tower({ floors: 3, front: [['wall-door'], ['wall-window-round'], ['wall-window-small']], side: [['wall-window-small'], ['wall-window-shutters'], ['wall-window-round']] }), ...flowerBed(0.1, 1.25), bush(1.3, 0.4, 1.2), { m: N('log_stack'), at: [1.3, 0, 0.9], s: 0.7 }],
  },
  { name: 'landmark/windmill-sails', camera: 'faceY', shadow: 0, parts: [{ m: T('windmill'), at: [0, 0, 0], rot: 1, s: 0.75 }] },
  {
    name: 'landmark/watermill',
    tint: { roof: '#86bf9b', wall: '#eef7ec' },
    parts: [...house({ w: 1, d: 1, floors: 1, wood: true, front: [['wall-door']], side: [['wall-window-small']] }), { m: T('watermill'), at: [1.3, 0.0, 0.5], s: 0.7 }, bush(-0.1, 1.2, 1.1)],
  },
];

/* ───────────── "Village Garden" catalog collection (house-engine scale) ─────────────
 * Origin = back corner of the item's footprint; 1×1 items are centred at (0.5, 0.5).
 * vscale 1.2 (plus larger uniform scale) nods to the house engine's taller storybook proportions (WALL_H 96). */
const C1 = [0.5, 0, 0.5];
const ITEMS = [
  ['tree-pine', [{ m: N('tree_pineRoundB'), at: C1, s: 1.6 }], { leaf: '#5fae7c', leafDark: '#4a9469' }],
  ['tree-oak', [{ m: N('tree_oak'), at: C1, s: 1.9 }]],
  ['tree-sakura', [{ m: N('tree_fat'), at: C1, s: 1.75 }], { leaf: '#f6b7cb', leafDark: '#ee9fb8' }],
  ['tree-autumn', [{ m: N('tree_default_fall'), at: C1, s: 1.5 }]],
  ['tree-birch', [{ m: N('tree_thin'), at: C1, s: 1.6 }], { leaf: '#a9d77a', white: '#fbf6ee' }],
  ['garden-lantern', [lantern(0.5, 0.5, 0.75)]],
  ['market-stall', [{ m: T('stall-red'), at: C1, rot: 1, s: 0.95 }], { roof: '#f7a7bf', accent: '#f7a7bf' }],
  ['flower-cart', [{ m: T('cart'), at: [0.5, 0, 0.5], rot: 1, s: 0.75 }, ...flowerBed(0.25, 0.4, ['flower_redA', 'flower_yellowB', 'flower_purpleA']).map((p) => ({ ...p, at: [p.at[0], 0.32, p.at[2]], s: 1.3 }))]],
  ['log-pile', [{ m: N('log_stackLarge'), at: C1, s: 1.0 }]],
  ['mossy-stump', [{ m: N('stump_oldTall'), at: C1, s: 1.4 }, { m: N('mushroom_redGroup'), at: [0.8, 0, 0.75], s: 1.4 }, { m: N('mushroom_tan'), at: [0.25, 0, 0.8], s: 1.4 }]],
  ['garden-rocks', [{ m: N('rock_largeB'), at: [0.45, 0, 0.45], s: 0.8 }, { m: N('rock_smallA'), at: [0.8, 0, 0.8], s: 1.0 }, { m: N('grass_large'), at: [0.2, 0, 0.8], s: 1.2 }]],
  ['garden-planter', [{ m: N('pot_large'), at: C1, s: 1.4 }, { m: N('plant_bushDetailed'), at: [0.5, 0.26, 0.5], s: 1.3 }, { m: N('flower_redA'), at: [0.35, 0.3, 0.62], s: 1.6 }, { m: N('flower_yellowB'), at: [0.65, 0.3, 0.55], s: 1.6 }]],
  ['campfire', [{ m: N('campfire_stones'), at: C1, s: 1.4 }, { m: N('log'), at: [0.15, 0, 0.5], s: 0.9, rot: 1 }]],
  ['camp-tent', [{ m: N('tent_detailedOpen'), at: [1, 0, 1], s: 2, rot: 1 }], { white: '#fff3e2', accent: '#ef9db7' }],
  ['pumpkin-patch', [{ m: N('crop_pumpkin'), at: [0.35, 0, 0.4], s: 1.5 }, { m: N('crop_pumpkin'), at: [0.7, 0, 0.7], s: 1.2 }, { m: N('grass_leafs'), at: [0.25, 0, 0.8], s: 1.2 }]],
  ['hedge-row', [{ m: N('plant_bushLarge'), at: [0.55, 0, 0.5], s: [2.3, 2, 2.2] }, { m: N('plant_bushLarge'), at: [1.45, 0, 0.5], s: [2.3, 2.1, 2.2] }]],
];
const ITEM_SCENES = ITEMS.map(([id, parts, tint = {}]) => ({ name: `item/${id}`, vscale: 1.2, shadow: 0.2, tint, parts }));

/* ───────────── Study café furniture (Furniture Kit, café engine scale) ─────────────
 * The café draws 1 tile = 64×32 px like the town; FS scales the kit so a chair seat
 * sits at the café's seat height (≈21 px). Origin = back corner of the footprint. */
const F = (m) => `furniture:${m}`;
const FS = 2.6;
const CAFE_TINT = { wood: '#d9a874', woodDark: '#9a6744', metal: '#5d5a63', cream: '#fff1d6', leaf: '#6fae7c', accent: '#e7a28e', blue: '#8fb3e0' };
const BOOK = ['#c97f6a', '#e6c27a', '#7fa88f', '#9fb6d9', '#d9a1b8', '#8a6f5c', '#f2d3a6', '#6f9e8a'];
const shelfBooks = (x0, width, y, seed) => {
  const out = [];
  let x = x0 + 0.04;
  let k = seed;
  while (x < x0 + width - 0.3) {
    const tint = { woodDark: BOOK[k % 8], leaf: BOOK[(k + 3) % 8], metal: BOOK[(k + 5) % 8] };
    out.push({ m: F('books'), at: [x + 0.39, y, 0.07 + (k % 2) * 0.05], s: [FS, FS * (1 + (k % 3) * 0.12), FS], tint });
    x += 0.3 + (k % 2) * 0.04;
    k += 1;
  }
  return out;
};
const SOFA = FS * 0.85; // lounge pieces a touch smaller than the kit so chibi sitters fit the cushions
const BW = 0.92; // one bookcase column (kit 0.40 wide, squeezed so three fill the café wall)
const CAFE = [
  {
    name: 'cafe/bookcase',
    shadow: 0.12,
    tint: CAFE_TINT,
    parts: [0, 1, 2].flatMap((i) => [
      { m: F('bookcaseOpen'), at: [(i + 1) * BW, 0, 0], s: [BW / 0.4, FS * 1.18, FS] },
      ...[0.13, 0.37, 0.61].flatMap((y, j) => (i === 1 && j === 1 ? [{ m: F('plantSmall2'), at: [i * BW + 0.45, y * FS * 1.18, 0.32], s: FS * 1.2 }] : shelfBooks(i * BW, BW, y * FS * 1.18, i * 3 + j))),
    ]),
  },
  { name: 'cafe/floor-lamp', shadow: 0.12, tint: CAFE_TINT, parts: [{ m: F('lampRoundFloor'), at: [0.06, 0, 0.06], s: FS * 1.15 }] },
  { name: 'cafe/plant-tall', shadow: 0.14, tint: CAFE_TINT, parts: [{ m: F('pottedPlant'), at: [0, 0, 0], s: FS * 1.2 }] },
  { name: 'cafe/plant-mid', shadow: 0.14, tint: CAFE_TINT, parts: [{ m: F('pottedPlant'), at: [0, 0, 0], s: FS * 0.85 }] },
  { name: 'cafe/plant-small', shadow: 0.1, tint: CAFE_TINT, parts: [{ m: F('plantSmall1'), at: [0, 0, 0], s: FS * 1.6 }] },
  { name: 'cafe/coffee-machine', shadow: 0.1, tint: CAFE_TINT, parts: [{ m: F('kitchenCoffeeMachine'), at: [0.25, 0, 0], s: FS * 0.9 }] },
  { name: 'cafe/coat-rack', shadow: 0.12, tint: CAFE_TINT, parts: [{ m: F('coatRackStanding'), at: [0, 0, 0], s: FS }] },
  // ── lounge & café furniture for the full-room café (2026-12) ──
  // Kit models face +z (engine +y); rot 1 turns them to face +x. Origins = back corner of the footprint.
  { name: 'cafe/sofa', shadow: 0.16, tint: { ...CAFE_TINT, cream: '#e9a58f', blue: '#e9a58f' }, parts: [{ m: F('loungeSofa'), at: [0.98 * SOFA, 0, 0], s: SOFA }, { m: F('pillow'), at: [0.3 * SOFA, 0.2 * SOFA, 0.1 * SOFA], s: SOFA * 0.9, tint: { cream: '#f6d58e', blue: '#f6d58e' } }] },
  { name: 'cafe/armchair', shadow: 0.16, tint: { ...CAFE_TINT, cream: '#7fa88f', blue: '#7fa88f' }, parts: [{ m: F('loungeChair'), at: [0, 0, 0], s: SOFA, rot: 1 }] },
  { name: 'cafe/armchair-y', shadow: 0.16, tint: { ...CAFE_TINT, cream: '#e6c27a', blue: '#e6c27a' }, parts: [{ m: F('loungeChair'), at: [0.49 * SOFA, 0, 0], s: SOFA }] },
  { name: 'cafe/armchair-mustard', shadow: 0.16, tint: { ...CAFE_TINT, cream: '#e6c27a', blue: '#e6c27a' }, parts: [{ m: F('loungeChair'), at: [0, 0, 0], s: SOFA, rot: 1 }] },
  { name: 'cafe/coffee-table', shadow: 0.14, tint: CAFE_TINT, parts: [{ m: F('tableCoffee'), at: [0.2 * FS, 0, 0.1 * FS], s: FS }, { m: F('books'), at: [0.34 * FS, 0.23 * FS, 0.12 * FS], s: FS * 1.1, tint: { woodDark: '#c97f6a', leaf: '#e6c27a', metal: '#7fa88f' } }] },
  { name: 'cafe/side-table', shadow: 0.14, tint: CAFE_TINT, parts: [{ m: F('sideTable'), at: [0.26 * FS, 0, 0.01 * FS], s: [FS * 0.5, FS, FS] }, { m: F('lampRoundTable'), at: [0.18 * FS, 0.38 * FS, 0.08 * FS], s: FS, glow: true }] },
  {
    name: 'cafe/barista',
    shadow: 0.12,
    tint: { ...CAFE_TINT, cream: '#f3e3c8', blue: '#7fa88f', metal: '#efe6d8' },
    parts: [
      ...[0, 1, 2, 3].map((i) => ({ m: F(i === 1 ? 'kitchenCabinetDrawer' : 'kitchenCabinet'), at: [(i + 1) * 0.43 * FS, 0, 0], s: FS })),
      { m: F('kitchenCoffeeMachine'), at: [0.43 * FS * 0.75, 0.45 * FS, 0.06 * FS], s: FS * 1.25, tint: { metal: '#5d5a63' } },
      { m: F('kitchenBlender'), at: [0.43 * FS * 2.45, 0.45 * FS, 0.12 * FS], s: FS, tint: { metal: '#5d5a63' } },
      { m: F('toaster'), at: [0.43 * FS * 1.7, 0.45 * FS, 0.12 * FS], s: FS, tint: { metal: '#e7a28e' } },
      { m: F('plantSmall3'), at: [0.43 * FS * 3.6, 0.45 * FS, 0.22 * FS], s: FS * 1.6 },
      { m: F('plantSmall2'), at: [0.43 * FS * 3.2, 0.45 * FS, 0.1 * FS], s: FS * 1.3 },
    ],
  },
  { name: 'cafe/bookcase-low', shadow: 0.12, tint: CAFE_TINT, parts: [{ m: F('bookcaseOpenLow'), at: [0.4 * FS, 0, 0], s: FS }, ...shelfBooks(0, 0.4 * FS, 0.03 * FS, 4).slice(0, 3), ...shelfBooks(0, 0.4 * FS, 0.24 * FS, 1).slice(0, 2)] },
  {
    name: 'cafe/plant-big',
    shadow: 0.14,
    tint: { ...CAFE_TINT, leaf: '#5f9e6e', leafDark: '#3f7a55', stone: '#e8a27f', stoneDark: '#c98462' },
    parts: [
      { m: N('pot_large'), at: [0, 0, 0], s: [1.15, 2.4, 1.15] },
      { m: N('plant_bushDetailed'), at: [0, 0.46, 0], s: [1.25, 1.7, 1.25] },
      { m: N('plant_bushLarge'), at: [0.04, 1.0, -0.02], s: [1.45, 1.9, 1.45] },
      { m: N('plant_bush'), at: [-0.06, 1.38, 0.04], s: [1.0, 1.3, 1.0] },
    ],
  },
  { name: 'cafe/bench', shadow: 0.14, tint: { ...CAFE_TINT, cream: '#e9a58f', blue: '#e9a58f' }, parts: [{ m: F('benchCushion'), at: [0, 0, 0], s: FS * 0.95, rot: 1 }, { m: F('pillow'), at: [0.12 * FS, 0.2 * FS, 0.45 * FS], s: FS * 0.8, rot: 1, tint: { cream: '#f6d58e', blue: '#f6d58e' } }] },
  { name: 'cafe/radio', shadow: 0.08, tint: { ...CAFE_TINT, metal: '#e7a28e' }, parts: [{ m: F('radio'), at: [0.32 * FS * 0.8, 0, 0], s: FS * 0.8 }] },
];

export const SCENES = [...CIVIC, ...HOMES, ...STAGES, ...NATURE, ...ITEM_SCENES, ...CAFE];
