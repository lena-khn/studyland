/**
 * A small reference cottage (3×2 tiles) drawn with the real wall and roof
 * renderers, used for exterior thumbnails: every option is shown in context,
 * combined with the rest of the house's look.
 */
import { memo } from 'react';
import type { Exterior } from '@/engine/types';
import { variantColor } from './registry';
import { MaterialDefs, WallView } from './structure';
import { Box } from './draw';
import { Chimney, RoofView, Weathervane, gableGeom } from './roofs';

export interface MiniHouseSpec {
  exterior: Exterior;
  roof: string;
  door: { id: string; color: number };
  window: { id: string; color: number };
}

export const DEFAULT_MINI: MiniHouseSpec = {
  exterior: { paint: 'paint-cream' },
  roof: 'roof-terracotta',
  door: { id: 'door-wood', color: 0 },
  window: { id: 'window-square', color: 0 },
};

const W = 3;
const D = 2;

export const MiniHouse = memo(function MiniHouse({ spec, className, crop = 'full', title }: { spec: MiniHouseSpec; className?: string; crop?: 'full' | 'roof' | 'wall'; title?: string }) {
  const { exterior, roof, door, window: win } = spec;
  const walls: Array<{ key: number; node: React.ReactNode }> = [];
  for (let x = 0; x < W; x++) {
    const open = x === 1 ? door : win;
    walls.push({
      key: x + 0.5 + D - 0.05,
      node: <WallView key={`h${x}`} L={0} dir="h" x={x} y={D} piece={{ m: 'wall-cream', open: open.id }} height={96} interior={false} paint={exterior.paint} ext={exterior} openColor={variantColor(open.id, open.color)} />,
    });
  }
  for (let y = 0; y < D; y++) {
    walls.push({
      key: W - 0.05 + y + 0.5,
      node: <WallView key={`v${y}`} L={0} dir="v" x={W} y={y} piece={{ m: 'wall-cream', ...(y === 0 ? { open: win.id } : {}) }} height={96} interior={false} paint={exterior.paint} ext={exterior} openColor={variantColor(win.id, win.color)} />,
    });
  }
  const roofs: Array<{ key: number; node: React.ReactNode }> = [];
  for (let x = 0; x < W; x++)
    for (let y = 0; y < D; y++)
      roofs.push({
        key: x + y,
        node: <RoofView key={`r${x}${y}`} L={0} x={x} y={y} piece={{ m: roof, rot: 0 }} paint={exterior.paint} ext={exterior} span={[0, D]} runM={roof} openEnd={x === W - 1} startOpen={x === 0} eaveWall={y === D - 1} />,
      });
  const g = gableGeom(0, 0, [0, D], roof);
  if (exterior.decor?.includes('decor-chimney')) roofs.push({ key: 1.02, node: <Chimney key="ch" g={g} c={0.62} /> });
  if (exterior.decor?.includes('decor-weathervane')) roofs.push({ key: 3.03, node: <Weathervane key="wv" g={g} c={2.5} /> });

  const vb = crop === 'roof' ? '-96 -236 220 228' : crop === 'wall' ? '-72 -104 156 156' : '-88 -230 206 322';
  return (
    <svg viewBox={vb} className={className} role="img" aria-label={title ?? 'House preview'} preserveAspectRatio="xMidYMid meet">
      <MaterialDefs />
      <ellipse cx={16} cy={50} rx={118} ry={44} fill="#4a3b2c" opacity={0.08} />
      <Box x={-0.06} y={-0.06} z={0} w={W + 0.12} d={D + 0.12} h={10} c="#e9d9c4" top="#f3e4d2" />
      {walls.sort((a, b) => a.key - b.key).map((w) => w.node)}
      {roofs.sort((a, b) => a.key - b.key).map((r) => r.node)}
    </svg>
  );
});
