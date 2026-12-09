/**
 * Asset registry: maps catalog ids to renderers. To swap in hand-made artwork,
 * add `IMAGE_OVERRIDES[id] = { href, width, height, anchorX, anchorY }` — the
 * scene will draw the image instead of the procedural SVG without other changes.
 */
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { getItem } from '@/engine/catalog';
import { FURNITURE, WALL_DECOR } from './furniture';
import { FloorTileView, MaterialDefs, StairsArt, WallView } from './structure';
import { DEFAULT_MINI, MiniHouse, type MiniHouseSpec } from './miniHouse';
import { Box, Top, iso } from './draw';

export interface ImageOverride {
  href: string;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}
export const IMAGE_OVERRIDES: Record<string, ImageOverride> = {};

export function variantColor(itemId: string, idx: number): string {
  const item = getItem(itemId);
  const list = item?.colors ?? ['#f5b9cc'];
  return list[Math.max(0, Math.min(list.length - 1, idx))] ?? list[0];
}

/** Floor-standing object art at footprint origin (default rotation). */
export const ItemArt = memo(function ItemArt({ itemId, color = 0, level = 0 }: { itemId: string; color?: number; level?: number }) {
  const ov = IMAGE_OVERRIDES[itemId];
  if (ov) return <image href={ov.href} width={ov.width} height={ov.height} x={-ov.anchorX} y={-ov.anchorY} />;
  const item = getItem(itemId);
  if (!item) return null;
  if (item.category === 'stairs') return <StairsArt m={itemId} L={level} />;
  const r = FURNITURE[itemId];
  return r ? r(variantColor(itemId, color)) : null;
});

/** Wall decor art in 32×96 face space. */
export function WallDecorArt({ itemId, color = 0 }: { itemId: string; color?: number }) {
  const r = WALL_DECOR[itemId];
  return r ? r(variantColor(itemId, color)) : null;
}

function bounds(itemId: string) {
  const item = getItem(itemId);
  const [w, d] = item?.size ?? [1, 1];
  const tall = item?.category === 'rug' ? 10 : item?.id === 'lamp-post' ? 112 : item?.category === 'stairs' ? 110 : 100;
  return { x: -d * 32 - 6, y: -tall - 6, w: (w + d) * 32 + 12, h: (w + d) * 16 + tall + 14 };
}

/** Measured art frames (per item + colour), so every thumbnail is framed to its real silhouette. */
const FIT_CACHE = new Map<string, string>();
const MIN_SIDE = 66; // keeps tiny pieces (stools, mugs) cute rather than blown up
function fitBox(bb: { x: number; y: number; width: number; height: number }) {
  const side = Math.max(MIN_SIDE, bb.width * 1.14, bb.height * 1.1);
  const cx = bb.x + bb.width / 2;
  // sit on a shared baseline near the bottom so items line up on shop shelves
  const bottom = bb.y + bb.height + side * 0.07;
  return `${cx - side / 2} ${bottom - side} ${side} ${side}`;
}

/** Standalone thumbnail used in shop cards, inventory and Build Mode palette. */
export function miniSpecFor(itemId: string, base: MiniHouseSpec = DEFAULT_MINI): MiniHouseSpec | null {
  const item = getItem(itemId);
  if (!item) return null;
  const ex = base.exterior;
  switch (item.category) {
    case 'roof':
      return item.id === 'roof-flat' ? null : { ...base, roof: itemId };
    case 'paint':
      return { ...base, exterior: { ...ex, paint: itemId } };
    case 'facade':
      return { ...base, exterior: { ...ex, facade: itemId } };
    case 'roofcolor':
      return { ...base, exterior: { ...ex, roofColor: itemId } };
    case 'exdecor':
      return { ...base, exterior: { ...ex, decor: Array.from(new Set([...(ex.decor ?? []), itemId])) } };
    default:
      return null;
  }
}

export const ItemThumb = memo(function ItemThumb({ itemId, color = 0, size = 88, className, context }: { itemId: string; color?: number; size?: number; className?: string; context?: MiniHouseSpec }) {
  const item = getItem(itemId);
  const fitKey = `${itemId}:${color}`;
  const artRef = useRef<SVGGElement>(null);
  const [fitted, setFitted] = useState(() => FIT_CACHE.get(fitKey));
  useLayoutEffect(() => {
    const cached = FIT_CACHE.get(fitKey);
    if (cached) return setFitted(cached);
    const g = artRef.current;
    if (!g) return;
    try {
      const bb = g.getBBox();
      if (bb.width > 0 && bb.height > 0) {
        const box = fitBox(bb);
        FIT_CACHE.set(fitKey, box);
        setFitted(box);
      }
    } catch {
      /* not rendered (e.g. display:none) — keep the default frame */
    }
  }, [fitKey]);
  if (!item) return null;
  const mini = miniSpecFor(itemId, context);
  if (mini) {
    const crop = item.category === 'roof' || item.category === 'roofcolor' ? 'roof' : item.category === 'facade' ? 'wall' : 'full';
    return (
      <span className={className} style={{ display: 'inline-block', width: size, height: size }}>
        <MiniHouse spec={mini} crop={crop} title={item.name} className="h-full w-full" />
      </span>
    );
  }
  let vb = '-40 -110 80 130';
  let fit = false;
  let content: React.ReactNode = null;
  switch (item.placement) {
    case 'floor-tile':
      vb = '-40 -14 80 48';
      content = <FloorTileView L={0} x={0} y={0} m={itemId} sideLeft sideRight outdoor={!!item.outdoorFloor} />;
      break;
    case 'wall-piece':
      vb = item.id === 'wall-fence' || item.id === 'wall-railing' ? '-6 -36 76 70' : '-6 -112 76 140';
      content = (
        <g>
          <FloorTileView L={0} x={0} y={0} m="floor-oak" sideLeft sideRight outdoor={false} />
          <WallView L={0} dir="h" x={0} y={0} piece={{ m: itemId }} height={96} interior paint="paint-cream" />
        </g>
      );
      if (item.id === 'wall-fence') content = <WallView L={0} dir="h" x={0} y={0} piece={{ m: itemId }} height={22} interior={false} paint="paint-cream" />;
      break;
    case 'opening':
      vb = '-6 -112 76 140';
      content = <WallView L={0} dir="h" x={0} y={0} piece={{ m: 'wall-cream', open: itemId }} height={96} interior paint="paint-cream" openColor={variantColor(itemId, color)} />;
      break;
    case 'roof':
      vb = '-40 -60 80 80';
      content = <Box x={0} y={0} z={0} w={1} d={1} h={8} c="#e8dccd" />;
      break;
    case 'wall-decor':
      vb = '0 8 32 56';
      content = <WallDecorArt itemId={itemId} color={color} />;
      break;
    case 'none':
      if (item.id.startsWith('land')) {
        vb = '-70 -30 140 90';
        content = (
          <g>
            <Box x={0} y={0} z={-10} w={2} d={2} h={10} c="#c9a27e" top="#bfe3b0" />
            <Top x={0} y={0} z={0}>
              <rect width={64} height={64} fill="url(#pat-grid)" />
            </Top>
            <g transform={`translate(${iso(1.2, 0.8, 0).join(',')})`}>
              <rect x={-1} y={-26} width={2} height={26} fill="#b58463" />
              <rect x={-12} y={-30} width={24} height={12} rx={3} fill="#fffaf3" stroke="#7a5a4f" strokeOpacity={0.6} />
              <text x={0} y={-21} fontSize={8} textAnchor="middle" fontWeight={800} fill="#59483f">
                {item.id.replace('land-', '')}²
              </text>
            </g>
          </g>
        );
      } else {
        vb = '-36 -40 72 72';
        content = (
          <g>
            <rect x={-22} y={-30} width={44} height={52} rx={6} fill="#fffaf3" stroke="#7a5a4f" strokeOpacity={0.6} />
            <path d="M-14 -18 h28 M-14 -10 h28 M-14 -2 h18" stroke="#d8c9f1" strokeWidth={3} strokeLinecap="round" />
            <circle cx={12} cy={12} r={8} fill="#f5b9cc" stroke="#7a5a4f" strokeOpacity={0.6} />
            <path d="M8 12 l3 3 5 -6" stroke="#fff" strokeWidth={2} fill="none" />
          </g>
        );
      }
      break;
    default: {
      const b = bounds(itemId);
      vb = fitted ?? `${b.x} ${b.y} ${b.w} ${b.h}`;
      fit = true;
      content = <ItemArt itemId={itemId} color={color} />;
    }
  }
  return (
    <svg viewBox={vb} width={size} height={size} className={className} role="img" aria-label={item.name}>
      <MaterialDefs />
      {fit ? <g ref={artRef}>{content}</g> : content}
    </svg>
  );
});
