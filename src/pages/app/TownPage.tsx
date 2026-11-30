import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LocateFixed, Minus, Plus } from 'lucide-react';
import { HouseScene } from '@/engine/HouseScene';
import { useGame } from '@/stores/game';
import { PLOTS, NEIGHBORHOODS } from '@/game/town';
import { Button, Modal, Pill, Spinner } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { GardenBackdrop } from '@/components/GardenBackdrop';
import { friends, type PublicProfile } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { cloudEnabled } from '@/services/supabase';
import type { HouseLayout } from '@/engine/types';
import { cn } from '@/lib/utils';
import { useDayPhase } from '@/world/daynight';
import { Fireflies } from '@/world/WorldScene';
import { TOWN_VIEWBOX, TownWorld, plotCentre, type TownFriend } from '@/features/town/TownWorld';
import { BUILDINGS } from '@/features/town/layout';

const MIN_ZOOM = 0.7;
const MAX_ZOOM = 3.2;
const vb = TOWN_VIEWBOX;
const VB_CX = vb.x + vb.w / 2;
const VB_CY = vb.y + vb.h / 2;

interface Cam {
  x: number; // translation in viewBox units
  y: number;
  s: number;
}

const BUILDING_ICONS: Partial<Record<string, Parameters<typeof NavIcon>[0]['name']>> = {
  library: 'focus',
  cafe: 'focus',
  beachcafe: 'focus',
  community: 'community',
  shop: 'shop',
  office: 'land',
  university: 'planner',
  garden: 'achievements',
  station: 'stats',
  showcase: 'showcase',
};

export default function TownPage() {
  const nav = useNavigate();
  const house = useGame((s) => s.house);
  const plotId = useGame((s) => s.profile.plotId) ?? 1;
  const name = useGame((s) => s.profile.displayName);
  const avatar = useGame((s) => s.avatar);
  const user = useAuth((s) => s.user);
  const [hover, setHover] = useState<string | null>(null);
  const [friendList, setFriendList] = useState<Array<PublicProfile & { plot_id?: number | null }>>([]);
  const [visit, setVisit] = useState<{ name: string; layout: HouseLayout | null; loading: boolean; error?: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);

  useEffect(() => {
    if (cloudEnabled && user) friends.list().then((l) => setFriendList(l as Array<PublicProfile & { plot_id?: number | null }>)).catch(() => undefined);
  }, [user]);

  const myPlot = PLOTS.find((p) => p.id === plotId) ?? PLOTS[0];
  const myHood = NEIGHBORHOODS.find((n) => n.id === myPlot.neighborhood);
  const townFriends = useMemo<TownFriend[]>(() => friendList.map((f) => ({ id: f.id, display_name: f.display_name, plot_id: f.plot_id })), [friendList]);

  /* ───── camera: applied straight to the DOM so panning never re-renders the town ───── */
  const apply = useCallback((animate = false) => {
    const c = cam.current;
    // keep the town's centre-ish within reach
    const limX = (vb.w / 2) * c.s;
    const limY = (vb.h / 2) * c.s;
    c.x = Math.max(-limX, Math.min(limX, c.x));
    c.y = Math.max(-limY, Math.min(limY, c.y));
    const g = camRef.current;
    if (!g) return;
    g.style.transition = animate ? 'transform .4s cubic-bezier(.2,.8,.3,1)' : 'none';
    g.style.transform = `translate(${c.x}px, ${c.y}px) translate(${VB_CX}px, ${VB_CY}px) scale(${c.s}) translate(${-VB_CX}px, ${-VB_CY}px)`;
  }, []);
  /** client px → viewBox units */
  const toVB = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return { x: VB_CX, y: VB_CY };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }, []);
  /** Zoom by factor f keeping the viewBox point (px, py) fixed on screen. */
  const zoomAt = useCallback(
    (f: number, px = VB_CX, py = VB_CY, animate = false) => {
      const c = cam.current;
      const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.s * f));
      const k = s / c.s;
      // screen = t + C + s*(w - C); keep (px,py) fixed
      c.x = px - VB_CX - k * (px - VB_CX - c.x);
      c.y = py - VB_CY - k * (py - VB_CY - c.y);
      c.s = s;
      apply(animate);
    },
    [apply],
  );
  const focusOn = useCallback(
    (wx: number, wy: number, s: number, animate = true) => {
      cam.current = { s, x: -(wx - VB_CX) * s, y: -(wy - VB_CY) * s };
      apply(animate);
    },
    [apply],
  );
  const reset = useCallback(() => {
    cam.current = { x: 0, y: 0, s: 1 };
    apply(true);
  }, [apply]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toVB(e.clientX, e.clientY);
      zoomAt(e.deltaY > 0 ? 0.9 : 1.1, p.x, p.y);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [toVB, zoomAt]);

  // phones: start zoomed in on the player's home instead of a tiny overview
  useEffect(() => {
    if ((svgRef.current?.clientWidth ?? 1000) < 700) {
      const c = plotCentre(myPlot.id);
      focusOn(c.x, c.y, 2.2, false);
    } else apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.current.s };
      drag.current = null;
      return;
    }
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.current.x, cy: cam.current.y, moved: false };
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toVB((a.x + b.x) / 2, (a.y + b.y) / 2);
      moved.current = true;
      zoomAt((pinch.current.s * (d / pinch.current.d)) / cam.current.s, mid.x, mid.y);
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 5) {
      d.moved = true;
      moved.current = true;
      // capture only once a real drag starts, so plain taps still reach buildings
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (!d.moved) return;
    const m = svgRef.current?.getScreenCTM();
    const k = m ? 1 / m.a : 1;
    cam.current.x = d.cx + (e.clientX - d.x) * k;
    cam.current.y = d.cy + (e.clientY - d.y) * k;
    apply();
  };
  const onUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
    // let the click that follows a drag see `moved`, then clear it
    window.setTimeout(() => (moved.current = false), 0);
  };
  const onKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.target !== e.currentTarget) return;
    const step = 60;
    const k: Record<string, () => void> = {
      ArrowLeft: () => (cam.current.x += step),
      ArrowRight: () => (cam.current.x -= step),
      ArrowUp: () => (cam.current.y += step),
      ArrowDown: () => (cam.current.y -= step),
      '+': () => zoomAt(1.2, VB_CX, VB_CY, true),
      '=': () => zoomAt(1.2, VB_CX, VB_CY, true),
      '-': () => zoomAt(1 / 1.2, VB_CX, VB_CY, true),
    };
    if (k[e.key]) {
      e.preventDefault();
      k[e.key]();
      apply(true);
    }
  };

  const go = useCallback(
    (route: string) => {
      if (moved.current) return;
      nav(route);
    },
    [nav],
  );
  const openFriend = useCallback(async (f: TownFriend) => {
    if (moved.current) return;
    setVisit({ name: f.display_name, layout: null, loading: true });
    try {
      const h = await friends.visitHouse(f.id);
      setVisit({ name: f.display_name, layout: h?.layout ?? null, loading: false, error: h ? undefined : `${f.display_name} hasn’t shared their house with friends.` });
    } catch (e) {
      setVisit({ name: f.display_name, layout: null, loading: false, error: (e as Error).message });
    }
  }, []);
  const onHover = useCallback((id: string | null) => setHover(id), []);
  const townPhase = useDayPhase('town');
  const hovered = hover ? BUILDINGS.find((b) => b.id === hover) : undefined;
  const findHome = () => {
    const c = plotCentre(myPlot.id);
    focusOn(c.x, c.y, 2);
  };

  return (
    <div className="relative h-[calc(100dvh-62px)] overflow-hidden md:h-[calc(100dvh-66px)]">
      {/* Shared town clock: everyone in town sees the same time of day. */}
      <GardenBackdrop variant="sky" tod={townPhase === 'night' ? 'night' : townPhase === 'sunset' ? 'sunset' : 'day'} className="h-full w-full">
        <svg
          ref={svgRef}
          viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          className={cn('h-full w-full cursor-grab touch-none select-none active:cursor-grabbing', townPhase === 'night' && 'sl-night-grade', townPhase === 'sunset' && 'sl-sunset-grade', townPhase === 'morning' && 'sl-morning-grade')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          tabIndex={0}
          role="application"
          aria-label="Town map. Drag to pan, scroll or pinch to zoom, arrow keys to move. Buildings and homes are links."
        >
          <g ref={camRef}>
            <TownWorld house={house} avatar={avatar} myPlotId={myPlot.id} friends={townFriends} playerName={name} onGo={go} onFriend={openFriend} onHover={onHover} />
          </g>
        </svg>
        {townPhase === 'night' && <Fireflies />}
      </GardenBackdrop>

      {/* welcome card */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-between gap-3">
        <div className="anim-rise pointer-events-auto max-w-sm rounded-[1.75rem] bg-card/95 p-4 shadow-lift ring-1 ring-line/70 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mint">
              <NavIcon name={hovered ? BUILDING_ICONS[hovered.id] ?? 'town' : 'town'} size={30} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl leading-tight">{hovered ? hovered.name : 'StudyLand Town'}</h1>
              <p className="text-sm text-muted" aria-live="polite">
                {hovered ? hovered.desc : 'Take a stroll! Drag to explore and tap a building to pop inside.'}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {myHood && <Pill tone="sage">Your home · {myHood.name}</Pill>}
            {friendList.filter((f) => f.plot_id).length > 0 && <Pill tone="pink">{friendList.filter((f) => f.plot_id).length} friends nearby</Pill>}
          </div>
          {!user && cloudEnabled && <p className="mt-2 text-xs text-muted">Sign in to see friends’ houses in your neighborhood.</p>}
        </div>
      </div>

      {/* camera controls */}
      <div className="absolute bottom-24 right-3 flex flex-col gap-2 md:bottom-5 md:right-5" role="group" aria-label="Map controls">
        {[
          { icon: <Home size={18} />, label: 'Find my home', fn: findHome },
          { icon: <Plus size={18} />, label: 'Zoom in', fn: () => zoomAt(1.25, VB_CX, VB_CY, true) },
          { icon: <Minus size={18} />, label: 'Zoom out', fn: () => zoomAt(1 / 1.25, VB_CX, VB_CY, true) },
          { icon: <LocateFixed size={18} />, label: 'Reset view', fn: reset },
        ].map((b) => (
          <button
            key={b.label}
            onClick={b.fn}
            aria-label={b.label}
            title={b.label}
            className="grid h-12 w-12 place-items-center rounded-full bg-card/95 text-ink shadow-lift ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:bg-mint"
          >
            {b.icon}
          </button>
        ))}
      </div>

      {/* building directory */}
      <nav className="absolute bottom-24 left-3 hidden max-w-[62%] flex-wrap gap-1.5 rounded-[1.75rem] bg-card/90 p-2 shadow-lift ring-1 ring-line/70 backdrop-blur md:bottom-5 md:left-5 md:flex" aria-label="Town buildings">
        {BUILDINGS.map((b) => (
          <button
            key={b.id}
            onClick={() => nav(b.route)}
            onMouseEnter={() => setHover(b.id)}
            onMouseLeave={() => setHover(null)}
            className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition', hover === b.id ? 'bg-mint' : 'hover:bg-ink/[0.05]')}
          >
            <NavIcon name={BUILDING_ICONS[b.id] ?? 'town'} size={18} />
            {b.name}
          </button>
        ))}
      </nav>

      <Modal open={!!visit} onClose={() => setVisit(null)} title={visit ? `${visit.name}’s house` : ''} wide>
        {visit?.loading ? (
          <Spinner label="Knocking on the door" />
        ) : visit?.layout ? (
          <div className="overflow-hidden rounded-[1.5rem] bg-sky/50 p-2">
            <HouseScene house={visit.layout} view="interior" interactive={false} className="h-80 w-full" />
          </div>
        ) : (
          <p className="text-muted">{visit?.error}</p>
        )}
        {visit?.layout && (
          <div className="mt-3 flex justify-end">
            <Button variant="secondary" onClick={() => setVisit(null)}>
              Close
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
