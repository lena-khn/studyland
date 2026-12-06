/**
 * Catalog items whose art is a pre-rendered sprite (the "Village Garden"
 * collection). Sprites are anchored at the footprint's back corner, exactly
 * like the procedural renderers in ./furniture, so placement, rotation (mirror)
 * and thumbnails work unchanged. Sources: docs/ASSET_LICENSES.md.
 */
import type { ReactElement } from 'react';
import { Sprite, hasSprite } from './sprites';

const IDS = [
  'tree-pine', 'tree-oak', 'tree-sakura', 'tree-autumn', 'tree-birch', 'garden-lantern', 'market-stall', 'flower-cart',
  'log-pile', 'mossy-stump', 'garden-rocks', 'garden-planter', 'campfire', 'camp-tent', 'pumpkin-patch', 'hedge-row',
] as const;

export const SPRITE_FURNITURE: Record<string, (c: string) => ReactElement> = Object.fromEntries(
  IDS.map((id) => {
    const name = `item/${id}`;
    return [id, () => (hasSprite(name) ? <Sprite name={name} x={0} y={0} /> : <g />)];
  }),
);
