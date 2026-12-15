import { PERSONALITY } from '@/game/companions';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { getItem } from './catalog';
import { HALF_W, LEVEL_H, WALL_H, STUB_H, iso, unIso } from './iso';
import { edgeTiles, footprint, hasBuildingFloor, floorAt, isUnroofed, objectTiles, parseTileKey, parseWallKey, tileKey, wallKey, isOutdoorFloor, type Dir } from './layout';
import { exteriorOf, type HouseLayout, type PlacedObject } from './types';
import { CeilingCap, FloorTileView, MaterialDefs, RoofView, WallView, floorTop } from '@/assets/structure';
import { Chimney, Weathervane, gableGeom } from '@/assets/roofs';
import { ItemArt, WallDecorArt, variantColor } from '@/assets/registry';
import { Avatar, Companion, type AvatarConfig, type CompanionKind, type Mood, type Pose } from '@/assets/characters';
import { Top } from '@/assets/draw';
import { BLOCK, landBounds, ownsTile } from './land';
import { BuildGrid, ExpansionLayer, GroundDetails, LandCreatures, LandDefs, LandPlot, Meadow, type ExpansionOverlay } from './LandView';
import { CloudShadows, LotDefs, LotGrid, LotGround, LotScenery } from '@/features/land/TownLot';
import { cn } from '@/lib/utils';

export type ViewMode = 'interior' | 'exterior';
export type WallMode = 'up' | 'cutaway' | 'down';

export interface Ghost {
  floors?: Array<{ L: number; x: number; y: number; m: string; ok: boolean }>;
  walls?: Array<{ L: number; dir: Dir; x: number; y: number; m: string; ok: boolean }>;
  roofs?: Array<{ L: number; x: number; y: number; m: string; rot: 0 | 1; ok: boolean }>;
  object?: { item: string; L: number; x: number; y: number; rot: 0 | 1; color: number; ok: boolean };
  decor?: { item: string; wall: string; color: number; ok: boolean };
  opening?: { wall: string; item: string; color: number; ok: boolean };
  erase?: { tiles?: Array<{ L: number; x: number; y: number }>; wall?: string };
}

export interface GridEvent {
  kind: 'down' | 'move' | 'up' | 'leave';
  x: number; // fractional grid coords on the active level plane
  y: number;
  shift: boolean;
}

export interface SceneHandle {
  svg: SVGSVGElement | null;
  resetCamera: () => void;
  zoomBy: (f: number) => void;
  /** Screen point → fractional grid coords on the active level (for drag-and-drop from the palette). */
  clientToGrid: (clientX: number, clientY: number) => { x: number; y: number } | null;
}

interface Props {
  house: HouseLayout;
  view?: ViewMode;
  level?: number; // highest visible level in interior view / active build level
  wallMode?: WallMode;
  showGrid?: boolean;
  ghost?: Ghost | null;
  selectedId?: string | null;
  avatar?: { cfg: AvatarConfig; pose: Pose } | null;
  companion?: PetLook | null;
  /** companions out beside the main one */
  pals?: PetLook[];
  onGrid?: (e: GridEvent) => void;
  panMode?: boolean;
  interactive?: boolean;
  className?: string;
  reducedMotion?: boolean;
  overlay?: ReactNode;
  ariaLabel?: string;
  /** 'land' shows the whole plot (Build mode); 'content' frames the house. */
  fit?: 'land' | 'content';
  width?: number;
  height?: number;
  /** Build Mode → Land: purchasable neighbouring blocks. */
  expansion?: ExpansionOverlay | null;
  /** Newly bought blocks (grass-growing animation). */
  freshLand?: string[];
  /** Decorative meadow trees around the plot. */
  scenery?: boolean;
  /** Fraction of the viewport kept clear of the land at the top / bottom (floating UI). */
  frameInset?: { top?: number; bottom?: number };
  /**
   * What the land sits in. 'island' - the floating meadow plot (marketing, legacy previews);
   * 'lot' - the player's lot in StudyLand town (My Land, Build); 'flat' - just the lawn (Town map).
   */
  setting?: 'island' | 'lot' | 'flat';
}

interface Drawable {
  key: number;
  id: string;
  node: ReactNode;
}

const objKey = (o: PlacedObject) => {
  const it = getItem(o.item);
  const [w, d] = it ? footprint(it, o.rot) : [1, 1];
  return o.x + w / 2 + o.y + d / 2;
};

function ObjectNode({ o, L, selected, ghost, fresh }: { o: PlacedObject; L: number; selected?: boolean; ghost?: boolean | 'bad'; fresh?: boolean }) {
  const item = getItem(o.item);
  if (!item) return null;
  return (
    <g>
      {selected && <SelectionDiamond o={o} />}
      {ghost && <FootDiamond o={o} ok={ghost === true} />}
      {fresh && <PlacePuff o={o} />}
      <g className={cn(fresh && 'sl-build-in', selected && 'sl-lifted')}>
        <ItemArt itemId={o.item} color={o.color} level={L} />
      </g>
    </g>
  );
}

/** A little puff of dust where a piece lands (construction feedback). */
function PlacePuff({ o }: { o: Pick<PlacedObject, 'item' | 'rot'> }) {
  const item = getItem(o.item)!;
  const [w, d] = footprint(item, 0);
  const [cx, cy] = iso(w / 2, d / 2, 0);
  return (
    <g pointerEvents="none" aria-hidden>
      {[-1, 0, 1].map((i) => (
        <ellipse key={i} cx={cx + i * 14} cy={cy + (i === 0 ? 4 : 0)} rx={7} ry={4} fill="#fffaf0" className="sl-puff" style={{ animationDelay: `${0.12 + Math.abs(i) * 0.05}s` }} />
      ))}
    </g>
  );
}

function FootDiamond({ o, ok }: { o: Pick<PlacedObject, 'item' | 'rot'>; ok: boolean }) {
  const item = getItem(o.item)!;
  const [w, d] = footprint(item, 0);
  return (
    <Top x={0} y={0} z={0.5}>
      <rect width={w * 32} height={d * 32} rx={4} fill={ok ? '#7fd88a' : '#f07c7c'} opacity={0.35} stroke={ok ? '#3f9d55' : '#c24646'} strokeWidth={1.5} strokeDasharray="4 3" />
    </Top>
  );
}
function SelectionDiamond({ o }: { o: Pick<PlacedObject, 'item' | 'rot'> }) {
  const item = getItem(o.item)!;
  const [w, d] = footprint(item, 0);
  return (
    <Top x={0} y={0} z={0.5}>
      <rect x={-3} y={-3} width={w * 32 + 6} height={d * 32 + 6} rx={9} fill="#ffffff" opacity={0.35} />
      <rect x={-3} y={-3} width={w * 32 + 6} height={d * 32 + 6} rx={9} fill="none" stroke="#ffffff" strokeWidth={2.4} className="sl-select-ring" />
      <rect x={-3} y={-3} width={w * 32 + 6} height={d * 32 + 6} rx={9} fill="none" stroke="#4a7757" strokeWidth={1.2} strokeDasharray="6 5" opacity={0.7} />
    </Top>
  );
}

function objectZ(h: HouseLayout, o: { level: number; x: number; y: number; item: string; rot: 0 | 1 }) {
  const L = o.level;
  const tiles = objectTiles(o);
  const building = tiles.some(([x, y]) => hasBuildingFloor(h, L, x, y));
  if (building) return floorTop(L);
  if (L === 0) return tiles.some(([x, y]) => isOutdoorFloor(h, 0, x, y)) ? 1 : 0;
  return floorTop(L);
}

/** Transform for an object: translate to its tile, mirror if rotated (iso mirror swaps x/y). */
function objTransform(x: number, y: number, z: number, rot: 0 | 1) {
  const [sx, sy] = iso(x, y, z);
  return `translate(${sx} ${sy})${rot ? ' scale(-1 1)' : ''}`;
}

export const HouseScene = forwardRef<SceneHandle, Props>(function HouseScene(
  {
    house,
    view = 'interior',
    level = 2,
    wallMode = 'cutaway',
    showGrid = false,
    ghost,
    selectedId,
    avatar,
    companion,
    pals = NO_PALS,
    onGrid,
    panMode = false,
    interactive = true,
    className,
    reducedMotion,
    overlay,
    ariaLabel = 'Your StudyLand house',
    fit = 'content',
    width,
    height,
    expansion,
    freshLand,
    scenery = true,
    frameInset,
    setting = 'island',
  },
  ref,
) {
  const svgRef = useRef<SVGSVGElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const [cam, setCam] = useState({ x: 0, y: 0, s: 1 });
  const drag = useRef<{ px: number; py: number; cx: number; cy: number; panning: boolean } | null>(null);
  const spaceDown = useRef(false);

  useImperativeHandle(ref, () => ({
    svg: svgRef.current,
    resetCamera: () => setCam({ x: 0, y: 0, s: 1 }),
    zoomBy: (f: number) => setCam((c) => ({ ...c, s: Math.min(3, Math.max(0.5, c.s * f)) })),
    clientToGrid: (clientX: number, clientY: number) => {
      const ctm = camRef.current?.getScreenCTM();
      if (!ctm) return null;
      const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return unIso(p.x, p.y, level === 0 ? 0 : floorTop(Math.min(level, 2)));
    },
  }));

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement)?.closest('input,textarea,button,select')) spaceDown.current = true;
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDown.current = false;
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, []);

  const levelsUsed = useMemo(() => {
    let max = 0;
    Object.keys(house.floors).forEach((k) => (max = Math.max(max, parseTileKey(k).L)));
    return max;
  }, [house.floors]);

  const maxVisible = view === 'exterior' ? 2 : level;
  const bounds = useMemo(() => landBounds(house), [house]);
  const pad = expansion ? BLOCK : 0;
  const hasBuild = Object.keys(house.floors).length > 0 || house.objects.length > 0;
  const topY = hasBuild ? -((Math.min(levelsUsed, maxVisible) + 1) * LEVEL_H) - 90 : -70;
  const vbTarget = useMemo(() => {
    const bx0 = bounds.x0 - pad;
    const by0 = bounds.y0 - pad;
    const bx1 = bounds.x1 + pad;
    const by1 = bounds.y1 + pad;
    const left = iso(bx0, by1)[0] - 50;
    const right = iso(bx1, by0)[0] + 50;
    const top = iso(bx0, by0)[1] + topY;
    const bottom = iso(bx1, by1)[1] + 50;
    const land = { x: left, y: top, w: right - left, h: bottom - top };
    if (fit !== 'content') return land;
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    const add = (x: number, y: number) => {
      const [sx, sy] = iso(x, y, 0);
      x0 = Math.min(x0, sx);
      x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy);
      y1 = Math.max(y1, sy);
    };
    Object.keys(house.floors).forEach((k) => {
      const t = parseTileKey(k);
      add(t.x - 1, t.y - 1);
      add(t.x + 2, t.y + 2);
      add(t.x + 2, t.y - 1);
      add(t.x - 1, t.y + 2);
    });
    house.objects.forEach((o) => {
      add(o.x - 0.5, o.y - 0.5);
      add(o.x + 1.5, o.y + 1.5);
    });
    if (!Number.isFinite(x0) || x1 - x0 < 5 * HALF_W) return land;
    const h = y1 - y0 + ((Math.min(levelsUsed, maxVisible) + 1) * LEVEL_H + 70);
    const w = Math.max(x1 - x0, h * 1.2);
    const cxm = (x0 + x1) / 2;
    return { x: cxm - w / 2, y: y1 - h, w, h: h + 24 };
  }, [fit, bounds, pad, topY, house.floors, house.objects, levelsUsed, maxVisible]);
  // Ease the camera to a new frame (e.g. after buying land) instead of jumping.
  const insetTop = frameInset?.top ?? 0;
  const insetBottom = frameInset?.bottom ?? 0;
  const vbFramed = useMemo(() => {
    const keep = Math.max(0.3, 1 - insetTop - insetBottom);
    if (keep >= 0.999) return vbTarget;
    const h = vbTarget.h / keep;
    return { ...vbTarget, y: vbTarget.y - h * insetTop, h };
  }, [vbTarget, insetTop, insetBottom]);
  const vb = useEasedBox(vbFramed, !!reducedMotion);

  const occupied = useMemo(() => {
    const o = new Set<string>();
    Object.keys(house.floors).forEach((k) => {
      const t = parseTileKey(k);
      if (t.L === 0) o.add(`${t.x},${t.y}`);
    });
    house.objects.forEach((ob) => ob.level === 0 && !ob.wall && objectTiles(ob).forEach(([x, y]) => o.add(`${x},${y}`)));
    return o;
  }, [house.floors, house.objects]);

  /* ───── companion wandering ───── */
  const avatarTile = useMemo(() => pickAvatarTile(house, maxVisible), [house, maxVisible]);
  const [spots, setSpots] = useState<PetSpot[]>([]);
  useEffect(() => {
    const crew = companion ? [companion, ...pals] : [];
    if (!crew.length) return setSpots([]);
    const choose = () =>
      setSpots(() => {
        const out: PetSpot[] = [];
        for (const c of crew) {
          let tile = pickPetTile(house, avatarTile);
          // a few tries to not stand in a friend's spot
          for (let n = 0; n < 6 && tile && out.some((o) => o.tile?.L === tile!.L && o.tile.x === tile!.x && o.tile.y === tile!.y); n++) tile = pickPetTile(house, avatarTile);
          // idle companions get on with something of their own
          const habits = PERSONALITY[c.kind]?.habits;
          const mood = c.mood === 'idle' && !reducedMotion && habits && Math.random() < 0.7 ? habits[Math.floor(Math.random() * habits.length)] : c.mood;
          out.push({ tile, mood });
        }
        return out;
      });
    choose();
    if (reducedMotion || companion?.mood === 'sleep' || companion?.mood === 'focus') return;
    const t = window.setInterval(choose, 9000);
    return () => window.clearInterval(t);
  }, [house, avatarTile, companion, pals, reducedMotion]);

  /* ───── construction feedback: pieces that just appeared ───── */
  // pure during render (StrictMode-safe): diff against the pieces seen at the last commit
  const seen = useRef<Set<string> | null>(null);
  const pieces = useMemo(() => new Set<string>([...Object.keys(house.floors), ...Object.keys(house.walls), ...Object.keys(house.roofs), ...house.objects.map((o) => o.id)]), [house]);
  const fresh = useMemo(() => {
    const prev = seen.current;
    const out = new Set<string>();
    if (prev && !reducedMotion && interactive) pieces.forEach((k) => !prev.has(k) && out.add(k));
    return out;
  }, [pieces, reducedMotion, interactive]);
  useEffect(() => {
    seen.current = pieces;
  }, [pieces]);

  /* ───── build drawables ───── */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ext = useMemo(() => exteriorOf(house), [house.paint, house.facade, house.roofColor, house.decor]);
  const layers = useMemo(() => {
    const out: Array<{ L: number; floors: ReactNode[]; rugs: ReactNode[]; items: Drawable[]; roofs: Drawable[] }> = [];
    for (let L = 0; L <= maxVisible; L++) out.push({ L, floors: [], rugs: [], items: [], roofs: [] });

    // floors
    const floorEntries = Object.entries(house.floors)
      .map(([k, f]) => ({ ...parseTileKey(k), m: f.m }))
      .filter((f) => f.L <= maxVisible)
      .sort((a, b) => a.L - b.L || a.x + a.y - (b.x + b.y));
    for (const f of floorEntries) {
      const outdoor = !!getItem(f.m)?.outdoorFloor;
      const born = fresh.has(tileKey(f.L, f.x, f.y));
      out[f.L].floors.push(
        <FloorTileView
          key={`f${f.L}${f.x},${f.y}`}
          className={born ? 'sl-floor-in' : undefined}
          L={f.L}
          x={f.x}
          y={f.y}
          m={f.m}
          outdoor={outdoor}
          sideLeft={!hasBuildingFloor(house, f.L, f.x, f.y + 1)}
          sideRight={!hasBuildingFloor(house, f.L, f.x + 1, f.y)}
        />,
      );
    }

    // walls
    const decorByWall = new Map<string, PlacedObject>();
    house.objects.forEach((o) => o.wall && decorByWall.set(o.wall, o));
    for (const [k, w] of Object.entries(house.walls)) {
      const { L, dir, x, y } = parseWallKey(k);
      if (L > maxVisible) continue;
      const [, front] = edgeTiles(dir, x, y);
      const [back] = edgeTiles(dir, x, y);
      const interior = hasBuildingFloor(house, L, front[0], front[1]);
      const isFrontExterior = !interior && hasBuildingFloor(house, L, back[0], back[1]);
      let height = WALL_H;
      if (view === 'interior') {
        if (wallMode === 'down') height = STUB_H;
        else if (wallMode === 'cutaway' && (isFrontExterior || (!interior && !hasBuildingFloor(house, L, back[0], back[1])))) height = STUB_H;
      }
      const decor = decorByWall.get(k);
      const key = dir === 'h' ? x + 0.5 + y - 0.05 : x - 0.05 + y + 0.5;
      out[L].items.push({
        key,
        id: k,
        node: (
          <WallView key={k} L={L} dir={dir} x={x} y={y} piece={w} height={height} interior={interior} paint={house.paint} ext={ext} openColor={w.open ? variantColor(w.open, w.oc ?? 0) : undefined}>
            {decor && (
              <g opacity={selectedId === decor.id ? 0.75 : 1}>
                <WallDecorArt itemId={decor.item} color={decor.color} />
                {selectedId === decor.id && <rect x={1} y={14} width={30} height={42} rx={4} fill="none" stroke="#e98aa9" strokeWidth={2} strokeDasharray="4 3" />}
              </g>
            )}
          </WallView>
        ),
      });
    }

    // objects
    for (const o of house.objects) {
      if (o.wall || o.level > maxVisible) continue;
      const item = getItem(o.item);
      if (!item) continue;
      const z = objectZ(house, o);
      const node = (
        <g key={o.id} transform={objTransform(o.x, o.y, z, o.rot)} data-obj={o.id}>
          <ObjectNode o={o} L={o.level} selected={selectedId === o.id} fresh={fresh.has(o.id)} />
        </g>
      );
      if (item.placement === 'rug') out[o.level].rugs.push(node);
      else out[o.level].items.push({ key: objKey(o) + (item.category === 'stairs' ? -0.3 : 0), id: o.id, node });
    }

    // roofs — merge runs across the slope direction into continuous gables
    if (view === 'exterior') {
      const roofAt = (L: number, x: number, y: number) => house.roofs[tileKey(L, x, y)];
      const sameGable = (a: { m: string; rot?: 0 | 1 } | undefined, rot: number) => !!a && a.m !== 'roof-flat' && (a.rot ?? 0) === rot;
      /** Ridge tiles that could carry a chimney or weathervane: [L, rot, span, runM, across, along-key]. */
      const ridgeSpots: Array<{ L: number; rot: 0 | 1; span: [number, number]; runM: string; c: number; key: number; width: number }> = [];
      for (const [k, r] of Object.entries(house.roofs)) {
        const { L, x, y } = parseTileKey(k);
        if (L > maxVisible) continue;
        const rot = (r.rot ?? 0) as 0 | 1;
        let span: [number, number] | undefined;
        let runM: string | undefined;
        let openEnd = true;
        let startOpen = true;
        let eaveWall = false;
        if (r.m !== 'roof-flat') {
          if (rot === 0) {
            let y0 = y;
            while (sameGable(roofAt(L, x, y0 - 1), 0)) y0--;
            let y1 = y + 1;
            while (sameGable(roofAt(L, x, y1), 0)) y1++;
            span = [y0, y1];
            runM = roofAt(L, x, y0)!.m;
            // gable end visible unless the next column continues the same run
            let nb = true;
            let pb = true;
            for (let yy = y0; yy < y1; yy++) {
              if (!sameGable(roofAt(L, x + 1, yy), 0)) nb = false;
              if (!sameGable(roofAt(L, x - 1, yy), 0)) pb = false;
            }
            openEnd = !nb;
            startOpen = !pb;
            eaveWall = y + 1 === y1 && !!house.walls[wallKey(L, 'h', x, y1)];
          } else {
            let x0 = x;
            while (sameGable(roofAt(L, x0 - 1, y), 1)) x0--;
            let x1 = x + 1;
            while (sameGable(roofAt(L, x1, y), 1)) x1++;
            span = [x0, x1];
            runM = roofAt(L, x0, y)!.m;
            let nb = true;
            let pb = true;
            for (let xx = x0; xx < x1; xx++) {
              if (!sameGable(roofAt(L, xx, y + 1), 1)) nb = false;
              if (!sameGable(roofAt(L, xx, y - 1), 1)) pb = false;
            }
            openEnd = !nb;
            startOpen = !pb;
            eaveWall = x + 1 === x1 && !!house.walls[wallKey(L, 'v', x1, y)];
          }
          const along0 = rot ? x : y;
          const mid = (span[0] + span[1]) / 2;
          if (mid >= along0 && mid < along0 + 1) ridgeSpots.push({ L, rot, span, runM, c: (rot ? y : x) + 0.5, key: x + y, width: span[1] - span[0] });
        }
        out[L].roofs.push({
          key: x + y,
          id: k,
          node: <RoofView key={k} L={L} x={x} y={y} piece={r} paint={house.paint} ext={ext} openEnd={openEnd} startOpen={startOpen} span={span} runM={runM} eaveWall={eaveWall} />,
        });
      }
      // rooms with no roof yet get a plain ceiling, so Outside never looks down into them
      for (const k of Object.keys(house.floors)) {
        const { L, x, y } = parseTileKey(k);
        if (L > maxVisible || !isUnroofed(house, L, x, y)) continue;
        out[L].roofs.push({
          key: x + y,
          id: `ceil:${k}`,
          node: <CeilingCap L={L} x={x} y={y} front={!isUnroofed(house, L, x, y + 1)} side={!isUnroofed(house, L, x + 1, y)} />,
        });
      }
      // chimney on the highest, widest roof; weathervane on a different ridge tile when there is one
      if (ridgeSpots.length && (ext.decor?.includes('decor-chimney') || ext.decor?.includes('decor-weathervane'))) {
        const ranked = [...ridgeSpots].sort((a, b) => b.L - a.L || b.width - a.width || a.key - b.key);
        const chim = ranked[0];
        if (ext.decor?.includes('decor-chimney')) {
          const g = gableGeom(chim.L, chim.rot, chim.span, chim.runM);
          out[chim.L].roofs.push({ key: chim.key + 0.02, id: 'deco-chimney', node: <Chimney g={g} c={chim.c} /> });
        }
        if (ext.decor?.includes('decor-weathervane')) {
          const vane = ext.decor?.includes('decor-chimney') ? ranked.filter((r) => r.L === chim.L).at(-1) ?? chim : chim;
          const g = gableGeom(vane.L, vane.rot, vane.span, vane.runM);
          const c = vane === chim && ext.decor?.includes('decor-chimney') ? vane.c + 0.3 : vane.c;
          out[vane.L].roofs.push({ key: vane.key + 0.03, id: 'deco-vane', node: <Weathervane g={g} c={c} /> });
        }
      }
    }
    return out;
  }, [house, ext, maxVisible, view, wallMode, selectedId, fresh]);

  /* ───── characters ───── */
  const characterNodes = useMemo(() => {
    const res: Array<{ L: number; d: Drawable }> = [];
    if (avatar && avatarTile) {
      const z = avatarTile.indoor ? floorTop(avatarTile.L) : 0;
      const [sx, sy] = iso(avatarTile.x + 0.5, avatarTile.y + 0.5, z);
      res.push({
        L: avatarTile.L,
        d: { key: avatarTile.x + avatarTile.y + 1.02, id: 'avatar', node: <g key="avatar" transform={`translate(${sx} ${sy})`}><g className="anim-breathe"><Avatar cfg={avatar.cfg} pose={avatar.pose} /></g></g> },
      });
    }
    (companion ? [companion, ...pals] : []).forEach((c, i) => {
      const tile = spots[i]?.tile;
      if (!tile) return;
      const z = hasBuildingFloor(house, tile.L, tile.x, tile.y) ? floorTop(tile.L) : 0;
      const [sx, sy] = iso(tile.x + 0.5, tile.y + 0.6, z);
      res.push({
        L: tile.L,
        // a mood that came from the app (studying, celebrating, asleep) always wins over a habit
        d: { key: tile.x + tile.y + 1.03 + i * 0.001, id: `pet-${c.kind}`, node: <Pet key={`pet-${c.kind}`} look={c.mood === 'idle' ? { ...c, mood: spots[i].mood } : c} x={sx} y={sy} still={!!reducedMotion} /> },
      });
    });
    return res;
  }, [avatar, avatarTile, companion, pals, spots, house, reducedMotion]);

  /* ───── ghost ───── */
  const ghostNode = useMemo(() => {
    if (!ghost) return null;
    const parts: ReactNode[] = [];
    ghost.floors?.forEach((f, i) =>
      parts.push(
        <g key={`gf${i}`} opacity={0.85}>
          <FloorTileView L={f.L} x={f.x} y={f.y} m={f.m} sideLeft sideRight outdoor={!!getItem(f.m)?.outdoorFloor} />
          <Top x={f.x} y={f.y} z={getItem(f.m)?.outdoorFloor ? 1.5 : floorTop(f.L) + 0.5}>
            <rect width={32} height={32} fill={f.ok ? '#7fd88a' : '#f07c7c'} opacity={0.35} />
          </Top>
        </g>,
      ),
    );
    ghost.walls?.forEach((w, i) =>
      parts.push(<WallView key={`gw${i}`} L={w.L} dir={w.dir} x={w.x} y={w.y} piece={{ m: w.m }} height={WALL_H} interior paint={house.paint} ghost={w.ok ? 'ok' : 'bad'} />),
    );
    ghost.roofs?.forEach((r, i) => parts.push(<RoofView key={`gr${i}`} L={r.L} x={r.x} y={r.y} piece={{ m: r.m, rot: r.rot }} paint={house.paint} openEnd ghost={r.ok ? 'ok' : 'bad'} />));
    if (ghost.object) {
      const o = ghost.object;
      const z = objectZ(house, { level: o.L, x: o.x, y: o.y, item: o.item, rot: o.rot });
      parts.push(
        <g key="go" transform={objTransform(o.x, o.y, z, o.rot)} opacity={0.8}>
          <FootDiamond o={o} ok={o.ok} />
          <ItemArt itemId={o.item} color={o.color} level={o.L} />
        </g>,
      );
    }
    if (ghost.decor || ghost.opening) {
      const g = (ghost.decor ?? ghost.opening)!;
      const { L, dir, x, y } = parseWallKey(g.wall);
      const base = house.walls[g.wall];
      if (base) {
        const piece = ghost.opening ? { m: base.m, open: ghost.opening.item } : base;
        parts.push(
          <g key="gd">
            <WallView L={L} dir={dir} x={x} y={y} piece={piece} height={WALL_H} interior={hasBuildingFloor(house, L, ...edgeTiles(dir, x, y)[1])} paint={house.paint} ext={ext} openColor={ghost.opening ? variantColor(ghost.opening.item, ghost.opening.color) : undefined}>
              {ghost.decor && <WallDecorArt itemId={ghost.decor.item} color={ghost.decor.color} />}
            </WallView>
            <WallView L={L} dir={dir} x={x} y={y} piece={{ m: 'wall-cream' }} height={WALL_H} interior paint={house.paint} ghost={g.ok ? 'ok' : 'bad'} />
          </g>,
        );
      } else {
        // no wall: show red marker at edge
        const [a, b] = dir === 'h' ? [iso(x, y, floorTop(L)), iso(x + 1, y, floorTop(L))] : [iso(x, y, floorTop(L)), iso(x, y + 1, floorTop(L))];
        parts.push(<line key="gdx" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#f07c7c" strokeWidth={4} strokeLinecap="round" />);
      }
    }
    ghost.erase?.tiles?.forEach((t, i) =>
      parts.push(
        <Top key={`ge${i}`} x={t.x} y={t.y} z={floorAt(house, t.L, t.x, t.y) && !isOutdoorFloor(house, t.L, t.x, t.y) ? floorTop(t.L) + 0.5 : 1.5}>
          <rect width={32} height={32} fill="#f07c7c" opacity={0.4} stroke="#c24646" strokeDasharray="3 3" />
        </Top>,
      ),
    );
    if (ghost.erase?.wall) {
      const { L, dir, x, y } = parseWallKey(ghost.erase.wall);
      parts.push(<WallView key="gew" L={L} dir={dir} x={x} y={y} piece={{ m: 'wall-cream' }} height={WALL_H} interior paint={house.paint} ghost="bad" />);
    }
    return <g pointerEvents="none">{parts}</g>;
  }, [ghost, house]);

  /* ───── pointer handling ───── */
  const toGrid = useCallback(
    (e: React.PointerEvent): { x: number; y: number } | null => {
      const g = camRef.current;
      const ctm = g?.getScreenCTM();
      if (!g || !ctm) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      const z = level === 0 ? 0 : floorTop(Math.min(level, 2));
      return unIso(p.x, p.y, z);
    },
    [level],
  );

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const panning = panMode || e.button === 1 || e.button === 2 || spaceDown.current || !onGrid;
    drag.current = { px: e.clientX, py: e.clientY, cx: cam.x, cy: cam.y, panning };
    if (!panning && onGrid) {
      const g = toGrid(e);
      if (g) onGrid({ kind: 'down', ...g, shift: e.shiftKey });
    }
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const d = drag.current;
    if (d?.panning) {
      const svg = svgRef.current!;
      const scale = vb.w / svg.clientWidth;
      setCam((c) => ({ ...c, x: d.cx + (e.clientX - d.px) * scale, y: d.cy + (e.clientY - d.py) * scale }));
      return;
    }
    if (onGrid) {
      const g = toGrid(e);
      if (g) onGrid({ kind: 'move', ...g, shift: e.shiftKey });
    }
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!interactive || d?.panning) return;
    if (onGrid) {
      const g = toGrid(e);
      if (g) onGrid({ kind: 'up', ...g, shift: e.shiftKey });
    }
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!interactive) return;
    const f = e.deltaY > 0 ? 0.9 : 1.1;
    setCam((c) => ({ ...c, s: Math.min(3, Math.max(0.5, c.s * f)) }));
  };

  const cx = vb.x + vb.w / 2;
  const cy = vb.y + vb.h / 2;

  return (
    <svg
      ref={svgRef}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      className={className}
      width={width}
      height={height}
      role="img"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => onGrid?.({ kind: 'leave', x: -1, y: -1, shift: false })}
      onWheel={onWheel}
      onContextMenu={(e) => interactive && e.preventDefault()}
      style={{ touchAction: interactive ? 'none' : undefined, cursor: panMode ? 'grab' : undefined }}
    >
      <MaterialDefs />
      <LandDefs />
      {setting !== 'island' && <LotDefs />}
      <g ref={camRef} transform={`translate(${cam.x} ${cam.y}) translate(${cx} ${cy}) scale(${cam.s}) translate(${-cx} ${-cy})`}>
        {setting === 'island' ? (
          <>
            {/* meadow, raised grass plot and natural details */}
            <Meadow house={house} scenery={scenery} />
            {expansion && <ExpansionLayer o={expansion} />}
            <LandPlot house={house} fresh={freshLand} />
            <GroundDetails house={house} occupied={occupied} />
            {showGrid && <BuildGrid house={house} />}
          </>
        ) : setting === 'flat' ? (
          <LotGround house={house} flat />
        ) : (
          <>
            {/* the lot in town: town ground, street, lawn, then the hedges and trees behind */}
            <LotGround house={house} fresh={freshLand} />
            {expansion && <ExpansionLayer o={expansion} z={0.6} />}
            <GroundDetails house={house} occupied={occupied} />
            {showGrid && <LotGrid house={house} />}
            <LotScenery house={house} part="back" />
          </>
        )}
        {layers.map((layer) => {
          const items = [...layer.items, ...characterNodes.filter((c) => c.L === layer.L).map((c) => c.d)].sort((a, b) => a.key - b.key);
          return (
            <g key={layer.L}>
              {layer.floors}
              {showGrid && layer.L === level && layer.L > 0 && <LevelGrid house={house} L={layer.L} />}
              {layer.rugs}
              {items.map((d) => (
                <g key={d.id} className={fresh.has(d.id) && house.walls[d.id] ? 'sl-wall-in' : undefined}>
                  {d.node}
                </g>
              ))}
              {layer.roofs.sort((a, b) => a.key - b.key).map((r) => (
                <g key={r.id} className={fresh.has(r.id) ? 'sl-roof-in' : undefined}>
                  {r.node}
                </g>
              ))}
            </g>
          );
        })}
        {ghostNode}
        {setting === 'lot' && <LotScenery house={house} part="front" />}
        {!showGrid && setting !== 'flat' && <LandCreatures house={house} />}
        {setting === 'lot' && !reducedMotion && <CloudShadows house={house} />}
        {overlay}
      </g>
    </svg>
  );
});

function LevelGrid({ house, L }: { house: HouseLayout; L: number }) {
  // faint guide showing the footprint of the storey below, where new floors can be built
  const tiles = Object.keys(house.floors)
    .map(parseTileKey)
    .filter((t) => t.L === L - 1);
  return (
    <g pointerEvents="none">
      {tiles.map((t) => (
        <Top key={`${t.x},${t.y}`} x={t.x} y={t.y} z={floorTop(L)}>
          <rect width={32} height={32} fill="none" stroke="#e98aa9" strokeOpacity={0.5} strokeDasharray="3 3" />
        </Top>
      ))}
    </g>
  );
}

function pickAvatarTile(h: HouseLayout, maxL: number): { L: number; x: number; y: number; indoor: boolean } | null {
  const desks = h.objects.filter((o) => o.level <= maxL && getItem(o.item)?.id.startsWith('desk'));
  for (const d of desks) {
    const item = getItem(d.item)!;
    const [w, dd] = footprint(item, d.rot);
    const cand = d.rot ? { x: d.x + w, y: d.y } : { x: d.x, y: d.y + dd };
    if (tileFree(h, d.level, cand.x, cand.y)) return { L: d.level, ...cand, indoor: true };
  }
  const floors = Object.keys(h.floors)
    .map(parseTileKey)
    .filter((t) => t.L <= maxL && hasBuildingFloor(h, t.L, t.x, t.y) && tileFree(h, t.L, t.x, t.y))
    .sort((a, b) => b.L - a.L || b.x + b.y - (a.x + a.y));
  if (floors.length) {
    const t = floors[Math.floor(floors.length / 2)];
    return { ...t, indoor: true };
  }
  const b = landBounds(h);
  return { L: 0, x: Math.floor((b.x0 + b.x1) / 2), y: b.y1 - 2, indoor: false };
}

function tileFree(h: HouseLayout, L: number, x: number, y: number) {
  if (!ownsTile(h, x, y)) return false;
  return !h.objects.some((o) => {
    if (o.level !== L || o.wall) return false;
    if (getItem(o.item)?.placement === 'rug') return false;
    return objectTiles(o).some(([a, b]) => a === x && b === y);
  });
}

export interface PetLook {
  kind: CompanionKind;
  mood: Mood;
  accessory?: string;
  coat?: string;
}
interface PetSpot {
  tile: { L: number; x: number; y: number } | null;
  mood: Mood;
}
const NO_PALS: PetLook[] = [];

/** One companion on the land. Tap them: a little hop and a few hearts. Purely affectionate, no rewards attached. */
function Pet({ look, x, y, still }: { look: PetLook; x: number; y: number; still: boolean }) {
  const [joy, setJoy] = useState(0);
  const [happy, setHappy] = useState(false);
  useEffect(() => {
    if (!joy) return;
    setHappy(true);
    const t = window.setTimeout(() => setHappy(false), 1600);
    return () => window.clearTimeout(t);
  }, [joy]);
  return (
    <g style={{ transform: `translate(${x}px, ${y}px)`, transition: still ? undefined : 'transform 2.5s ease-in-out' }}>
      <g
        onPointerDown={(e) => {
          if (look.mood === 'sleep') return;
          e.stopPropagation();
          setJoy((n) => n + 1);
        }}
        style={{ cursor: look.mood === 'sleep' ? undefined : 'pointer' }}
      >
        <ellipse cx={0} cy={-8} rx={14} ry={14} fill="transparent" />
        <g key={joy} className={joy && !still ? 'm-hop' : undefined}>
          <Companion kind={look.kind} mood={joy && happy ? 'happy' : look.mood} accessory={look.accessory} coat={look.coat} />
        </g>
      </g>
      {joy > 0 && happy && (
        <g key={`h${joy}`} pointerEvents="none" aria-hidden>
          {[-9, 2, 11].map((dx, i) => (
            <path key={i} className="sl-heart-rise" style={{ animationDelay: `${i * 0.12}s` }} transform={`translate(${dx} ${-30 - i * 3}) scale(${0.55 + (i % 2) * 0.15})`} d="M0 3 C-6 -2 -6 -7 -2.5 -7 C-1 -7 0 -6 0 -5 C0 -6 1 -7 2.5 -7 C6 -7 6 -2 0 3Z" fill="#f27a9b" stroke="#fff" strokeWidth={1} />
          ))}
        </g>
      )}
    </g>
  );
}

function pickPetTile(h: HouseLayout, avoid: { L: number; x: number; y: number } | null) {
  const L = avoid?.L ?? 0;
  const cands: Array<{ L: number; x: number; y: number }> = [];
  if (avoid && hasBuildingFloor(h, L, avoid.x, avoid.y)) {
    Object.keys(h.floors)
      .map(parseTileKey)
      .filter((t) => t.L === L && hasBuildingFloor(h, L, t.x, t.y) && tileFree(h, L, t.x, t.y) && !(t.x === avoid.x && t.y === avoid.y))
      .forEach((t) => cands.push(t));
  } else {
    const b = landBounds(h);
    for (let x = b.x0; x < b.x1; x++)
      for (let y = b.y0; y < b.y1; y++) if (!floorAt(h, 0, x, y) && tileFree(h, 0, x, y) && !(avoid && avoid.x === x && avoid.y === y)) cands.push({ L: 0, x, y });
  }
  if (!cands.length) return null;
  if (avoid) {
    cands.sort((a, b) => Math.abs(a.x - avoid.x) + Math.abs(a.y - avoid.y) - (Math.abs(b.x - avoid.x) + Math.abs(b.y - avoid.y)));
    const near = cands.slice(0, Math.min(6, cands.length));
    return near[Math.floor(Math.random() * near.length)];
  }
  return cands[Math.floor(Math.random() * cands.length)];
}

type Box = { x: number; y: number; w: number; h: number };
function useEasedBox(target: Box, reduced: boolean): Box {
  const [box, setBox] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const from = cur.current;
    if (reduced || (from.x === target.x && from.y === target.y && from.w === target.w && from.h === target.h)) {
      cur.current = target;
      setBox(target);
      return;
    }
    const t0 = performance.now();
    const dur = 900;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const b = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e };
      cur.current = b;
      setBox(b);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target.x, target.y, target.w, target.h, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}
