import type { Dir } from '@/assets/lofi/kit';

/**
 * Three original StudyLand directions. Each is a full rendering language
 * (line, shadow, palette, proportion, light) — the shapes underneath are
 * shared so the boards compare like for like.
 */
export const DIRS: Dir[] = [
  {
    id: 'a',
    name: 'A · Inkwood',
    tagline: 'Hand-inked storybook. Warm sepia line with a living wobble, earthy colour, one crisp cel shadow. Paper grain everywhere.',
    notes: ['Line: sepia #4a3226, 2.2 with hand wobble', 'Shadow: hard cel, warm brown 22%', 'Light: upper-left daylight', '≈4 heads tall'],
    ink: '#4a3226',
    inkTint: '#2b1a12',
    lw: 2.2,
    detail: 1.3,
    wobble: 2.2,
    shadeC: '#5a3320',
    shadeOp: 0.2,
    soft: 0,
    hiC: '#fff6e0',
    hiOp: 0.35,
    grain: 0.28,
    headScale: 1,
    body: [1, 1],
    eyes: 'oval',
    paper: '#f3ead7',
    cast: [
      { name: 'Mina', skin: '#f2cba8', hair: '#4a2c22', hairStyle: 'long', top: '#d9a441', inner: '#f4ecd8', topKind: 'cardigan', bottom: '#41566b', bottomKind: 'skirt', shoe: '#5b3a2b', sock: '#f4ecd8', extra: 'clip', extraC: '#c2643a' },
      { name: 'Ama', skin: '#8d5a3c', hair: '#2a1b16', hairStyle: 'bun', top: '#c2643a', inner: '#f4ecd8', topKind: 'sweater', bottom: '#e6d6b4', bottomKind: 'wide', shoe: '#efe6d6', sock: '#f4ecd8' },
      { name: 'Theo', skin: '#f5d6bd', hair: '#7a4a2a', hairStyle: 'messy', top: '#3f7f7a', inner: '#f4ecd8', topKind: 'hoodie', bottom: '#4a5f86', bottomKind: 'jeans', shoe: '#efe6d6', sock: '#f4ecd8', extra: 'glasses', extraC: '#4a3226' },
      { name: 'Ren', skin: '#c98e64', hair: '#2e211b', hairStyle: 'short', top: '#7d8b4f', inner: '#efe3c8', topKind: 'jacket', bottom: '#5b4636', bottomKind: 'chinos', shoe: '#3a2a22', sock: '#efe3c8', extra: 'beanie', extraC: '#b5543a' },
    ],
    pets: { cat: '#e09a5a', catMark: '#b86b35', bunny: '#f1e6d6', bunnyIn: '#e8aea0', fox: '#d9743a', foxBelly: '#f6ead6', foxDark: '#4a2c22', panda: '#f4efe4', pandaDark: '#3a2f2a', frog: '#8fae5a', frogBelly: '#e8e3b4', stone: '#a9a196', nose: '#c8786a' },
    scene: {
      wall: '#efd9b0', wallLow: '#8a9a6a', trim: '#f6ecd6', floor: '#b9814e', floorDark: '#9a6a3e', rug: '#c2643a', rugEdge: '#e8c98a',
      wood: '#a8703f', woodDark: '#7d4f2c', sky: '#a9cfd8', skyLow: '#f3e6c4', window: '#cde3e2', lamp: '#d9a441', glow: '#ffd98a',
      leaf: '#7a9a4a', leafDark: '#557336', grass: '#9cb85e', grassDark: '#7c9a46', hill: '#b4c77a', hillFar: '#c9d3a0',
      path: '#e3c99a', water: '#8cc3c4', roof: '#b5543a', roofDark: '#8a3d2a', plaster: '#f4e6c8', door: '#3f7f7a',
      flowers: ['#e8836b', '#f2c14e', '#f4ecd8', '#b07cc6'], book: ['#c2643a', '#3f7f7a', '#d9a441', '#41566b', '#8a9a6a'], night: false,
    },
  },
  {
    id: 'b',
    name: 'B · Dusk Lofi',
    tagline: 'Late-evening lofi. No black line — every shape is edged in a deeper tint of itself. Airbrushed violet shadows, warm lamp rim light, muted calm palette.',
    notes: ['Line: self-tinted, 1.5, clean', 'Shadow: soft airbrush, violet 26%', 'Light: warm desk lamp + cool window', '≈4.3 heads, slimmer'],
    ink: null,
    inkTint: '#2a2140',
    lw: 1.5,
    detail: 1,
    wobble: 0,
    shadeC: '#3c2f5c',
    shadeOp: 0.26,
    soft: 2.2,
    hiC: '#ffc98a',
    hiOp: 0.4,
    grain: 0.1,
    headScale: 0.93,
    body: [0.94, 1.07],
    eyes: 'lidded',
    paper: '#e8e5ef',
    cast: [
      { name: 'Mina', skin: '#f3d2c2', hair: '#3b2f4a', hairStyle: 'long', top: '#9c8fc4', inner: '#f2ece6', topKind: 'cardigan', bottom: '#4b5578', bottomKind: 'skirt', shoe: '#3b3348', sock: '#f2ece6', extra: 'clip', extraC: '#f2b66d' },
      { name: 'Ama', skin: '#8a5d4e', hair: '#231b24', hairStyle: 'bun', top: '#d49a9f', inner: '#f2ece6', topKind: 'sweater', bottom: '#5e7196', bottomKind: 'wide', shoe: '#ece6ee', sock: '#f2ece6' },
      { name: 'Theo', skin: '#f6dccf', hair: '#5a4250', hairStyle: 'messy', top: '#5e7196', inner: '#f2ece6', topKind: 'hoodie', bottom: '#3b4258', bottomKind: 'jeans', shoe: '#ece6ee', sock: '#f2ece6', extra: 'glasses', extraC: '#2a2140' },
      { name: 'Ren', skin: '#c99883', hair: '#2a2130', hairStyle: 'short', top: '#8fa89b', inner: '#f2ece6', topKind: 'jacket', bottom: '#57506a', bottomKind: 'chinos', shoe: '#2f2a3a', sock: '#f2ece6', extra: 'beanie', extraC: '#f2b66d' },
    ],
    pets: { cat: '#4a4458', catMark: '#38324a', bunny: '#ece6ee', bunnyIn: '#e3b0b8', fox: '#d98a5a', foxBelly: '#f4ece6', foxDark: '#3a2f3a', panda: '#f2eef0', pandaDark: '#2f2a3a', frog: '#8fa89b', frogBelly: '#e4e8cf', stone: '#8d8a9e', nose: '#d0909a' },
    scene: {
      wall: '#6a6a92', wallLow: '#4d4f74', trim: '#8384a8', floor: '#5a4a5e', floorDark: '#463a4c', rug: '#9c8fc4', rugEdge: '#c9bfe0',
      wood: '#8a6a6a', woodDark: '#644a52', sky: '#2e3560', skyLow: '#d99a8a', window: '#3a4374', lamp: '#f2b66d', glow: '#ffc98a',
      leaf: '#6f8f86', leafDark: '#4f6c68', grass: '#6f8a80', grassDark: '#566e6a', hill: '#5e6f80', hillFar: '#7c7f9c',
      path: '#b9a2a2', water: '#7f8fb8', roof: '#6a5a8a', roofDark: '#4a3f68', plaster: '#d9cfd8', door: '#8a6a6a',
      flowers: ['#f2b66d', '#d49a9f', '#c9bfe0', '#f2ece6'], book: ['#d49a9f', '#8fa89b', '#f2b66d', '#9c8fc4', '#5e7196'], night: true,
    },
  },
  {
    id: 'c',
    name: 'C · Meadow',
    tagline: 'Bright picture-book. Fine charcoal line, flat soft pastels with only a whisper of shadow, rounder friendlier proportions, gouache grain.',
    notes: ['Line: charcoal #3a3330, 1.3', 'Shadow: minimal flat 10%', 'Light: high noon, soft', '≈3.6 heads, rounder'],
    ink: '#3a3330',
    inkTint: '#1a1614',
    lw: 1.35,
    detail: 0.9,
    wobble: 0.8,
    shadeC: '#3a3330',
    shadeOp: 0.1,
    soft: 0,
    hiC: '#ffffff',
    hiOp: 0.45,
    grain: 0.2,
    headScale: 1.12,
    body: [1.06, 0.92],
    eyes: 'dot',
    paper: '#fbf6ea',
    cast: [
      { name: 'Mina', skin: '#fde0c8', hair: '#6b4a3a', hairStyle: 'long', top: '#f6dc8c', inner: '#fffaf0', topKind: 'cardigan', bottom: '#a9cbe8', bottomKind: 'skirt', shoe: '#c98f6b', sock: '#fffaf0', extra: 'clip', extraC: '#f3a08c' },
      { name: 'Ama', skin: '#a8714f', hair: '#3a2a24', hairStyle: 'bun', top: '#f3a08c', inner: '#fffaf0', topKind: 'sweater', bottom: '#fbf4e4', bottomKind: 'wide', shoe: '#a9d8c0', sock: '#fffaf0' },
      { name: 'Theo', skin: '#fbe6d6', hair: '#b0784a', hairStyle: 'messy', top: '#a9d8c0', inner: '#fffaf0', topKind: 'hoodie', bottom: '#7f9cc4', bottomKind: 'jeans', shoe: '#fbf4e4', sock: '#fffaf0', extra: 'glasses', extraC: '#3a3330' },
      { name: 'Ren', skin: '#e0ab84', hair: '#4a3a32', hairStyle: 'short', top: '#a9cbe8', inner: '#fffaf0', topKind: 'jacket', bottom: '#e8c98a', bottomKind: 'chinos', shoe: '#6b4a3a', sock: '#fffaf0', extra: 'beanie', extraC: '#f6dc8c' },
    ],
    pets: { cat: '#f4b77a', catMark: '#e0965a', bunny: '#fffaf0', bunnyIn: '#f6c2c0', fox: '#f09a5e', foxBelly: '#fffaf0', foxDark: '#6b4a3a', panda: '#fffaf0', pandaDark: '#4a4240', frog: '#a9d08a', frogBelly: '#f4f0c0', stone: '#c9c3b8', nose: '#f09a9a' },
    scene: {
      wall: '#fbeed4', wallLow: '#bfe0cc', trim: '#fffaf0', floor: '#e8c49a', floorDark: '#d8ad80', rug: '#a9cbe8', rugEdge: '#fffaf0',
      wood: '#e0a878', woodDark: '#c48a5a', sky: '#bfe2f2', skyLow: '#f2f6e6', window: '#d6eef6', lamp: '#f6dc8c', glow: '#fff2b0',
      leaf: '#a9d08a', leafDark: '#86b46c', grass: '#bfe09a', grassDark: '#9ccc7a', hill: '#cfe8a8', hillFar: '#dff0c4',
      path: '#f6e6c4', water: '#a9d8e8', roof: '#f3a08c', roofDark: '#e0806a', plaster: '#fffaf0', door: '#a9d8c0',
      flowers: ['#f3a08c', '#f6dc8c', '#fffaf0', '#c9b0e8'], book: ['#f3a08c', '#a9d8c0', '#f6dc8c', '#a9cbe8', '#c9b0e8'], night: false,
    },
  },
];

const B = DIRS[1];

/** Chosen direction, night mode: B refined — a whisper of hand-drawn wobble, fashion pass on the cast. */
export const LOFI_NIGHT: Dir = {
  ...B,
  id: 'ln',
  name: 'Dusk Lofi · night',
  wobble: 0.7,
  grain: 0.12,
  cast: [
    { name: 'Mina', skin: '#f3d2c2', hair: '#3b2f4a', hairStyle: 'long', top: '#a99cc8', inner: '#f4eee8', topKind: 'cardigan', bottom: '#454e6e', bottomKind: 'skirt', shoe: '#2f2a36', sock: '#f4eee8', extra: 'clip', extraC: '#e9b072' },
    { name: 'Ama', skin: '#8a5d4e', hair: '#231b24', hairStyle: 'bun', top: '#d7a3a2', inner: '#f4eee8', topKind: 'sweater', bottom: '#6b7aa0', bottomKind: 'wide', shoe: '#efe9e4', sock: '#f4eee8' },
    { name: 'Theo', skin: '#f6dccf', hair: '#5a4250', hairStyle: 'messy', top: '#c7a27a', inner: '#f4eee8', topKind: 'jacket', bottom: '#3d4560', bottomKind: 'jeans', shoe: '#efe9e4', sock: '#f4eee8', extra: 'glasses', extraC: '#2a2140' },
    { name: 'Ren', skin: '#c99883', hair: '#2a2130', hairStyle: 'short', top: '#8fa89b', inner: '#f4eee8', topKind: 'hoodie', bottom: '#57506a', bottomKind: 'chinos', shoe: '#2f2a3a', sock: '#f4eee8', extra: 'beanie', extraC: '#e9b072' },
  ],
};

/** Chosen direction, day mode: same line and shapes, warm muted daylight — never bright or saturated. */
export const LOFI_DAY: Dir = {
  ...LOFI_NIGHT,
  id: 'ld',
  name: 'Dusk Lofi · day',
  shadeC: '#6a4a5a',
  shadeOp: 0.2,
  hiC: '#fff1d6',
  hiOp: 0.45,
  paper: '#f4efe8',
  pets: { ...B.pets, cat: '#d9a77a', catMark: '#b7865c' },
  scene: {
    wall: '#ece2d4', wallLow: '#c9c3d6', trim: '#f6f0e6', floor: '#c7a487', floorDark: '#ad8a6e', rug: '#cfa9a8', rugEdge: '#f1e3d8',
    wood: '#b08a72', woodDark: '#8a6a5a', sky: '#c9dbe4', skyLow: '#f3e4cf', window: '#dce8ec', lamp: '#e9b072', glow: '#ffe2b0',
    leaf: '#8fa89b', leafDark: '#6f8a80', grass: '#b5c4a4', grassDark: '#98aa8a', hill: '#b9c6b4', hillFar: '#d3d6d8',
    path: '#e6d6c4', water: '#a9bccf', roof: '#a58fae', roofDark: '#7f6c8a', plaster: '#f4ede4', door: '#9c8fc4',
    flowers: ['#e9b072', '#d7a3a2', '#c9bfe0', '#f4eee8'], book: ['#d7a3a2', '#8fa89b', '#e9b072', '#a99cc8', '#6b7aa0'], night: false,
  },
};

LOFI_NIGHT.pets = { ...B.pets, cat: '#d9a77a', catMark: '#b7865c' };
LOFI_NIGHT.scene = { ...B.scene, wall: '#5f6088', wallLow: '#4a4c70', floor: '#5c4b5c', sky: '#2c3460', skyLow: '#c98f86' };
