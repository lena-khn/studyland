/**
 * Build Mode — a cozy construction game. The world fills the screen; tools
 * float on top; a bottom construction dock holds illustrated item cards by
 * category (Land, Foundations, Walls, Floors, Doors, Windows, Roofs, Stairs,
 * Furniture, Decorations, Garden, Pets). All placement rules live in
 * src/engine/layout.ts and land rules in src/engine/land.ts.
 */
import { STARTER_STEPS, starterStep, type StarterStep } from '@/features/house/starterRoom';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Check, ChevronDown, ChevronUp, Copy, Eraser, Eye, Hand, Home, LocateFixed, Lock, Minus, MousePointer2, PaintRoller, Plus, Redo2, RotateCw, Sparkles, Trash2, Undo2, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { HouseScene, type Ghost, type GridEvent, type SceneHandle, type WallMode } from '@/engine/HouseScene';
import { CATALOG, getItem, type CatalogItem } from '@/engine/catalog';
import {
  canPlaceFloor,
  canPlaceObject,
  canPlaceOpening,
  canPlaceRoof,
  canPlaceWall,
  canPlaceWallDecor,
  canRemoveFloor,
  clearRoofBelow,
  floorAt,
  maxLevelsFor,
  nearestEdge,
  objectTiles,
  placedCounts,
  rectTiles,
  tileKey,
  wallKey,
  wallLine,
  withFloor,
  withObject,
  withOpening,
  withRoof,
  withWall,
  withoutFloor,
  withoutObject,
  withoutRoof,
  withoutWall,
  type Check as Chk,
} from '@/engine/layout';
import { BLOCK, LAND_TIERS, blockKey, canBuyBlocks, currentTier, expansionCandidates, landArea, landBounds, lockedCandidates, nextTier, purchasedCount, quote, tierBundle, withBlocks } from '@/engine/land';
import type { HouseLayout, PlacedObject } from '@/engine/types';
import { PLUS_REASON, meetsRequirement, useGame } from '@/stores/game';
import { PlusBadge } from '@/features/plus/PlusMark';
import { endUse, plusGate, startUse, withinLimit } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { Designs } from '@/features/house/Designs';
import { HouseStyles } from '@/features/house/HouseStyles';
import { duplicate, restyle } from '@/features/house/tools';
import { ItemThumb, variantColor } from '@/assets/registry';
import { COMPANIONS, Companion } from '@/assets/characters';
import { PointCoin } from '@/components/brand';
import { Button, Pill } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { cn, uid } from '@/lib/utils';
import { stepFromMinutes, unlockHours } from '@/game/config';
import { usePrefersReducedMotion } from '@/lib/hooks';
import { useSettings } from '@/stores/settings';
import { useDayPhase } from '@/world/daynight';
import { FloatingTimer } from '@/features/focus/FloatingTimer';
import { useTimer } from '@/stores/timer';

type Tool = 'select' | 'floor' | 'wall' | 'opening' | 'roof' | 'object' | 'erase' | 'pan' | 'land';

/** Utility tools on the floating rail (keyboard 1–3). */
const TOOLS: Array<{ id: Tool; label: string; icon: ReactNode; key: string }> = [
  { id: 'select', label: 'Select & move', icon: <MousePointer2 size={18} />, key: '1' },
  { id: 'erase', label: 'Store away', icon: <Eraser size={18} />, key: '2' },
  { id: 'pan', label: 'Move camera', icon: <Hand size={18} />, key: '3' },
];

type CatId = 'land' | 'foundations' | 'walls' | 'floors' | 'doors' | 'windows' | 'roofs' | 'stairs' | 'furniture' | 'decor' | 'garden' | 'pets';
interface CatDef {
  id: CatId;
  label: string;
  hint: string;
  thumb: string | null; // representative item id for the illustrated tab
  filter: (i: CatalogItem) => boolean;
  subs?: Array<{ id: string; label: string; filter: (i: CatalogItem) => boolean }>;
}
const indoorFloor = (i: CatalogItem) => i.placement === 'floor-tile' && !i.outdoorFloor;
const CATS: CatDef[] = [
  { id: 'land', label: 'Land', hint: 'Pick patches beside your lawn.', thumb: null, filter: () => false },
  { id: 'foundations', label: 'Foundations', hint: 'Drag across the lawn.', thumb: 'floor-oak', filter: indoorFloor },
  { id: 'walls', label: 'Walls', hint: 'Drag along the grid lines.', thumb: 'wall-peach-stripe', filter: (i) => i.category === 'wall' },
  { id: 'floors', label: 'Floors', hint: 'Upper floors rest on the one below.', thumb: 'floor-herringbone', filter: indoorFloor },
  { id: 'doors', label: 'Doors', hint: 'Click a wall.', thumb: 'door-wood', filter: (i) => i.placement === 'opening' && i.id.startsWith('door') },
  { id: 'windows', label: 'Windows', hint: 'Click a wall.', thumb: 'window-curtain', filter: (i) => i.placement === 'opening' && !i.id.startsWith('door') },
  { id: 'roofs', label: 'Roofs', hint: 'Drag over the top floor · R turns the ridge.', thumb: 'roof-terracotta', filter: (i) => i.category === 'roof' },
  { id: 'stairs', label: 'Stairs', hint: 'Needs open space above.', thumb: 'stairs', filter: (i) => i.category === 'stairs' },
  {
    id: 'furniture',
    label: 'Furniture',
    hint: 'Drag onto the floor · R rotates.',
    thumb: 'sofa',
    filter: (i) => ['furniture', 'kitchen', 'lighting', 'rug'].includes(i.category) && !['pet-bed', 'cat-tree'].includes(i.id),
    subs: [
      { id: 'all', label: 'Everything', filter: () => true },
      { id: 'furniture', label: 'Living & study', filter: (i) => i.category === 'furniture' },
      { id: 'kitchen', label: 'Kitchen & bath', filter: (i) => i.category === 'kitchen' },
      { id: 'lighting', label: 'Lighting', filter: (i) => i.category === 'lighting' },
      { id: 'rug', label: 'Rugs', filter: (i) => i.category === 'rug' },
    ],
  },
  {
    id: 'decor',
    label: 'Decorations',
    hint: 'Wall pieces hang on walls.',
    thumb: 'plant-monstera',
    filter: (i) => ['decor', 'plant'].includes(i.category),
    subs: [
      { id: 'all', label: 'Everything', filter: () => true },
      { id: 'decor', label: 'On the walls', filter: (i) => i.category === 'decor' },
      { id: 'plant', label: 'Houseplants', filter: (i) => i.category === 'plant' },
    ],
  },
  {
    id: 'garden',
    label: 'Garden',
    hint: 'For the lawn.',
    thumb: 'tree',
    filter: (i) => i.category === 'garden' || (i.placement === 'floor-tile' && !!i.outdoorFloor),
    subs: [
      { id: 'all', label: 'Everything', filter: () => true },
      { id: 'paths', label: 'Paths', filter: (i) => i.placement === 'floor-tile' },
      { id: 'garden', label: 'Plants & things', filter: (i) => i.category === 'garden' },
    ],
  },
  { id: 'pets', label: 'Pets', hint: 'Who keeps you company.', thumb: null, filter: (i) => ['pet-bed', 'cat-tree'].includes(i.id) },
];

function toolForItem(i: CatalogItem): Tool {
  switch (i.placement) {
    case 'floor-tile':
      return 'floor';
    case 'wall-piece':
      return 'wall';
    case 'opening':
      return 'opening';
    case 'roof':
      return 'roof';
    default:
      return 'object';
  }
}

function costOf(next: HouseLayout, owned: Record<string, number>) {
  const used = placedCounts(next);
  let cost = 0;
  const buys: Array<[string, number]> = [];
  for (const [id, n] of Object.entries(used)) {
    const extra = n - (owned[id] ?? 0);
    if (extra > 0) {
      cost += (getItem(id)?.price ?? 0) * extra;
      buys.push([id, extra]);
    }
  }
  return { cost, buys };
}

/** The guided first room card: what the next step is, what it costs, one button to preview it. */
function StarterGuide({ step, cost, points, onShow, onDismiss }: { step: StarterStep; cost: number; points: number; onShow: () => void; onDismiss: () => void }) {
  const short = cost > points;
  return (
    <div className="anim-rise sl-surface flex max-w-[min(94vw,36rem)] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" role="region" aria-label="Your first room">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-[11px] font-black uppercase tracking-wider text-muted">
          Your first room · step {step.index} of {STARTER_STEPS}
        </p>
        <p className="font-display text-lg font-semibold leading-tight">{step.title}</p>
        <p className="text-sm text-muted">{short ? `${cost - points} more Study Points needed. One focus session will cover it.` : step.body}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('flex items-center gap-1 rounded-full px-3 py-1 font-extrabold', short ? 'bg-ink/[0.06] text-muted' : 'bg-butter')}>
          <PointCoin size={16} /> {cost}
        </span>
        {short ? (
          <Link to="/app/focus">
            <Button size="sm">Start focusing</Button>
          </Link>
        ) : (
          <Button size="sm" onClick={onShow}>
            Show me
          </Button>
        )}
        <button onClick={onDismiss} className="rounded-full px-2 py-1 text-xs font-bold text-muted hover:text-ink" title="Hide this guide; build freely instead">
          I’ll build my own way
        </button>
      </div>
    </div>
  );
}

export default function BuildPage() {
  const { house, owned, wallet, commitHouse, undo, redo, past, future } = useGame(
    useShallow((s) => ({ house: s.house, owned: s.owned, wallet: s.wallet, commitHouse: s.commitHouse, undo: s.undo, redo: s.redo, past: s.past.length, future: s.future.length })),
  );
  const askBeforeSpend = useRef(true);
  const scene = useRef<SceneHandle>(null);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const [params, setParams] = useSearchParams();
  const [cat, setCatId] = useState<CatId>(() => (params.get('tool') === 'land' ? 'land' : params.get('tool') === 'roof' ? 'roofs' : Object.keys(house.floors).length ? 'furniture' : 'foundations'));
  const [tool, setTool] = useState<Tool>(() => (params.get('tool') === 'land' ? 'land' : params.get('tool') === 'roof' ? 'roof' : Object.keys(house.floors).length ? 'object' : 'floor'));
  const [sub, setSub] = useState<string>('all');
  const [landSel, setLandSel] = useState<string[]>([]);
  const [hoverBlock, setHoverBlock] = useState<string | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const buyLand = useGame((s) => s.buyLand);
  const freshLand = useGame((s) => s.freshLand);
  const [itemByTool, setItemByTool] = useState<Partial<Record<Tool, string>>>({ floor: 'floor-oak', wall: 'wall-cream', opening: 'door-wood', roof: 'roof-terracotta', object: 'desk' });
  const [color, setColor] = useState(0);
  const [rot, setRot] = useState<0 | 1>(0);
  const maxLevels = maxLevelsFor(owned);
  const [level, setLevel] = useState(0);
  const [view, setView] = useState<'interior' | 'exterior'>('interior');
  const [wallMode, setWallMode] = useState<WallMode>('cutaway');
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [pending, setPending] = useState<{ next: HouseLayout; cost: number; label: string; /** an advanced tool: confirming uses a free try */ tool?: boolean } | null>(null);
  const [designs, setDesigns] = useState(false);
  const [styles, setStyles] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  // the guided first room: one proposed step at a time (see features/house/starterRoom)
  const guideOff = useGame((s) => s.profile.tutorialStep === -1);
  const updateProfile = useGame((s) => s.updateProfile);
  const guide = useMemo(() => (guideOff ? null : starterStep(house, maxLevels)), [house, maxLevels, guideOff]);
  const showGuideStep = () => {
    if (!guide) return;
    // roofs and the front door read best from outside
    if (guide.id === 'roof' || guide.id === 'door') setView('exterior');
    setPending({ next: guide.next, cost: costOf(guide.next, owned).cost, label: guide.label });
  };

  const itemId = itemByTool[tool];
  const item = itemId ? getItem(itemId) : undefined;
  const L = Math.min(level, maxLevels - 1);
  const effectiveView = tool === 'roof' ? 'exterior' : view;
  const studyMin = wallet.studyMin;

  useEffect(() => setColor(0), [itemId]);
  useEffect(() => {
    setSaved(false);
    const t = window.setTimeout(() => setSaved(true), 600);
    return () => window.clearTimeout(t);
  }, [house]);

  /* ───── compute candidate change from current gesture ───── */
  const candidate = useMemo((): { next: HouseLayout | null; ghost: Ghost | null; check: Chk; label: string } => {
    const none = { next: null, ghost: null, check: { ok: false } as Chk, label: '' };
    if (!hover) return none;
    const tile = { x: Math.floor(hover.x), y: Math.floor(hover.y) };
    switch (tool) {
      case 'floor': {
        if (!itemId) return none;
        const a = dragStart ? { x: Math.floor(dragStart.x), y: Math.floor(dragStart.y) } : tile;
        let next = house;
        const g: NonNullable<Ghost['floors']> = [];
        const tiles = rectTiles(a, tile).sort((p, q) => Math.abs(p[0] - a.x) + Math.abs(p[1] - a.y) - (Math.abs(q[0] - a.x) + Math.abs(q[1] - a.y)));
        let firstBad: string | undefined;
        for (const [x, y] of tiles) {
          const c = canPlaceFloor(next, L, x, y, itemId, maxLevels);
          g.push({ L, x, y, m: itemId, ok: c.ok });
          if (c.ok) next = clearRoofBelow(withFloor(next, L, x, y, itemId), L, x, y);
          else firstBad ??= c.reason;
        }
        const okCount = g.filter((t) => t.ok).length;
        return { next: okCount ? next : null, ghost: { floors: g }, check: okCount ? { ok: true } : { ok: false, reason: firstBad }, label: `${okCount} × ${item?.name}` };
      }
      case 'wall': {
        if (!itemId) return none;
        const a = dragStart ?? hover;
        const edges = dragStart ? wallLine(a, hover) : [nearestEdge(hover)];
        let next = house;
        const g: NonNullable<Ghost['walls']> = [];
        let firstBad: string | undefined;
        for (const e of edges) {
          const c = canPlaceWall(next, L, e.dir, e.x, e.y, itemId, maxLevels);
          g.push({ L, ...e, m: itemId, ok: c.ok });
          if (c.ok) next = withWall(next, L, e.dir, e.x, e.y, itemId);
          else firstBad ??= c.reason;
        }
        const okCount = g.filter((t) => t.ok).length;
        return { next: okCount ? next : null, ghost: { walls: g }, check: okCount ? { ok: true } : { ok: false, reason: firstBad }, label: `${okCount} × ${item?.name}` };
      }
      case 'roof': {
        if (!itemId) return none;
        const a = dragStart ? { x: Math.floor(dragStart.x), y: Math.floor(dragStart.y) } : tile;
        let next = house;
        const g: NonNullable<Ghost['roofs']> = [];
        let firstBad: string | undefined;
        for (const [x, y] of rectTiles(a, tile)) {
          const c = canPlaceRoof(next, L, x, y, itemId);
          g.push({ L, x, y, m: itemId, rot, ok: c.ok });
          if (c.ok) next = withRoof(next, L, x, y, itemId, rot);
          else firstBad ??= c.reason;
        }
        const okCount = g.filter((t) => t.ok).length;
        return { next: okCount ? next : null, ghost: { roofs: g }, check: okCount ? { ok: true } : { ok: false, reason: firstBad }, label: `${okCount} × ${item?.name}` };
      }
      case 'opening': {
        if (!itemId) return none;
        const e = nearestEdge(hover);
        const key = wallKey(L, e.dir, e.x, e.y);
        const c = canPlaceOpening(house, key, itemId, color);
        return { next: c.ok ? withOpening(house, key, itemId, color) : null, ghost: { opening: { wall: key, item: itemId, color, ok: c.ok } }, check: c, label: item?.name ?? '' };
      }
      case 'object': {
        if (!itemId || !item) return none;
        if (item.placement === 'wall-decor') {
          const e = nearestEdge(hover);
          const key = wallKey(L, e.dir, e.x, e.y);
          const c = canPlaceWallDecor(house, key, itemId);
          const o: PlacedObject = { id: uid('obj'), item: itemId, level: L, x: e.x, y: e.y, rot: 0, color, wall: key };
          return { next: c.ok ? withObject(house, o) : null, ghost: { decor: { item: itemId, wall: key, color, ok: c.ok } }, check: c, label: item.name };
        }
        const c = canPlaceObject(house, itemId, L, tile.x, tile.y, rot, maxLevels);
        const o: PlacedObject = { id: uid('obj'), item: itemId, level: L, x: tile.x, y: tile.y, rot, color };
        return { next: c.ok ? withObject(house, o) : null, ghost: { object: { item: itemId, L, x: tile.x, y: tile.y, rot, color, ok: c.ok } }, check: c, label: item.name };
      }
      case 'select': {
        if (!moving) return none;
        const o = house.objects.find((p) => p.id === moving.id);
        if (!o || o.wall) return none;
        const nx = tile.x - moving.dx;
        const ny = tile.y - moving.dy;
        const c = canPlaceObject(house, o.item, L, nx, ny, o.rot, maxLevels, o.id);
        const moved = { ...o, x: nx, y: ny, level: L };
        return {
          next: c.ok ? withObject(house, moved) : null,
          ghost: { object: { item: o.item, L, x: nx, y: ny, rot: o.rot, color: o.color, ok: c.ok } },
          check: c,
          label: `Move ${getItem(o.item)?.name}`,
        };
      }
      case 'erase': {
        const e = nearestEdge(hover);
        const near = Math.min(Math.abs(hover.x - Math.round(hover.x)), Math.abs(hover.y - Math.round(hover.y))) < 0.18;
        const wk = wallKey(L, e.dir, e.x, e.y);
        if (near && house.walls[wk]) {
          const w = house.walls[wk];
          const decor = house.objects.find((o) => o.wall === wk);
          if (decor) return { next: withoutObject(house, decor.id), ghost: { erase: { wall: wk } }, check: { ok: true }, label: `Remove ${getItem(decor.item)?.name}` };
          if (w.open) return { next: withOpening(house, wk, undefined), ghost: { erase: { wall: wk } }, check: { ok: true }, label: `Remove ${getItem(w.open)?.name}` };
          return { next: withoutWall(house, wk), ghost: { erase: { wall: wk } }, check: { ok: true }, label: `Remove ${getItem(w.m)?.name}` };
        }
        const obj = [...house.objects]
          .reverse()
          .filter((o) => !o.wall && o.level === L && objectTiles(o).some(([a, b]) => a === tile.x && b === tile.y))
          .sort((a, b) => Number(getItem(a.item)?.placement === 'rug') - Number(getItem(b.item)?.placement === 'rug'))[0];
        if (obj) return { next: withoutObject(house, obj.id), ghost: { erase: { tiles: objectTiles(obj).map(([x, y]) => ({ L, x, y })) } }, check: { ok: true }, label: `Remove ${getItem(obj.item)?.name}` };
        if (effectiveView === 'exterior' && house.roofs[tileKey(L, tile.x, tile.y)])
          return { next: withoutRoof(house, L, tile.x, tile.y), ghost: { erase: { tiles: [{ L, ...tile }] } }, check: { ok: true }, label: 'Remove roof tile' };
        if (floorAt(house, L, tile.x, tile.y)) {
          const c = canRemoveFloor(house, L, tile.x, tile.y);
          return { next: c.ok ? withoutFloor(house, L, tile.x, tile.y) : null, ghost: { erase: { tiles: [{ L, ...tile }] } }, check: c, label: 'Remove floor tile' };
        }
        return none;
      }
      case 'land':
      default:
        return none;
    }
  }, [hover, tool, itemId, item, dragStart, house, L, maxLevels, rot, color, moving, effectiveView]);

  const { cost } = candidate.next ? costOf(candidate.next, owned) : { cost: 0 };
  const affordable = cost <= wallet.points;
  const locked = item ? !meetsRequirement(item.id, owned, wallet.studyMin).ok : false;

  const apply = useCallback(
    (next: HouseLayout, label: string, c: number) => {
      if (c > 0 && askBeforeSpend.current) {
        setPending({ next, cost: c, label });
        return;
      }
      const r = commitHouse(next, { label });
      setMsg(r.ok ? (r.spent ? `Built! −${r.spent} Study Points` : 'Placed from your inventory') : r.reason ?? 'Could not place that.');
    },
    [commitHouse],
  );

  const onGrid = (e: GridEvent) => {
    if (pending) return;
    if (e.kind === 'leave') {
      setHover(null);
      return;
    }
    const p = { x: e.x, y: e.y };
    if (tool === 'land') {
      const bk = blockKey(Math.floor(p.x / BLOCK), Math.floor(p.y / BLOCK));
      setHoverBlock(bk);
      if (e.kind === 'up') toggleBlock(bk);
      return;
    }
    setHover(p);
    if (e.kind === 'down') {
      setMsg(null);
      if (tool === 'select') {
        const tile = { x: Math.floor(p.x), y: Math.floor(p.y) };
        const edge = nearestEdge(p);
        const wk = wallKey(L, edge.dir, edge.x, edge.y);
        const obj =
          house.objects.find((o) => !o.wall && o.level === L && getItem(o.item)?.placement !== 'rug' && objectTiles(o).some(([a, b]) => a === tile.x && b === tile.y)) ??
          house.objects.find((o) => o.wall === wk) ??
          house.objects.find((o) => !o.wall && o.level === L && objectTiles(o).some(([a, b]) => a === tile.x && b === tile.y));
        setSelected(obj?.id ?? null);
        if (obj && !obj.wall) setMoving({ id: obj.id, dx: tile.x - obj.x, dy: tile.y - obj.y });
        return;
      }
      if (tool === 'floor' || tool === 'wall' || tool === 'roof') setDragStart(p);
    }
    if (e.kind === 'up') {
      if (tool === 'select') {
        if (moving && candidate.next) {
          const o = house.objects.find((x) => x.id === moving.id);
          const t = { x: Math.floor(p.x) - moving.dx, y: Math.floor(p.y) - moving.dy };
          if (o && (o.x !== t.x || o.y !== t.y || o.level !== L)) apply(candidate.next, candidate.label, 0);
        }
        setMoving(null);
        return;
      }
      if (candidate.next && !locked) apply(candidate.next, candidate.label, cost);
      else if (candidate.check.reason) setMsg(locked ? meetsRequirement(item!.id, owned, wallet.studyMin).reason ?? 'Locked' : candidate.check.reason);
      setDragStart(null);
    }
  };

  /* ───── keyboard ───── */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'Escape') {
        setDragStart(null);
        setSelected(null);
        setPending(null);
        setMoving(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) removeSelected();
      else {
        const t = TOOLS.find((x) => x.key === e.key);
        if (t && !mod) pickTool(t.id);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const sel = house.objects.find((o) => o.id === selected);
  const selItem = sel ? getItem(sel.item) : undefined;
  const rotate = () => {
    if (tool === 'select' && sel && !sel.wall) {
      const nr = (sel.rot ? 0 : 1) as 0 | 1;
      const c = canPlaceObject(house, sel.item, sel.level, sel.x, sel.y, nr, maxLevels, sel.id);
      if (c.ok) commitHouse(withObject(house, { ...sel, rot: nr }), { label: 'Rotate' });
      else setMsg(c.reason ?? 'Can’t rotate here');
    } else setRot((r) => (r ? 0 : 1));
  };
  const removeSelected = () => {
    if (!sel) return;
    commitHouse(withoutObject(house, sel.id), { label: 'Remove' });
    setSelected(null);
    setMsg(`${selItem?.name} returned to your inventory`);
  };
  const recolor = (i: number) => sel && commitHouse(withObject(house, { ...sel, color: i }), { label: 'Recolor' });

  /* ───── advanced tools: previewed first, a free try is used only when you confirm ───── */
  const propose = (next: HouseLayout | null, label: string, none: string) => {
    if (!next) return setMsg(none);
    setPending({ next, cost: costOf(next, owned).cost, label, tool: true });
  };
  const restyled = useMemo(() => (item && (tool === 'wall' || tool === 'floor') ? restyle(house, L, item) : null), [item, tool, house, L]);
  const confirmPending = async () => {
    if (!pending || confirming) return;
    const p = pending;
    setConfirming(true);
    const ref = p.tool ? await startUse('build-tools', { title: p.label }) : null;
    setConfirming(false);
    setPending(null);
    if (p.tool && !ref) return;
    const r = commitHouse(p.next, { label: p.label });
    if (ref) void endUse('build-tools', ref, !r.ok);
    setMsg(r.ok ? (r.spent ? `Built! −${r.spent} Study Points` : 'Done. Undo brings it back.') : r.reason ?? 'Could not build');
  };

  const counts = useMemo(() => placedCounts(house), [house]);
  const phase = useDayPhase('town');
  const timerActive = useTimer((st) => !!st.active);
  const catDef = CATS.find((c) => c.id === cat)!;
  const palette = useMemo(() => {
    const subF = catDef.subs?.find((s) => s.id === sub)?.filter ?? (() => true);
    return CATALOG.filter((i) => !i.retired && catDef.filter(i) && subF(i));
  }, [catDef, sub]);

  /* ───── category / tool / item picking ───── */
  const pickTool = (t: Tool) => {
    setTool(t);
    setSelected(null);
    setMoving(null);
    setDragStart(null);
  };
  const pickItem = (i: CatalogItem) => {
    const t = toolForItem(i);
    setItemByTool((m) => ({ ...m, [t]: i.id }));
    pickTool(t);
  };
  const pickCat = (c: CatId) => {
    setCatId(c);
    setSub('all');
    setDockOpen(true);
    if (c === 'land') {
      pickTool('land');
      setParams({ tool: 'land' }, { replace: true });
      return;
    }
    if (params.get('tool')) setParams({}, { replace: true });
    setLandSel([]);
    if (c === 'foundations') setLevel(0);
    if (c === 'floors') setLevel((l) => (l === 0 ? Math.min(1, maxLevels - 1) : l));
    const def = CATS.find((x) => x.id === c)!;
    const current = CATALOG.find((i) => i.id && def.filter(i) && Object.values(itemByTool).includes(i.id));
    const first = current ?? CATALOG.find((i) => !i.retired && def.filter(i) && !meetsRequirement(i.id, owned, wallet.studyMin).reason) ?? CATALOG.find((i) => def.filter(i));
    if (first) pickItem(first);
  };

  /* ───── land expansion ───── */
  const preview = useMemo(() => (landSel.length ? withBlocks(house, landSel) : house), [house, landSel]);
  const landCheck = useMemo(() => (landSel.length ? canBuyBlocks(house, landSel, studyMin) : { ok: false as boolean, reason: undefined as string | undefined }), [house, landSel, studyMin]);
  const landQuote = quote(house, landSel.length);
  const candidates = useMemo(() => (tool === 'land' ? Array.from(new Set([...expansionCandidates(preview, studyMin), ...landSel])) : []), [tool, preview, studyMin, landSel]);
  const lockedBlocks = useMemo(() => (tool === 'land' ? lockedCandidates(preview, studyMin).filter((k) => !landSel.includes(k)) : []), [tool, preview, studyMin, landSel]);
  const nt = nextTier(studyMin);
  const toggleBlock = (k: string) => {
    if (landSel.includes(k)) {
      // keep the rest of the selection connected
      const rest = landSel.filter((x) => x !== k);
      setLandSel(rest.filter((_, i) => canBuyBlocks(house, rest.slice(0, i + 1), studyMin).ok));
      return;
    }
    if (!candidates.includes(k)) {
      setMsg(lockedBlocks.includes(k) ? (nt ? `Study ${unlockHours(nt.level)} h in total to unlock ${nt.name}.` : 'That land is out of reach.') : null);
      return;
    }
    if (!withinLimit('land-blocks', purchasedCount(house) + landSel.length + 1, { title: 'More land' })) return;
    setMsg(null);
    setLandSel((s) => [...s, k]);
  };
  const confirmLand = () => {
    const r = buyLand(landSel);
    if (r.ok) {
      setMsg(`Your land grew! −${r.spent} Study Points`);
      setLandSel([]);
    } else setMsg(r.reason ?? 'Could not expand here.');
  };

  /* ───── drag a card onto the world ───── */
  const onDragOverStage = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('application/x-studyland-item')) return;
    e.preventDefault();
    const g = scene.current?.clientToGrid(e.clientX, e.clientY);
    if (g) setHover(g);
  };
  const onDropStage = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('application/x-studyland-item')) return;
    e.preventDefault();
    if (candidate.next && !locked) apply(candidate.next, candidate.label, cost);
    else if (candidate.check.reason) setMsg(candidate.check.reason);
  };

  const fresh = freshLand;
  const b = landBounds(house);
  const companion = useGame((s) => s.companion);
  const companionsOwned = useGame((s) => s.companionsOwned);
  const setCompanion = useGame((s) => s.setCompanion);
  const pill = 'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold transition-colors';

  return (
    <div className="fixed inset-0 z-10 overflow-hidden bg-[#8fc873]">
      <h1 className="sr-only">Build mode</h1>
      <div className="relative h-full" onDragOver={onDragOverStage} onDrop={onDropStage}>
          <HouseScene
            ref={scene}
            house={pending?.next ?? house}
            view={effectiveView}
            level={L}
            wallMode={wallMode}
            showGrid={tool !== 'land'}
            fit="land"
            frameInset={{ top: 0.1, bottom: dockOpen ? 0.3 : 0.14 }}
            ghost={pending || tool === 'land' ? null : candidate.ghost}
            selectedId={selected}
            onGrid={onGrid}
            panMode={tool === 'pan'}
            reducedMotion={reduced}
            freshLand={fresh}
            expansion={
              tool === 'land'
                ? { candidates, locked: lockedBlocks, lockedLevel: nt?.level, selected: landSel, nextPrice: quote(preview, 1).total, hover: hoverBlock }
                : null
            }
            setting="lot"
            className={cn('h-full w-full', `tw-grade tw-${phase}`)}
            ariaLabel="Construction area. Use the tools to place floors, walls, openings, roofs and furniture, or buy new land."
          />
          <div aria-hidden className="sl-lot-air pointer-events-none absolute inset-0" />

        {/* ── top floating bar ── */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2 [&>*]:pointer-events-auto">
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/app" className="sl-glass-bar grid h-11 w-11 place-items-center rounded-full text-ink/75 transition-colors hover:text-ink" aria-label="Back to my land" title="Back to my land">
              <ArrowLeft size={18} />
            </Link>
            <div role="toolbar" aria-label="Tools" className="sl-glass-bar flex gap-0.5 rounded-full p-1">
              {TOOLS.map((t) => (
                <button key={t.id} onClick={() => pickTool(t.id)} className={cn('grid h-9 w-9 place-items-center rounded-full transition-colors duration-150', tool === t.id ? 'bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)]' : 'text-muted hover:bg-accent-wash hover:text-ink')} aria-pressed={tool === t.id} title={`${t.label} (${t.key})`} aria-label={t.label}>
                  {t.icon}
                </button>
              ))}
              <span className="mx-0.5 w-px self-stretch bg-line" />
              <button onClick={undo} disabled={!past} className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-accent-wash hover:text-ink disabled:opacity-30" aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)">
                <Undo2 size={18} />
              </button>
              <button onClick={redo} disabled={!future} className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-accent-wash hover:text-ink disabled:opacity-30" aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)">
                <Redo2 size={18} />
              </button>
              <button onClick={rotate} className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-accent-wash hover:text-ink" aria-label="Rotate (R)" title="Rotate (R)">
                <RotateCw size={18} />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="sl-glass-bar flex items-center gap-0.5 rounded-full p-1" role="group" aria-label="Floor level">
              {Array.from({ length: 3 }).map((_, l) => {
                const unlocked = l < maxLevels;
                return (
                  <button
                    key={l}
                    disabled={!unlocked}
                    onClick={() => setLevel(l)}
                    className={cn('flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2.5 text-sm font-extrabold transition-colors disabled:opacity-40', L === l ? 'bg-lav text-ink' : 'text-muted hover:text-ink')}
                    aria-pressed={L === l}
                    title={unlocked ? `Build on floor ${l + 1}` : 'Extra storeys come with Plus'}
                  >
                    {!unlocked && <Lock size={13} />}
                    {l === 0 ? 'Ground' : <span aria-label={`Floor ${l + 1}`}>{l + 1}F</span>}
                  </button>
                );
              })}
            </div>
            <div className="sl-glass-bar flex rounded-full p-1" role="group" aria-label="View">
              <button onClick={() => setView('interior')} className={cn(pill, 'h-9', effectiveView === 'interior' ? 'bg-mint' : 'text-muted')} aria-pressed={effectiveView === 'interior'}>
                <Eye size={16} /> <span className="max-sm:sr-only">Inside</span>
              </button>
              <button onClick={() => setView('exterior')} className={cn(pill, 'h-9', effectiveView === 'exterior' ? 'bg-mint' : 'text-muted')} aria-pressed={effectiveView === 'exterior'}>
                <Home size={16} /> <span className="max-sm:sr-only">Outside</span>
              </button>
            </div>
            {effectiveView === 'interior' && (
              <button className={cn(pill, 'sl-glass-bar text-muted hover:text-ink max-md:hidden')} onClick={() => setWallMode((m) => (m === 'cutaway' ? 'up' : m === 'up' ? 'down' : 'cutaway'))}>
                Walls: {wallMode === 'cutaway' ? 'peek' : wallMode}
              </button>
            )}
            <button type="button" onClick={() => setStyles(true)} className="sl-glass-bar flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-ink/80 hover:text-ink" title="House styles">
              <PaintRoller size={16} /> <span className="max-lg:sr-only">Styles</span>
            </button>
            <button type="button" onClick={() => setDesigns(true)} className="sl-glass-bar flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-ink/80 hover:text-ink" title="Saved designs">
              <Bookmark size={16} /> <span className="max-lg:sr-only">Designs</span>
            </button>
            <span className="sl-glass-bar flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold tabular-nums" title="Study Points to spend">
              <PointCoin size={18} /> {wallet.points.toLocaleString()}
            </span>
            <span className="sl-glass-bar flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold text-muted max-sm:px-3" aria-live="polite" title={saved ? 'All changes saved' : 'Saving…'}>
              {saved ? <Check size={14} className="text-leaf" /> : <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--sl-yellow-strong)]" />}
              <span className="max-sm:sr-only">{saved ? 'Saved' : 'Saving'}</span>
            </span>
          </div>
        </div>

        {/* a running focus session stays in view while you build */}
        {timerActive && (
          <div className="absolute left-3 top-[4.25rem] max-sm:hidden">
            <FloatingTimer />
          </div>
        )}

        {/* hover info */}
        {hover && candidate.ghost && !pending && tool !== 'land' && (tool !== 'select' || moving) && (
          <div className="sl-glass-bar pointer-events-none absolute left-1/2 top-[4.25rem] -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-bold">
            {candidate.check.ok ? (
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                {candidate.label}
                {cost > 0 ? (
                  <span className={cn('flex items-center gap-1', !affordable && 'text-danger')}>
                    <PointCoin size={16} /> {cost}
                  </span>
                ) : (
                  <Pill tone="sage">from inventory</Pill>
                )}
              </span>
            ) : (
              <span className="flex items-center gap-2 text-danger">
                <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                {candidate.check.reason ?? 'Can’t place here'}
              </span>
            )}
          </div>
        )}

        {/* zoom */}
        <div className="absolute right-3 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-2 sm:flex">
          <div className="sl-glass-bar flex flex-col overflow-hidden rounded-full" role="group" aria-label="Camera">
            <button className="grid h-10 w-10 place-items-center transition-colors hover:bg-accent-wash dark:hover:bg-ink/10" onClick={() => scene.current?.zoomBy(1.2)} aria-label="Zoom in" title="Zoom in">
              <Plus size={18} />
            </button>
            <span className="mx-auto h-px w-5 bg-line" aria-hidden />
            <button className="grid h-10 w-10 place-items-center transition-colors hover:bg-accent-wash dark:hover:bg-ink/10" onClick={() => scene.current?.zoomBy(1 / 1.2)} aria-label="Zoom out" title="Zoom out">
              <Minus size={18} />
            </button>
            <span className="mx-auto h-px w-5 bg-line" aria-hidden />
            <button className="grid h-10 w-10 place-items-center transition-colors hover:bg-accent-wash dark:hover:bg-ink/10" onClick={() => scene.current?.resetCamera()} aria-label="Re-centre the camera" title="Re-centre">
              <LocateFixed size={17} />
            </button>
          </div>
        </div>

        {/* selection card */}
        {sel && selItem && tool === 'select' && (
          <div className="anim-rise sl-surface absolute right-16 top-[4.25rem] w-64 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-bg2">
                <ItemThumb itemId={sel.item} color={sel.color} size={56} />
              </span>
              <div>
                <h3 className="text-base leading-tight">{selItem.name}</h3>
                <p className="text-xs text-muted">{sel.wall ? 'On a wall' : sel.level === 0 ? 'Ground floor' : `Floor ${sel.level + 1}`}</p>
              </div>
            </div>
            {selItem.colors && selItem.colors.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Color">
                {selItem.colors.map((c, i) => (
                  <button key={c} onClick={() => recolor(i)} className={cn('h-8 w-8 rounded-full ring-2 ring-offset-2 transition-transform hover:scale-110', sel.color === i ? 'ring-ink' : 'ring-transparent')} style={{ background: c }} aria-label={`Color ${i + 1}`} aria-pressed={sel.color === i} />
                ))}
              </div>
            )}
            <div className="mt-3 flex gap-2">
              {!sel.wall && (
                <Button size="sm" variant="secondary" onClick={rotate}>
                  <RotateCw size={14} /> Rotate
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={removeSelected}>
                <Trash2 size={14} /> Store
              </Button>
            </div>
            {!sel.wall && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => propose(duplicate(house, sel, maxLevels, uid('obj')), `Another ${selItem.name}`, 'There’s no free spot nearby.')}>
                  <Copy size={14} /> Duplicate
                </Button>
                <TrialChip feature="build-tools" short />
              </div>
            )}
            <p className="mt-2 text-xs text-muted">Drag to move — moving is always free.</p>
          </div>
        )}

        {/* ── bottom construction dock ── */}
        <div className="absolute inset-x-2 bottom-2 md:inset-x-3 md:bottom-3">
          {/* confirm / status above the dock */}
          <HouseStyles open={styles} onClose={() => setStyles(false)} onDone={setMsg} />
          <Designs open={designs} onClose={() => setDesigns(false)} onDone={setMsg} />
          <div className="mb-2 flex justify-center">
            {pending ? (
              <div className="anim-pop sl-surface flex flex-wrap items-center gap-3 px-4 py-3" role="dialog" aria-label="Confirm purchase">
                <span className="font-bold">{pending.label}</span>
                {pending.tool && <TrialChip feature="build-tools" />}
                <span className={cn('flex items-center gap-1 rounded-full bg-butter px-3 py-1 font-extrabold', pending.cost > wallet.points && 'bg-danger/15 text-danger')}>
                  <PointCoin size={18} /> {pending.cost}
                </span>
                {pending.cost > wallet.points ? <span className="text-sm font-bold text-danger">You need {pending.cost - wallet.points} more points — a focus session will help!</span> : null}
                <Button
                  size="sm"
                  disabled={pending.cost > wallet.points}
                  loading={confirming}
                  onClick={() => void confirmPending()}
                >
                  <Check size={16} /> Build it
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setPending(null)}>
                  <X size={16} /> Cancel
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                {msg && (
                  <div className="anim-rise sl-glass-bar rounded-full px-4 py-2 text-sm font-bold" role="status">
                    {msg}
                  </div>
                )}
                {guide && (
                  <StarterGuide
                    step={guide}
                    cost={costOf(guide.next, owned).cost}
                    points={wallet.points}
                    onShow={showGuideStep}
                    onDismiss={() => updateProfile({ tutorialStep: -1 })}
                  />
                )}
              </div>
            )}
          </div>

          <section className="sl-glass-bar mx-auto max-w-[1100px] rounded-[1.25rem]" aria-label="Construction dock">
            {/* category tabs */}
            <div className="flex items-center gap-1 px-2 pt-2">
              <div role="tablist" aria-label="Build categories" className="sl-noscrollbar flex flex-1 gap-1 overflow-x-auto">
                {CATS.map((c) => (
                  <button
                    key={c.id}
                    role="tab"
                    aria-selected={cat === c.id}
                    onClick={() => pickCat(c.id)}
                    className={cn('group flex min-w-[3.6rem] shrink-0 flex-col items-center gap-0.5 rounded-control px-1.5 pb-1 pt-1 text-[11px] font-extrabold transition-colors duration-150', cat === c.id ? 'bg-[var(--sl-honey)] text-[#1d2a24] shadow-[inset_0_0_0_1.5px_var(--sl-outline)]' : 'text-muted hover:bg-ink/[0.04] hover:text-ink')}
                  >
                    <span className={cn('grid h-8 w-10 place-items-center transition-transform duration-200 ease-out', cat === c.id ? '-translate-y-0.5 scale-105' : 'group-hover:-translate-y-0.5')}>
                      {c.id === 'land' ? (
                        <NavIcon name="land" size={28} />
                      ) : c.id === 'pets' ? (
                        <svg viewBox="-22 -34 44 38" width={36} height={30} aria-hidden>
                          <Companion kind={companion.kind} mood="idle" />
                        </svg>
                      ) : (
                        <ItemThumb itemId={c.thumb!} size={34} />
                      )}
                    </span>
                    {c.label}
                  </button>
                ))}
              </div>
              <button onClick={() => setDockOpen((o) => !o)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5" aria-expanded={dockOpen} aria-label={dockOpen ? 'Hide item tray' : 'Show item tray'}>
                {dockOpen ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              </button>
            </div>

            {dockOpen && (
              <div className="border-t border-ink/[0.06] px-3 pb-2.5 pt-2">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium text-muted">{catDef.hint}</p>
                  {cat !== 'land' && (
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-muted" title="Ask before points are spent on new pieces">
                      <input type="checkbox" defaultChecked onChange={(e) => (askBeforeSpend.current = e.target.checked)} className="accent-[var(--sl-accent)]" /> Ask before spending
                    </label>
                  )}
                  {restyled && cat !== 'land' && item && (
                    <button
                      type="button"
                      onClick={() => propose(restyled.next, `${item.name} on ${restyled.changed} ${tool === 'wall' ? 'walls' : 'tiles'}`, '')}
                      className="flex items-center gap-1.5 rounded-full bg-ink/[0.05] px-2.5 py-1 text-xs font-bold hover:bg-ink/[0.09]"
                    >
                      <PaintRoller size={13} /> Use {item.name} on {L === 0 ? 'the whole ground floor' : `all of floor ${L + 1}`}
                      <TrialChip feature="build-tools" short className="!py-0.5" />
                    </button>
                  )}
                  {catDef.subs && (
                    <div className="ml-auto flex flex-wrap gap-1">
                      {catDef.subs.map((s) => (
                        <button key={s.id} onClick={() => setSub(s.id)} className={cn('rounded-full px-2.5 py-1 text-xs font-extrabold transition-colors', sub === s.id ? 'bg-lav text-ink' : 'bg-ink/[0.05] text-muted hover:text-ink')} aria-pressed={sub === s.id}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {cat === 'land' ? (
                  <LandPanel
                    area={landArea(house)}
                    bounds={b}
                    newArea={landArea(preview)}
                    newBounds={landBounds(preview)}
                    selected={landSel.length}
                    quote={landQuote}
                    points={wallet.points}
                    check={landCheck}
                    studyMin={studyMin}
                    onClear={() => setLandSel([])}
                    onConfirm={confirmLand}
                    onBundle={(blocks) => {
                      if (!withinLimit('land-blocks', purchasedCount(house) + blocks.length, { title: 'More land' })) return;
                      setLandSel(blocks);
                      setMsg(null);
                    }}
                    house={house}
                  />
                ) : cat === 'floors' && maxLevels < 2 ? (
                  <div className="flex items-center gap-3 rounded-tile bg-lav/60 p-3">
                    <Lock size={18} />
                    <p className="flex-1 text-sm font-bold">{meetsRequirement('permit-floor-2', owned, studyMin).plus ? 'A second and third storey come with Plus.' : 'Building upstairs needs a Second Floor Permit.'}</p>
                    {meetsRequirement('permit-floor-2', owned, studyMin).plus ? (
                      <Button size="sm" variant="secondary" onClick={() => plusGate('item', 'permit-floor-2', { title: 'A second storey' })}>
                        See what’s in Plus
                      </Button>
                    ) : (
                      <Link to="/app/upgrades">
                        <Button size="sm" variant="secondary">
                          See permits
                        </Button>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-3">
                    {cat === 'pets' && (
                      <div className="flex shrink-0 gap-2 border-r border-line pr-3">
                        {COMPANIONS.filter((c) => companionsOwned.includes(c.kind)).map((c) => (
                          <button
                            key={c.kind}
                            onClick={() => setCompanion({ kind: c.kind, name: c.name.split(' ')[0] })}
                            aria-pressed={companion.kind === c.kind}
                            className={cn('flex w-20 flex-col items-center rounded-tile p-1.5 text-[11px] font-extrabold', companion.kind === c.kind ? 'bg-mint ring-2 ring-brand' : 'bg-bg2 hover:-translate-y-0.5')}
                            title={`Have ${c.name.split(' ')[0]} keep you company`}
                          >
                            <svg viewBox="-22 -34 44 38" width={56} height={48} aria-hidden>
                              <Companion kind={c.kind} mood={companion.kind === c.kind ? 'happy' : 'idle'} />
                            </svg>
                            {c.name.split(' ')[0]}
                          </button>
                        ))}
                        <Link to="/app/companions" className="flex w-20 flex-col items-center justify-center gap-1 rounded-tile bg-bg2 p-1.5 text-center text-[11px] font-extrabold text-muted hover:text-ink">
                          <Sparkles size={18} /> Adopt more
                        </Link>
                      </div>
                    )}
                    <ul className="sl-scroll flex flex-1 gap-1 overflow-x-auto pb-1">
                      {palette.map((i) => (
                        <ItemCard
                          key={i.id}
                          item={i}
                          active={itemByTool[toolForItem(i)] === i.id && tool === toolForItem(i)}
                          available={(owned[i.id] ?? 0) - (counts[i.id] ?? 0)}
                          lockReason={meetsRequirement(i.id, owned, wallet.studyMin).reason}
                          color={itemByTool[toolForItem(i)] === i.id ? color : 0}
                          onPick={() => pickItem(i)}
                          onColor={(n) => {
                            pickItem(i);
                            window.setTimeout(() => setColor(n), 0);
                          }}
                        />
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ItemCard({
  item,
  active,
  available,
  lockReason,
  color,
  onPick,
  onColor,
}: {
  item: CatalogItem;
  active: boolean;
  available: number;
  lockReason?: string;
  color: number;
  onPick: () => void;
  onColor: (i: number) => void;
}) {
  // Plus pieces are previewable: the tile stays bright, and picking it opens the Plus invitation
  const plusLocked = lockReason === PLUS_REASON;
  const draggable = !lockReason && !['floor-tile', 'wall-piece', 'roof'].includes(item.placement);
  // Item-first: no card behind each item. The art floats over a soft pedestal; picking it lifts it
  // onto a green ring (selected), and its colour swatches appear only then (progressive disclosure).
  return (
    <li className="shrink-0">
      <div className={cn('group relative flex w-[6.5rem] flex-col items-center text-center', lockReason && !plusLocked && 'opacity-55')}>
        <button
          onClick={plusLocked ? () => plusGate('item', item.id, { title: item.name, preview: <ItemThumb itemId={item.id} size={220} /> }) : onPick}
          disabled={!!lockReason && !plusLocked}
          aria-pressed={active}
          draggable={draggable}
          onDragStart={(e) => {
            onPick();
            e.dataTransfer.setData('application/x-studyland-item', item.id);
            e.dataTransfer.effectAllowed = 'copy';
          }}
          className="flex w-full flex-col items-center rounded-tile pb-1 pt-1 outline-offset-2 disabled:cursor-not-allowed"
          title={lockReason ?? item.blurb ?? item.name}
        >
          <span className="relative grid h-[4.75rem] w-full place-items-center">
            <span
              aria-hidden
              className={cn(
                'absolute bottom-1 h-4 rounded-[50%] transition-all duration-300 ease-out',
                active ? 'w-20 bg-accent-soft shadow-[inset_0_0_0_2px_var(--sl-accent)]' : 'w-16 bg-ink/[0.07] group-hover:w-[4.5rem]',
              )}
            />
            <span className={cn('relative transition-transform duration-300 ease-[var(--ease-spring)]', active ? '-translate-y-1.5 scale-105' : 'group-hover:-translate-y-1 group-active:scale-95')}>
              <ItemThumb itemId={item.id} color={color} size={68} />
            </span>
            {item.plus && <PlusBadge className="absolute left-1.5 top-0" size={20} locked={plusLocked} />}
            {!lockReason && available > 0 && (
              <span className="absolute right-1.5 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-black text-white" title={`${available} in storage — free to place`}>
                {available}
              </span>
            )}
          </span>
          <span className={cn('line-clamp-1 w-full px-1 text-label font-bold leading-tight', active ? 'text-accent-ink' : 'text-ink/85')}>{item.name}</span>
          <span className="mt-0.5 flex h-4 items-center gap-1 text-[11px] font-extrabold text-muted">
            {plusLocked ? (
              <span className="text-ink">Plus</span>
            ) : lockReason ? (
              <>
                <Lock size={11} /> {lockReason.replace('Unlocks at ', '').replace(/\.$/, '')}
              </>
            ) : available > 0 ? (
              'Free to place'
            ) : (
              <>
                <PointCoin size={13} /> <span className="text-ink">{item.price}</span>
              </>
            )}
          </span>
        </button>
        {item.colors && item.colors.length > 1 && !lockReason && active && (
          <div className="anim-rise mt-1 flex gap-1" role="group" aria-label={`${item.name} colors`}>
            {item.colors.slice(0, 5).map((c, i) => (
              <button key={c} onClick={() => onColor(i)} className={cn('h-4 w-4 rounded-full ring-1 ring-black/10 transition-transform hover:scale-125', color === i && 'ring-2 ring-ink ring-offset-1 ring-offset-card')} style={{ background: variantColor(item.id, i) }} aria-label={`Color ${i + 1}`} aria-pressed={color === i} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

function LandPanel({
  area,
  bounds,
  newArea,
  newBounds,
  selected,
  quote: q,
  points,
  check,
  studyMin,
  onClear,
  onConfirm,
  onBundle,
  house,
}: {
  area: number;
  bounds: { x0: number; y0: number; x1: number; y1: number };
  newArea: number;
  newBounds: { x0: number; y0: number; x1: number; y1: number };
  selected: number;
  quote: { total: number; before: number; discount: number };
  points: number;
  check: { ok: boolean; reason?: string };
  studyMin: number;
  onClear: () => void;
  onConfirm: () => void;
  onBundle: (blocks: string[]) => void;
  house: HouseLayout;
}) {
  const tier = currentTier(studyMin);
  const nt = nextTier(studyMin);
  const lvl = stepFromMinutes(studyMin);
  const w = bounds.x1 - bounds.x0;
  const h = bounds.y1 - bounds.y0;
  const afford = q.total <= points;
  return (
    <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
      <div className="rounded-tile bg-bg2 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-white px-2.5 py-1 font-extrabold shadow-sm">
            {tier.name} · {w}×{h}
          </span>
          <span className="font-bold text-muted">{area} tiles now</span>
          <TrialChip feature="land-blocks" />
          {selected > 0 && (
            <>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-mint px-2.5 py-1 font-extrabold">
                {newArea} tiles · {newBounds.x1 - newBounds.x0}×{newBounds.y1 - newBounds.y0}
              </span>
            </>
          )}
        </div>
        {selected === 0 ? (
          <p className="mt-2 text-sm text-muted">Tap a dashed patch next to your land to preview it. You can pick several in a row, in any direction.</p>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold">
              {selected} patch{selected > 1 ? 'es' : ''} ({selected * BLOCK * BLOCK} tiles)
            </span>
            <span className={cn('flex items-center gap-1 rounded-full px-3 py-1 font-extrabold', afford ? 'bg-butter' : 'bg-danger/15 text-danger')}>
              <PointCoin size={16} /> {q.total}
            </span>
            {q.discount > 0 && <span className="text-xs font-extrabold text-leaf">bundle −{q.discount}</span>}
            <span className="text-xs text-muted">balance {points}</span>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={onClear}>
                Clear
              </Button>
              <Button size="sm" onClick={onConfirm} disabled={!check.ok || !afford}>
                <Check size={16} /> Grow my land
              </Button>
            </div>
            {!check.ok && check.reason && <p className="w-full text-xs font-bold text-danger">{check.reason}</p>}
            {check.ok && !afford && <p className="w-full text-xs font-bold text-danger">{q.total - points} more points needed — a couple of focus sessions will get you there.</p>}
          </div>
        )}
      </div>
      <div className="sl-scroll flex max-h-36 flex-col gap-1.5 overflow-y-auto pr-1">
        <p className="text-xs font-black uppercase tracking-wider text-muted">Land milestones</p>
        {LAND_TIERS.map((t) => {
          const unlocked = lvl >= t.level;
          const bundle = unlocked && t.span > Math.max(w, h) ? tierBundle(house, t.span) : null;
          return (
            <div key={t.id} className={cn('flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs', unlocked ? 'bg-white shadow-sm' : 'bg-ink/[0.04] text-muted')}>
              {unlocked ? <Check size={13} className="text-leaf" /> : <Lock size={12} />}
              <span className="font-extrabold">{t.name}</span>
              <span>
                ~{t.span}×{t.span}
              </span>
              <span className="ml-auto">
                {!unlocked ? (
                  `${unlockHours(t.level)} h studied`
                ) : bundle && bundle.length > 0 && canBuyBlocks(house, bundle, studyMin).ok ? (
                  <button onClick={() => onBundle(bundle)} className="rounded-full bg-mint px-2 py-0.5 font-extrabold text-ink hover:brightness-95">
                    Fill to {t.span}×{t.span} · {quote(house, bundle.length).total}
                  </button>
                ) : (
                  'Unlocked'
                )}
              </span>
            </div>
          );
        })}
        {nt && <p className="text-[11px] text-muted">Study {unlockHours(nt.level)} h in total to grow toward a {nt.name}.</p>}
      </div>
    </div>
  );
}
