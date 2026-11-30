/**
 * The illustrated shared study environments, described as data for
 * <RoomScene>. Each room lists its seats in assignment order: member #1 takes
 * seats[0], member #2 seats[1], … so everyone in a room sees the same seating.
 * Ambient villagers (NPCs) never take member seats.
 */
import type { ReactNode } from 'react';
import { Box, Top } from '@/assets/draw';
import type { AnimalKind, VillagerLook } from '@/features/town/layout';
import type { VillagerPose } from '@/features/town/villagers';
import {
  Ball3,
  Blanket,
  BookStack,
  CakeStand,
  Chalkboard,
  Cushion,
  Duckling,
  EspressoMachine,
  Globe,
  Laptop,
  Mug,
  Parasol,
  Pole,
  PottingBench,
  Rug,
  SeaBackdrop,
  Skyline,
  StringLights,
  StudyTable,
  Surfboard,
  TableLamp,
  Telescope,
  TrainSeat,
  TreeLine,
  WateringCan,
  type ItemSpec,
  type NpcSpec,
  type PropSpec,
  type RoomSpec,
  type SeatSpec,
} from './kit';

const av = (skin: number, hair: number, hairColor: number, outfit: number, outfitColor: number, accessory = 0): VillagerLook => ({ type: 'avatar', skin, hair, hairColor, outfit, outfitColor, accessory });
const an = (kind: AnimalKind, color?: string): VillagerLook => ({ type: 'animal', kind, color });

/** Small builder so room definitions read like a floor plan. */
function plan() {
  const items: ItemSpec[] = [];
  const seats: SeatSpec[] = [];
  const props: PropSpec[] = [];
  const npcs: NpcSpec[] = [];
  let n = 0;
  return {
    items,
    seats,
    props,
    npcs,
    item(item: string, x: number, y: number, color = 0, rot: 0 | 1 = 0) {
      items.push({ item, x, y, color, rot });
    },
    /** A seat with its own furniture (chair/stool/armchair/beanbag…) centred on (x, y). */
    seat(x: number, y: number, furniture: string | null, opts: { color?: number; z?: number; act?: SeatSpec['act'] } = {}) {
      if (furniture) items.push({ item: furniture, x: x - 0.5, y: y - 0.5, color: opts.color ?? 0 });
      const z = opts.z ?? (furniture === 'beanbag' ? 5 : furniture ? 8 : 1);
      seats.push({ x, y, z, act: opts.act ?? 'desk' });
    },
    prop(x0: number, x1: number, y0: number, y1: number, node: ReactNode, flat = false) {
      props.push({ id: `p${n++}`, x0, x1, y0, y1, node, flat });
    },
    /** Something resting on top of a piece of furniture whose footprint is (x, y, w, d). */
    on(x: number, y: number, w: number, d: number, node: ReactNode) {
      props.push({ id: `p${n++}`, x0: x, x1: x + w, y0: y, y1: y + d, node, bias: 0.05 });
    },
    npc(look: VillagerLook, x: number, y: number, pose: VillagerPose, z = 0) {
      npcs.push({ look, x, y, pose, z });
    },
  };
}

/* ───────── Cozy library ───────── */
function library(): RoomSpec {
  const p = plan();
  [0.2, 1.2, 2.2].forEach((x, i) => p.item('bookshelf', x, 0.15, i % 3));
  [5, 6].forEach((x, i) => p.item('bookshelf', x, 0.15, (i + 1) % 3));
  p.item('bookshelf', 0.15, 1.2, 1);
  p.item('bookshelf', 0.15, 2.2, 2);
  p.item('bookshelf', 0.15, 4.2, 0);
  p.item('plant-ficus', 0.15, 5.05);
  p.item('floor-lamp', 6, 1.3, 1);
  p.prop(1.6, 6.2, 1.6, 5.4, <Rug x={1.6} y={1.6} w={4.6} d={3.8} c="#a8dcb6" />, true);
  for (const ty of [1.9, 4.0]) {
    p.prop(1.8, 4.8, ty, ty + 0.9, <StudyTable x={1.8} y={ty} w={3} d={0.9} c="#c98f5f" />);
    p.on(1.8, ty, 3, 0.9, (
      <g>
        <TableLamp x={2.2} y={ty + 0.3} z={30} />
        <BookStack x={3.3} y={ty + 0.35} z={30} n={3} />
        <TableLamp x={4.4} y={ty + 0.3} z={30} />
        <Mug x={2.8} y={ty + 0.6} z={30} c="#f7a7bf" />
        <Laptop x={3.9} y={ty + 0.6} z={30} />
      </g>
    ));
  }
  [2.3, 3.3, 4.3].forEach((x, i) => p.seat(x, 3.3, 'chair', { color: i % 2 }));
  p.seat(6.1, 3.1, 'armchair', { color: 1, act: 'read' });
  [2.3, 3.3, 4.3].forEach((x, i) => p.seat(x, 5.4, 'chair', { color: (i + 1) % 2 }));
  p.seat(6.1, 4.8, 'armchair', { color: 2, act: 'read' });
  p.seat(1.1, 3.4, 'beanbag', { color: 0, act: 'read' });
  p.npc(an('cat', '#ffd8c2'), 1.5, 1.4, 'read');
  p.npc(an('bear', '#d9a77c'), 5.35, 5.55, 'study', 8);
  p.item('stool', 4.85, 5.05, 1);
  return {
    w: 7,
    d: 6,
    floor: { color: '#e9c08f', pattern: 'herring', accent: '#dcae7b' },
    walls: { back: { color: '#fbeedd', pattern: 'panel', accent: '#e7c9a6' }, left: { color: '#fbeedd', pattern: 'panel', accent: '#e7c9a6' } },
    island: 'grass',
    windows: [
      { wall: 'back', at: 3, span: 2, view: 'garden', shape: 'arch', curtain: '#a8dcb6' },
      { wall: 'left', at: 3, view: 'garden', shape: 'arch' },
    ],
    decor: [{ wall: 'left', at: 5, item: 'clock' }],
    ...p,
    pet: { x: 1.0, y: 5.3 },
  };
}

/* ───────── Garden café ───────── */
function cafe(): RoomSpec {
  const p = plan();
  p.item('counter', 4, 0.15, 0);
  p.item('counter', 5, 0.15, 1);
  p.item('counter', 6, 0.15, 0);
  p.on(4, 0.15, 3, 0.8, (
    <g>
      <EspressoMachine x={4.5} y={0.45} z={40} />
      <CakeStand x={5.5} y={0.45} z={40} />
      <Mug x={6.3} y={0.5} z={40} c="#a8dcb6" />
      <Mug x={6.6} y={0.35} z={40} c="#ffd86b" steam={false} />
    </g>
  ));
  p.item('plant-monstera', 0.2, 0.15);
  p.item('plant-tulips', 0.2, 5);
  p.prop(0.3, 3.8, 0.2, 0.3, <StringLights a={[0.3, 0.22]} b={[3.8, 0.22]} z={90} />);
  const tables: Array<[number, number]> = [
    [1.2, 1.8],
    [3.6, 1.8],
    [1.2, 3.9],
    [3.6, 3.9],
  ];
  tables.forEach(([x, y], i) => {
    p.item('coffee-table', x, y, i % 2);
    p.on(x, y, 1, 1, <Mug x={x + 0.3} y={y + 0.62} z={20} c={['#f7a7bf', '#fffaf3', '#a8dcb6', '#ffd86b'][i]} />);
  });
  tables.forEach(([x, y], i) => {
    p.seat(x + 0.5, y + 1.35, 'chair', { color: i % 3, act: 'chat' });
    p.seat(x + 1.4, y + 0.5, 'chair', { color: (i + 1) % 3, act: 'chat' });
  });
  p.seat(4.5, 1.25, 'stool', { color: 1 });
  p.seat(5.5, 1.25, 'stool', { color: 2 });
  p.npc(an('bear', '#d9a77c'), 6.55, 1.45, 'sip');
  p.item('stool', 5.8, 2.9, 0);
  p.npc(an('bunny'), 6.3, 3.4, 'read', 8);
  p.prop(6.0, 6.6, 5.0, 5.6, <Cushion x={6.3} y={5.3} c="#f7a7bf" />);
  p.npc(an('cat', '#c9c3bd'), 6.3, 5.3, 'nap', 5);
  return {
    w: 7,
    d: 6,
    floor: { color: '#fff3e6', pattern: 'checker', accent: '#f9d4dd' },
    walls: { back: { color: '#ffe3d3', pattern: 'stripe', accent: '#ffd0bb' }, left: { color: '#ffe3d3', pattern: 'stripe', accent: '#ffd0bb' } },
    island: 'grass',
    windows: [
      { wall: 'back', at: 1, span: 2, view: 'garden', curtain: '#a8dcb6' },
      { wall: 'left', at: 2, span: 2, view: 'garden', curtain: '#a8dcb6' },
    ],
    decor: [{ wall: 'back', at: 4, draw: <Chalkboard len={3} h={96} lines="menu" /> }, { wall: 'left', at: 5, item: 'painting' }],
    ...p,
    pet: { x: 0.8, y: 4.2 },
  };
}

/* ───────── Classroom ───────── */
function classroom(): RoomSpec {
  const p = plan();
  p.item('bookcase-low', 5.4, 0.15, 1);
  p.on(5.4, 0.15, 2, 0.7, <Globe x={6.8} y={0.5} z={40} />);
  p.item('desk', 6.2, 2.4, 2, 1);
  p.on(6.2, 2.4, 1, 2, (
    <g>
      <BookStack x={6.7} y={2.8} z={39} />
      <Mug x={6.6} y={3.9} z={39} c="#ffd86b" />
    </g>
  ));
  const desks: Array<[number, number, string]> = [
    [1.0, 2.4, 'desk'],
    [3.6, 2.4, 'desk-laptop'],
    [1.0, 4.6, 'desk-laptop'],
    [3.6, 4.6, 'desk'],
  ];
  desks.forEach(([x, y, id], i) => p.item(id, x, y, i % 3));
  // seats fill the front row first, then the back row
  desks.forEach(([x, y], i) => {
    p.seat(x + 0.5, y + 1.45, 'chair', { color: i % 2 });
    p.seat(x + 1.5, y + 1.45, 'chair', { color: (i + 1) % 2 });
  });
  p.item('plant-snake', 0.15, 6);
  p.item('beanbag', 7, 6, 2);
  p.npc(an('fox'), 7.5, 6.5, 'read', 5);
  p.npc(an('bear', '#e0ad7c'), 5.6, 1.5, 'read');
  return {
    w: 8,
    d: 7,
    floor: { color: '#efcf9f', pattern: 'planks', accent: '#e6c08b' },
    walls: { back: { color: '#e9f6ec', pattern: 'wainscot', accent: '#cfe9d6' }, left: { color: '#e9f6ec', pattern: 'wainscot', accent: '#cfe9d6' } },
    island: 'grass',
    windows: [{ wall: 'left', at: 3, span: 2, view: 'garden', curtain: '#ffd86b' }],
    decor: [
      { wall: 'back', at: 1, draw: <Chalkboard len={3} h={96} /> },
      { wall: 'back', at: 6, item: 'clock' },
      { wall: 'left', at: 1, item: 'corkboard' },
      { wall: 'left', at: 6, item: 'poster', color: 1 },
    ],
    ...p,
    pet: { x: 0.6, y: 4.3 },
  };
}

/* ───────── University campus quad ───────── */
function campus(): RoomSpec {
  const p = plan();
  p.prop(3.2, 3.9, 0, 7, (
    <Top x={3.2} y={0.2} z={0.5}>
      <rect width={22} height={6.8 * 32} rx={8} fill="#efe2cf" />
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={3 + (i % 2) * 6} y={6 + i * 18} width={10} height={10} rx={3} fill="#f7eddc" />
      ))}
    </Top>
  ), true);
  p.item('tree', 6.3, 1.1, 0);
  p.item('tree', 0.2, 5.8, 2);
  p.item('lamp-post', 7, 3.6);
  p.item('flower-bed', 0.2, 0.3, 1);
  p.item('garden-bench', 1, 1.0, 0);
  p.seat(1.5, 1.55, null, { z: 8, act: 'read' });
  p.seat(2.5, 1.55, null, { z: 8, act: 'read' });
  p.prop(4.0, 5.8, 1.6, 2.5, <StudyTable x={4.0} y={1.6} w={1.8} d={0.9} c="#d9a77c" h={28} />);
  p.on(4.0, 1.6, 1.8, 0.9, (
    <g>
      <Laptop x={4.5} y={2.0} z={28} c="#9fd3f0" />
      <BookStack x={5.3} y={2.0} z={28} n={2} />
    </g>
  ));
  p.seat(4.45, 3.0, 'stool', { color: 2 });
  p.seat(5.4, 3.0, 'stool', { color: 1 });
  p.prop(0.8, 2.8, 4.2, 5.6, <Blanket x={0.8} y={4.2} w={2} d={1.4} c="#f7a7bf" />, true);
  p.seat(1.3, 4.95, null, { z: 1, act: 'read' });
  p.seat(2.35, 4.95, null, { z: 1, act: 'read' });
  p.prop(4.6, 6.6, 4.6, 6.0, <Blanket x={4.6} y={4.6} w={2} d={1.4} c="#9fd3f0" />, true);
  p.seat(5.1, 5.35, null, { z: 1, act: 'read' });
  p.seat(6.15, 5.35, null, { z: 1, act: 'read' });
  p.npc(an('fox'), 6.9, 2.6, 'read');
  p.npc(an('dog', '#f1d6b0'), 7.3, 6.2, 'cheer');
  p.prop(6.7, 6.9, 6.5, 6.7, <Ball3 x={6.8} y={6.6} c="#ffbf98" />);
  p.npc(an('duckling'), 3.55, 5.9, 'walk');
  return {
    w: 8,
    d: 7,
    floor: { color: '#9ddc7f', pattern: 'grass', accent: '#a5e086' },
    walls: { back: { color: '#f4c4ae', pattern: 'brick', accent: '#eab39b' }, height: 112 },
    island: 'grass',
    windows: [
      { wall: 'back', at: 0, view: 'city', shape: 'arch' },
      { wall: 'back', at: 2, view: 'city', shape: 'arch' },
      { wall: 'back', at: 5, view: 'city', shape: 'arch' },
      { wall: 'back', at: 7, view: 'city', shape: 'arch' },
    ],
    decor: [
      {
        wall: 'back',
        at: 3,
        draw: (
          <g>
            <rect x={14} y={58} width={36} height={54} rx={18} fill="#fffaf3" />
            <rect x={18} y={62} width={28} height={50} rx={14} fill="#8fc1a9" />
            <path d="M32 64 v48" stroke="#6f9e86" />
            <circle cx={32} cy={30} r={13} fill="#fffaf3" stroke="#c08955" strokeWidth={2} />
            <path d="M32 30 v-8 M32 30 l6 4" stroke="#59483f" strokeWidth={1.6} strokeLinecap="round" />
            <path d="M6 112 l4 -10 h44 l4 10z" fill="#efe2cf" />
          </g>
        ),
      },
    ],
    ...p,
    pet: { x: 2.9, y: 3.0 },
    ambient: ['butterflies'],
  };
}

/* ───────── Rooftop garden ───────── */
function rooftop(): RoomSpec {
  const p = plan();
  p.item('flower-bed', 1.3, 0.25, 0);
  p.item('veggie-patch', 2.3, 0.25);
  p.item('flower-bed', 3.3, 0.25, 2);
  p.item('plant-palm', 6, 0.25);
  p.item('plant-lavender', 0.25, 1.3);
  p.item('plant-lavender', 0.25, 2.4);
  p.item('plant-fern', 0.25, 5);
  p.prop(0.3, 0.5, 0.3, 0.5, <Pole x={0.4} y={0.4} />);
  p.prop(6.5, 6.7, 0.3, 0.5, <Pole x={6.6} y={0.4} />);
  p.prop(0.3, 0.5, 5.5, 5.7, <Pole x={0.4} y={5.6} />);
  p.prop(0.4, 6.6, 0.35, 0.45, <StringLights a={[0.4, 0.4]} b={[6.6, 0.4]} z={70} sag={18} />);
  p.prop(0.35, 0.45, 0.4, 5.6, <StringLights a={[0.4, 0.4]} b={[0.4, 5.6]} z={70} sag={16} />);
  const tables: Array<[number, number]> = [
    [1.4, 1.9],
    [4.0, 1.9],
  ];
  tables.forEach(([x, y], i) => {
    p.item('coffee-table', x, y, i + 1);
    p.on(x, y, 1, 1, (
      <g>
        <Mug x={x + 0.3} y={y + 0.62} z={20} />
        <Parasol x={x + 0.5} y={y + 0.5} z={20} c={i ? '#a8dcb6' : '#f7a7bf'} />
      </g>
    ));
  });
  tables.forEach(([x, y], i) => {
    p.seat(x + 0.5, y + 1.35, 'chair', { color: i, act: 'chat' });
    p.seat(x + 1.4, y + 0.5, 'chair', { color: i + 1, act: 'chat' });
  });
  p.item('sofa', 1.4, 4.4, 2);
  p.seat(1.9, 4.95, null, { z: 8, act: 'read' });
  p.seat(2.9, 4.95, null, { z: 8, act: 'read' });
  p.seat(4.8, 4.9, 'beanbag', { color: 1, act: 'read' });
  p.seat(5.9, 4.9, 'beanbag', { color: 0, act: 'read' });
  p.npc(an('cat', '#ffd8c2'), 4.6, 0.45, 'nap', 22);
  p.npc(an('bunny', '#fffaf3'), 6.3, 3.2, 'happy');
  p.prop(6.5, 6.7, 3.5, 3.7, <WateringCan x={6.6} y={3.6} />);
  return {
    w: 7,
    d: 6,
    floor: { color: '#e9cfa9', pattern: 'deck', accent: '#e0c39a' },
    walls: { back: { color: '#fff1dc', pattern: 'plain' }, left: { color: '#fff1dc', pattern: 'plain' }, height: 22 },
    island: 'roof',
    backdrop: <Skyline w={7} />,
    ...p,
    pet: { x: 3.5, y: 3.6 },
    ambient: ['butterflies'],
  };
}

/* ───────── Forest cabin ───────── */
function forest(): RoomSpec {
  const p = plan();
  p.item('fireplace', 2.6, 0.15, 0);
  p.prop(2.1, 5.1, 1.4, 3.8, <Rug x={2.1} y={1.4} w={3} d={2.4} c="#f7a7bf" round />, true);
  p.item('lantern', 0.25, 0.2, 1);
  p.item('mushroom-lamp', 6.1, 2.4, 0);
  p.item('plant-fern', 6.15, 1.3);
  p.seat(1.5, 1.9, 'armchair', { color: 2, act: 'read' });
  p.seat(5.3, 1.9, 'armchair', { color: 1, act: 'read' });
  p.item('sofa', 2.4, 3.6, 1);
  p.seat(2.9, 4.15, null, { z: 8, act: 'read' });
  p.seat(3.9, 4.15, null, { z: 8, act: 'read' });
  p.item('desk', 4.8, 4.0, 1);
  p.on(4.8, 4.0, 2, 1, <TableLamp x={6.4} y={4.3} z={39} c="#ffbf98" />);
  p.seat(5.3, 5.45, 'chair', { color: 1 });
  p.seat(6.3, 5.45, 'chair', { color: 2 });
  p.prop(0.6, 1.2, 3.3, 3.9, <Cushion x={0.9} y={3.6} c="#ffd86b" />);
  p.seat(0.9, 3.6, null, { z: 4, act: 'read' });
  p.prop(0.6, 1.2, 4.9, 5.5, <Cushion x={0.9} y={5.2} c="#a8dcb6" />);
  p.seat(0.9, 5.2, null, { z: 4, act: 'read' });
  p.npc(an('bear', '#c99566'), 2.6, 2.5, 'nap');
  p.npc(an('fox'), 4.75, 3.0, 'read');
  return {
    w: 7,
    d: 6,
    floor: { color: '#d8a878', pattern: 'planks', accent: '#c99a6b' },
    walls: { back: { color: '#d9a77c', pattern: 'logs', accent: '#cd9a6e' }, left: { color: '#d9a77c', pattern: 'logs', accent: '#cd9a6e' } },
    island: 'grass',
    backdrop: <TreeLine w={7} d={6} />,
    windows: [
      { wall: 'back', at: 0, span: 2, view: 'forest', curtain: '#ef9db7' },
      { wall: 'back', at: 5, span: 2, view: 'forest', curtain: '#ef9db7' },
      { wall: 'left', at: 2, span: 2, view: 'forest', curtain: '#ef9db7' },
    ],
    decor: [
      { wall: 'left', at: 0, item: 'wall-shelf' },
      { wall: 'left', at: 5, item: 'painting', color: 2 },
    ],
    ...p,
    pet: { x: 3.6, y: 2.8 },
  };
}

/* ───────── Train carriage ───────── */
function train(): RoomSpec {
  const p = plan();
  const cols = ['#8fc1a9', '#f7a7bf', '#9fd3f0', '#ffd86b'];
  for (let i = 0; i < 8; i++) {
    const x = 0.35 + i * 1.08;
    p.prop(x, x + 1, 0.3, 0.95, <TrainSeat x={x} y={0.35} c={cols[i % 4]} />);
    p.seat(x + 0.5, 0.78, null, { z: 7, act: 'read' });
  }
  p.prop(4.0, 4.6, 1.7, 2.2, (
    <g>
      <Box x={4.0} y={1.7} z={0} w={0.6} d={0.45} h={22} c="#fffaf3" />
      <Box x={4.02} y={1.72} z={22} w={0.56} d={0.41} h={2} c="#e0ad7c" />
      <Mug x={4.15} y={1.85} z={24} c="#f7a7bf" />
      <Mug x={4.4} y={1.95} z={24} c="#a8dcb6" steam={false} />
    </g>
  ));
  p.npc(an('penguin'), 6.6, 2.2, 'stand');
  p.npc(an('dog', '#f1d6b0'), 2.2, 2.3, 'nap');
  p.npc(an('duckling'), 8.4, 2.4, 'happy');
  const rack = (
    <g>
      <rect x={0} y={4} width={32} height={3} rx={1.5} fill="#c08955" />
      <path d="M4 7 v6 M28 7 v6" stroke="#c08955" strokeWidth={1.5} />
    </g>
  );
  return {
    w: 9,
    d: 3,
    floor: { color: '#d8ccf3', pattern: 'carpet', accent: '#c6b3f2' },
    walls: { back: { color: '#f6e3c6', pattern: 'panel', accent: '#e0ad7c' }, left: { color: '#f6e3c6', pattern: 'panel', accent: '#e0ad7c' } },
    island: 'stone',
    windows: [
      ...Array.from({ length: 9 }).map((_, i) => ({ wall: 'back' as const, at: i, view: 'country' as const, moving: true })),
      { wall: 'left' as const, at: 1, view: 'country' as const, shape: 'round' as const },
    ],
    decor: Array.from({ length: 9 }).map((_, i) => ({
      wall: 'back' as const,
      at: i,
      draw:
        i % 3 === 1 ? (
          <g>
            {rack}
            <rect x={6} y={-6} width={14} height={10} rx={2} fill={i % 2 ? '#f7a7bf' : '#9fd3f0'} />
            <path d="M10 -6 v-2 h6 v2" stroke="#8a776c" fill="none" />
          </g>
        ) : (
          rack
        ),
    })),
    ...p,
    pet: { x: 1.1, y: 2.2 },
  };
}

/* ───────── Beach café ───────── */
function beach(): RoomSpec {
  const p = plan();
  p.item('counter', 0.3, 0.3, 2);
  p.item('counter', 1.3, 0.3, 2);
  p.on(0.3, 0.3, 2, 0.8, (
    <g>
      <EspressoMachine x={0.8} y={0.6} z={40} />
      <Mug x={1.6} y={0.6} z={40} c="#ffd86b" />
      <Mug x={1.9} y={0.45} z={40} c="#f7a7bf" steam={false} />
    </g>
  ));
  p.item('plant-palm', 7.15, 0.2);
  p.item('plant-palm', 0.2, 5.0);
  p.item('lantern', 7.2, 5.1, 2);
  p.prop(7.4, 7.8, 3.8, 4.4, <Surfboard x={7.6} y={4.1} />);
  const tables: Array<[number, number]> = [
    [3, 1.6],
    [5.6, 1.6],
    [1.8, 3.8],
    [4.6, 3.8],
  ];
  const umb = ['#f7a7bf', '#ffd86b', '#9fd3f0', '#a8dcb6'];
  tables.forEach(([x, y], i) => {
    p.item('coffee-table', x, y, (i + 1) % 3);
    p.on(x, y, 1, 1, (
      <g>
        <Mug x={x + 0.32} y={y + 0.62} z={20} c="#fffaf3" />
        <Parasol x={x + 0.5} y={y + 0.5} z={20} c={umb[i]} />
      </g>
    ));
  });
  tables.forEach(([x, y], i) => {
    p.seat(x + 0.5, y + 1.35, 'chair', { color: (i + 2) % 3, act: 'chat' });
    p.seat(x + 1.4, y + 0.5, 'chair', { color: i % 3, act: 'chat' });
  });
  p.npc(an('penguin'), 1.0, 1.6, 'sip');
  p.npc(an('duckling'), 6.9, 5.6, 'happy');
  p.npc(an('cat', '#ffbf98'), 0.8, 3.0, 'nap');
  return {
    w: 8,
    d: 6,
    floor: { color: '#ecc895', pattern: 'deck', accent: '#e2bb86' },
    walls: { back: { color: '#fffaf3', pattern: 'plain' }, left: { color: '#fffaf3', pattern: 'plain' }, height: 18 },
    island: 'sand',
    backdrop: <SeaBackdrop w={8} d={6} />,
    ...p,
    pet: { x: 3.2, y: 5.5 },
    ambient: ['gulls'],
  };
}

/* ───────── Park ───────── */
function park(): RoomSpec {
  const p = plan();
  p.prop(0, 8, 0, 7, (
    <Top x={0} y={0} z={0.5}>
      <path d="M0 150 C 80 132, 150 96, 256 80" stroke="#efe2cf" strokeWidth={22} fill="none" strokeLinecap="round" />
      <path d="M0 150 C 80 132, 150 96, 256 80" stroke="#f7eddc" strokeWidth={12} fill="none" strokeLinecap="round" strokeDasharray="8 10" />
    </Top>
  ), true);
  p.item('pond', 5.4, 4.4);
  p.prop(5.9, 7.0, 4.9, 5.8, (
    <g>
      <Duckling x={6.1} y={5.1} />
      <Duckling x={6.6} y={5.5} delay={-1.5} />
    </g>
  ));
  p.item('tree', 0.2, 0.2, 0);
  p.item('tree', 2.9, 0.15, 1);
  p.item('tree', 7, 0.5, 0);
  p.item('bush', 4.4, 0.2);
  p.item('flower-bed', 0.2, 2.6, 0);
  p.item('lamp-post', 4.4, 2.6);
  p.item('birdbath', 7, 3.0);
  p.item('garden-bench', 1, 1.6, 1);
  p.seat(1.5, 2.15, null, { z: 8, act: 'read' });
  p.seat(2.5, 2.15, null, { z: 8, act: 'read' });
  p.item('garden-bench', 5.0, 1.2, 2);
  p.seat(5.5, 1.75, null, { z: 8, act: 'read' });
  p.seat(6.5, 1.75, null, { z: 8, act: 'read' });
  p.prop(0.8, 3.0, 4.6, 6.1, <Blanket x={0.8} y={4.6} w={2.2} d={1.5} c="#f7a7bf" />, true);
  p.seat(1.3, 5.35, null, { z: 1, act: 'read' });
  p.seat(2.5, 5.35, null, { z: 1, act: 'read' });
  p.prop(2.75, 3.2, 4.65, 5.0, (
    <Box x={2.75} y={4.65} z={0} w={0.4} d={0.3} h={9} c="#e0ad7c" />
  ));
  p.prop(3.3, 3.9, 3.3, 3.9, <Cushion x={3.6} y={3.6} c="#ffd86b" />);
  p.seat(3.6, 3.6, null, { z: 4, act: 'read' });
  p.prop(3.6, 4.2, 5.4, 6.0, <Cushion x={3.9} y={5.7} c="#9fd3f0" />);
  p.seat(3.9, 5.7, null, { z: 4, act: 'read' });
  p.npc(an('dog', '#e0ad7c'), 4.9, 3.6, 'happy');
  p.npc(an('bunny'), 0.9, 1.1, 'read');
  p.npc(an('fox'), 7.4, 2.2, 'nap');
  return {
    w: 8,
    d: 7,
    floor: { color: '#a5e086', pattern: 'grass', accent: '#9ddc7f' },
    island: 'grass',
    backdrop: <TreeLine w={8} d={7} />,
    ...p,
    pet: { x: 4.6, y: 6.3 },
    ambient: ['butterflies'],
  };
}

/* ───────── Greenhouse ───────── */
function greenhouse(): RoomSpec {
  const p = plan();
  p.prop(0.4, 2.8, 0.3, 0.95, <PottingBench x={0.4} y={0.3} w={2.4} />);
  p.prop(4.2, 6.6, 0.3, 0.95, <PottingBench x={4.2} y={0.3} w={2.4} />);
  p.item('plant-monstera', 0.2, 1.3);
  p.item('plant-palm', 0.2, 2.5);
  p.item('plant-lavender', 0.2, 4.2);
  p.item('plant-fern', 6.15, 1.3);
  p.item('plant-cactus', 6.2, 2.3);
  p.item('plant-ficus', 6.15, 6.0);
  p.item('plant-succulents', 0.2, 6.0);
  for (const ty of [2.4, 4.6]) {
    p.prop(1.8, 5.0, ty, ty + 0.85, <StudyTable x={1.8} y={ty} w={3.2} d={0.85} c="#e0ad7c" />);
    p.on(1.8, ty, 3.2, 0.85, (
      <g>
        <BookStack x={2.3} y={ty + 0.35} z={30} n={2} />
        <Mug x={3.1} y={ty + 0.5} z={30} c="#a8dcb6" />
        <Laptop x={4.3} y={ty + 0.5} z={30} c="#a8dcb6" />
      </g>
    ));
  }
  [2.3, 3.4, 4.5].forEach((x, i) => p.seat(x, 3.75, 'stool', { color: i }));
  p.seat(5.55, 2.85, 'stool', { color: 1 });
  [2.3, 3.4, 4.5].forEach((x, i) => p.seat(x, 5.95, 'stool', { color: (i + 1) % 3 }));
  p.seat(5.55, 5.05, 'stool', { color: 2 });
  p.npc(an('bunny'), 6.4, 3.8, 'happy');
  p.prop(5.9, 6.2, 4.15, 4.45, <WateringCan x={6.05} y={4.3} />);
  p.npc(an('cat', '#c9c3bd'), 0.7, 5.2, 'nap');
  p.npc(an('duckling'), 3.5, 1.4, 'happy');
  return {
    w: 7,
    d: 7,
    floor: { color: '#ece4d8', pattern: 'stone', accent: '#e2d8c9' },
    walls: { back: { color: '#d4eef7', pattern: 'glass' }, left: { color: '#d4eef7', pattern: 'glass' }, height: 104 },
    island: 'grass',
    backdrop: <TreeLine w={7} d={7} />,
    decor: [
      { wall: 'back', at: 3, item: 'plant-hanging' },
      { wall: 'left', at: 3, item: 'plant-hanging' },
      { wall: 'left', at: 5, item: 'plant-hanging' },
    ],
    ...p,
    pet: { x: 1.1, y: 3.6 },
    ambient: ['butterflies'],
  };
}

/* ───────── Starlight observatory (id kept as 'space' for saved rooms) ───────── */
function observatory(): RoomSpec {
  const p = plan();
  p.prop(1.8, 4.8, 3.6, 5.6, <Rug x={1.8} y={3.6} w={3} d={2} c="#fff1dc" round />, true);
  p.item('desk-computer', 0.6, 1.2, 1);
  p.item('desk-computer', 3.0, 1.2, 2);
  p.prop(5.5, 6.2, 1.1, 1.8, <Telescope x={5.85} y={1.45} />);
  p.item('plant-cactus', 6.15, 0.2);
  p.item('mushroom-lamp', 0.2, 5.0, 1);
  p.seat(1.1, 2.65, 'chair', { color: 0 });
  p.seat(2.1, 2.65, 'chair', { color: 1 });
  p.seat(3.5, 2.65, 'chair', { color: 2 });
  p.seat(4.5, 2.65, 'chair', { color: 0 });
  p.seat(1.4, 4.4, 'beanbag', { color: 2, act: 'read' });
  p.seat(2.7, 5.1, 'beanbag', { color: 1, act: 'read' });
  p.seat(4.1, 5.1, 'beanbag', { color: 0, act: 'read' });
  p.seat(5.4, 4.4, 'beanbag', { color: 2, act: 'read' });
  p.npc(an('penguin'), 6.2, 2.5, 'read');
  p.npc(an('cat', '#c6b3f2'), 6.3, 5.5, 'nap');
  return {
    w: 7,
    d: 6,
    floor: { color: '#dcd1f6', pattern: 'carpet', accent: '#c6b3f2' },
    walls: { back: { color: '#ece6fb', pattern: 'stars', accent: '#c6b3f2' }, left: { color: '#ece6fb', pattern: 'stars', accent: '#c6b3f2' } },
    island: 'grass',
    windows: [
      { wall: 'back', at: 1, view: 'night', shape: 'round' },
      { wall: 'back', at: 3, view: 'night', shape: 'round' },
      { wall: 'left', at: 2, span: 2, view: 'night', shape: 'arch' },
    ],
    decor: [{ wall: 'back', at: 5, item: 'poster', color: 2 }],
    ...p,
    pet: { x: 3.3, y: 4.0 },
  };
}

export const ROOM_BUILDERS: Record<string, () => RoomSpec> = {
  library,
  cafe,
  classroom,
  campus,
  rooftop,
  forest,
  train,
  beach,
  park,
  greenhouse,
  space: observatory,
};
