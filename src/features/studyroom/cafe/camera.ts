/**
 * The café camera. The room is bigger than the screen; the camera frames part
 * of it, edge to edge, and can never look past the walls or the floor — there
 * is no "outside" to see.
 *
 * Screen space is the isometric projection (engine/iso): the back walls rise
 * from a "^"-shaped top edge and the floor ends in a "v"-shaped front edge. A
 * view rectangle is allowed when it fits between the two.
 *
 * Panning (drag), zooming (wheel / pinch / buttons) and resizing all go through
 * clampView, then the view eases toward its target. The view is written straight
 * to the SVG's viewBox each frame, so moving the camera never re-renders React.
 */
import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { CAFE_D, CAFE_W, WALL_H } from './layout';

export interface View {
  /** centre of the view in scene px */
  cx: number;
  cy: number;
  /** screen px per scene px */
  s: number;
}

/** inner margin (tiles) so the view never quite reaches the floor's front edge */
const EDGE = 1;
const LEFT = -32 * (CAFE_D - EDGE);
const RIGHT = 32 * (CAFE_W - EDGE);
/** visible wall height: the cornice stays just off the top of the screen */
const TOP_H = WALL_H - 6;

/** How much vertical room there is for a view spanning [L, R] (negative = none). */
function room(L: number, R: number) {
  const top = -TOP_H + 0.5 * Math.max(Math.abs(L), Math.abs(R));
  const bottom = Math.min(32 * (CAFE_D - EDGE) + 0.5 * L, 32 * (CAFE_W - EDGE) - 0.5 * R);
  return { top, bottom };
}

/** Does a w×h view fit at horizontal centre cx? Returns the allowed range for the vertical centre. */
function fitsAt(cx: number, w: number, h: number): [number, number] | null {
  const L = cx - w / 2;
  const R = cx + w / 2;
  if (L < LEFT || R > RIGHT) return null;
  const { top, bottom } = room(L, R);
  if (bottom - top < h) return null;
  return [top + h / 2, bottom - h / 2];
}

const STEP = 4;

/** The smallest zoom at which a vw×vh screen still sees only the café. */
export function minScale(vw: number, vh: number) {
  let lo = 0.05;
  let hi = 12;
  for (let i = 0; i < 28; i++) {
    const s = (lo + hi) / 2;
    const w = vw / s;
    const h = vh / s;
    let ok = false;
    for (let cx = LEFT + w / 2; cx <= RIGHT - w / 2 && !ok; cx += STEP * 4) ok = !!fitsAt(cx, w, h);
    if (ok) hi = s;
    else lo = s;
  }
  return hi * 1.002;
}

export const MAX_ZOOM = 3.2; // × the default framing

/** Bring a requested view inside the café: zoom range first, then the closest allowed position. */
export function clampView(v: View, vw: number, vh: number, maxS: number): View {
  const sMin = minScale(vw, vh);
  const s = Math.min(Math.max(v.s, sMin), Math.max(maxS, sMin));
  const w = vw / s;
  const h = vh / s;
  let best: { cx: number; range: [number, number] } | null = null;
  const lo = LEFT + w / 2;
  const hi = RIGHT - w / 2;
  const start = Math.min(Math.max(v.cx, lo), hi);
  // walk outward from the wanted centre until the view fits
  for (let d = 0; d <= hi - lo + STEP; d += STEP) {
    for (const cx of d === 0 ? [start] : [start - d, start + d]) {
      if (cx < lo - 1e-6 || cx > hi + 1e-6) continue;
      const range = fitsAt(cx, w, h);
      if (range) {
        best = { cx, range };
        break;
      }
    }
    if (best) break;
  }
  if (!best) return { cx: (LEFT + RIGHT) / 2, cy: 0, s };
  // refine between the last miss and the hit so the edge stop is smooth
  let cx = best.cx;
  if (cx !== start) {
    let a = cx;
    let b = start;
    for (let i = 0; i < 12; i++) {
      const m = (a + b) / 2;
      if (fitsAt(m, w, h)) a = m;
      else b = m;
    }
    cx = a;
  }
  const range = fitsAt(cx, w, h) ?? best.range;
  return { cx, cy: Math.min(Math.max(v.cy, range[0]), range[1]), s };
}

/** Where the camera starts: the heart of the café, close enough to see faces. */
export function homeView(vw: number, vh: number): View {
  const portrait = vh > vw * 1.1;
  const s = portrait ? Math.min(vw / 300, vh / 560) : Math.min(vw / 780, vh / 470);
  return { cx: portrait ? 90 : 150, cy: portrait ? 150 : 150, s };
}

export interface CameraApi {
  zoomBy: (k: number) => void;
  home: () => void;
  /** true while a drag is moving the camera (so clicks at the end of a drag are ignored) */
  dragging: () => boolean;
}

/**
 * Drives the viewBox of `svg` inside `box`. Returns zoom controls for the HUD.
 * `reduced` turns easing off (prefers-reduced-motion).
 */
export function useCafeCamera(box: RefObject<HTMLElement>, svg: RefObject<SVGSVGElement>, reduced: boolean): CameraApi {
  const size = useRef({ w: 1, h: 1 });
  const cur = useRef<View | null>(null);
  const target = useRef<View | null>(null);
  const base = useRef(1); // default zoom for this screen; max zoom is relative to it
  const raf = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; v: View } | null>(null);
  const pinch = useRef<{ d: number; v: View; mid: [number, number] } | null>(null);
  const pointers = useRef(new Map<number, [number, number]>());
  const justDragged = useRef(false);

  const write = useCallback(() => {
    const v = cur.current;
    const el = svg.current;
    if (!v || !el) return;
    const w = size.current.w / v.s;
    const h = size.current.h / v.s;
    el.setAttribute('viewBox', `${(v.cx - w / 2).toFixed(2)} ${(v.cy - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  }, [svg]);

  const tick = useCallback(() => {
    raf.current = 0;
    const c = cur.current;
    const t = target.current;
    if (!c || !t) return;
    const k = reduced ? 1 : 0.2;
    const next = { cx: c.cx + (t.cx - c.cx) * k, cy: c.cy + (t.cy - c.cy) * k, s: c.s * Math.pow(t.s / c.s, k) };
    const done = Math.abs(next.cx - t.cx) < 0.05 && Math.abs(next.cy - t.cy) < 0.05 && Math.abs(next.s / t.s - 1) < 0.0005;
    cur.current = done ? { ...t } : next;
    write();
    if (!done) raf.current = requestAnimationFrame(tick);
  }, [reduced, write]);

  const go = useCallback(
    (v: View, instant = false) => {
      const { w, h } = size.current;
      const t = clampView(v, w, h, base.current * MAX_ZOOM);
      target.current = t;
      if (instant || !cur.current) {
        cur.current = { ...t };
        write();
        return;
      }
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    },
    [tick, write],
  );

  // size + first framing
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const first = !cur.current;
      size.current = { w: r.width, h: r.height };
      const home = homeView(r.width, r.height);
      base.current = Math.max(home.s, minScale(r.width, r.height));
      go(first ? home : (target.current ?? home), true);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [box, go]);

  // pointer + wheel input
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const local = (e: { clientX: number; clientY: number }): [number, number] => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const zoomAt = (from: View, k: number, p: [number, number]) => {
      const { w, h } = size.current;
      const wx = from.cx + (p[0] - w / 2) / from.s;
      const wy = from.cy + (p[1] - h / 2) / from.s;
      const s = from.s * k;
      return { s, cx: wx - (p[0] - w / 2) / s, cy: wy - (p[1] - h / 2) / s };
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const from = target.current ?? cur.current;
      if (!from) return;
      // trackpad pinch arrives as ctrl+wheel; a mouse wheel zooms; a two-finger scroll pans
      const panGesture = !e.ctrlKey && Math.abs(e.deltaX) > 0 && e.deltaMode === 0;
      if (panGesture) {
        go({ ...from, cx: from.cx + e.deltaX / from.s, cy: from.cy + e.deltaY / from.s });
        return;
      }
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      go(zoomAt(from, k, local(e)));
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pointers.current.set(e.pointerId, local(e));
      const v = target.current ?? cur.current;
      if (!v) return;
      if (pointers.current.size === 1) drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, v };
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), v, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
        drag.current = null;
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, local(e));
      const p = pinch.current;
      if (p && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const z = zoomAt(p.v, d / p.d, p.mid);
        go({ ...z, cx: z.cx - (mid[0] - p.mid[0]) / z.s, cy: z.cy - (mid[1] - p.mid[1]) / z.s }, true);
        justDragged.current = true;
        return;
      }
      const g = drag.current;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.moved && Math.hypot(dx, dy) < 5) return;
      if (!g.moved) {
        g.moved = true;
        el.setPointerCapture?.(e.pointerId);
        el.dataset.dragging = 'true';
      }
      go({ s: g.v.s, cx: g.v.cx - dx / g.v.s, cy: g.v.cy - dy / g.v.s }, true);
    };
    const onUp = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
      const g = drag.current;
      if (g && g.id === e.pointerId) {
        if (g.moved) justDragged.current = true;
        drag.current = null;
        delete el.dataset.dragging;
      }
      // the click that ends a drag fires right after pointerup
      if (justDragged.current) window.setTimeout(() => (justDragged.current = false), 0);
    };
    // swallow the click that ends a drag so it doesn't pick a chair or a person
    const onClickCapture = (e: MouseEvent) => {
      if (justDragged.current) {
        e.stopPropagation();
        e.preventDefault();
        justDragged.current = false;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('click', onClickCapture, true);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, [box, go]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const zoomBy = useCallback(
    (k: number) => {
      const from = target.current ?? cur.current;
      if (from) go({ ...from, s: from.s * k });
    },
    [go],
  );
  const home = useCallback(() => {
    const { w, h } = size.current;
    go(homeView(w, h));
  }, [go]);
  const dragging = useCallback(() => !!drag.current?.moved || !!pinch.current, []);
  // one stable object: callers hand it to parent state, so a fresh object each render would loop
  return useMemo(() => ({ zoomBy, home, dragging }), [zoomBy, home, dragging]);
}
