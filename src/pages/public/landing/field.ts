/**
 * The pointer field: one rAF loop that makes illustrated objects feel tangible.
 *
 * Any element inside the landing root can opt in with `data-fx`:
 *   repel   clouds drift away from the pointer, then float home      (translate)
 *   bend    flowers / grass lean away as the pointer brushes past    (rotate)
 *   look    characters turn a little toward the pointer              (rotate)
 *   swing   hanging lamps & signs swing from pointer velocity        (rotate)
 *   nudge   decorations get bumped and wobble back with squash       (translate + scale)
 *   layer   parallax plane; `data-depth` sets how far it travels     (translate)
 *   eyes    every character's eye group (.anim-blink / .m-blink) glances
 *           toward the pointer; no opt-in needed                      (translate)
 *
 * Every object is a damped spring (see SPRING in motion.ts) integrated with
 * semi-implicit Euler, so motion settles naturally instead of tweening.
 * We write the CSS *individual* transform properties (`translate`, `rotate`,
 * `scale`), which compose with GSAP and keyframe animations that own
 * `transform` on the same element. Touch: a tap is an impulse at that point.
 * The loop sleeps when everything is at rest and stops for reduced motion.
 */
import { SPRING } from './motion';

type Kind = 'repel' | 'bend' | 'look' | 'swing' | 'nudge' | 'layer' | 'eyes';
interface Body {
  el: HTMLElement | SVGElement;
  kind: Kind;
  depth: number;
  radius: number;
  // two spring channels (x/y or angle/scale)
  x: number; vx: number;
  y: number; vy: number;
  /** eyes: local SVG units per screen px, and the furthest the pupils travel */
  k?: number; reach?: number;
}

/** Eyes live inside the characters; the tiny ones in UI chips stay put. */
const EYES = '.anim-blink, .m-blink';
const SKIP_EYES = '.lw-chip, [data-noeyes]';

const SPR: Record<Kind, { k: number; c: number }> = {
  repel: SPRING.soft,
  layer: SPRING.soft,
  bend: SPRING.stem,
  look: SPRING.look,
  swing: SPRING.swing,
  nudge: SPRING.toy,
  eyes: { k: 170, c: 21 },
};

export function createField(root: HTMLElement) {
  let bodies: Body[] = [];
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, t: 0 };
  let raf = 0;
  let last = 0;
  let restFrames = 0;
  const vw = () => window.innerWidth;
  const vh = () => window.innerHeight;

  function scan() {
    const els = Array.from(root.querySelectorAll<HTMLElement | SVGElement>(`[data-fx], ${EYES}`)).filter((el) => el.dataset.fx || !el.closest(SKIP_EYES));
    const prev = new Map(bodies.map((b) => [b.el, b]));
    bodies = els.map((el) => {
      const old = prev.get(el);
      if (old) return old;
      const kind = (el.dataset.fx ?? 'eyes') as Kind;
      return { el, kind, depth: Number(el.dataset.depth ?? 1), radius: Number(el.dataset.r ?? 180), x: 0, vx: 0, y: 0, vy: 0 };
    });
  }

  function wake() {
    restFrames = 0;
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const W = vw();
    const H = vh();
    // pointer velocity decays so a still pointer stops "pushing"
    ptr.vx *= 0.86;
    ptr.vy *= 0.86;
    let energy = 0;
    // read every rect first, then write: no layout thrash
    const rects = bodies.map((b) => b.el.getBoundingClientRect());
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const r = rects[i];
      if (r.bottom < -200 || r.top > H + 200 || r.width === 0) continue;
      const moved = b.kind === 'repel' || b.kind === 'nudge' || b.kind === 'layer';
      const cx = r.left + r.width / 2 - (moved ? b.x : 0);
      const cy = (b.kind === 'bend' ? r.bottom : r.top + r.height / 2) - (moved ? b.y : 0);
      const dx = cx - ptr.x;
      const dy = cy - ptr.y;
      const d = Math.hypot(dx, dy) || 1;
      const R = b.radius;
      const near = ptr.active ? Math.max(0, 1 - d / R) : 0;
      let tx = 0;
      let ty = 0;
      switch (b.kind) {
        case 'repel': {
          // linear falloff push, like Ponpon's clouds, scaled by depth
          const f = near * near * 70 * b.depth;
          tx = (dx / d) * f;
          ty = (dy / d) * f * 0.6;
          break;
        }
        case 'layer': {
          if (ptr.active) {
            tx = ((ptr.x - W / 2) / W) * -40 * b.depth;
            ty = ((ptr.y - H / 2) / H) * -18 * b.depth;
          }
          break;
        }
        case 'bend': {
          // lean away from the pointer and get swept by its motion
          tx = near * (dx > 0 ? 1 : -1) * 16 * b.depth + near * ptr.vx * 0.012;
          tx = Math.max(-28, Math.min(28, tx));
          break;
        }
        case 'look': {
          const reach = ptr.active ? Math.max(0, 1 - d / 700) : 0;
          tx = Math.max(-10, Math.min(10, (-dx / 40) * reach)) * b.depth;
          break;
        }
        case 'eyes': {
          if (b.k === undefined) {
            // measure once: how many local units one screen pixel is, and how far pupils may roam
            const bb = (b.el as SVGGraphicsElement).getBBox?.();
            if (!bb || !bb.width) continue;
            b.k = bb.width / r.width;
            b.reach = Math.max(0.6, bb.height * 0.32);
          }
          if (ptr.active) {
            const pull = Math.min(1, d / 260) * b.reach!;
            tx = (-dx / d) * pull;
            ty = (-dy / d) * pull * 0.7;
          }
          break;
        }
        case 'swing': {
          // velocity kicks the pendulum; it rests at 0
          if (near > 0) b.vx += -ptr.vx * near * 0.02;
          break;
        }
        case 'nudge': {
          if (near > 0) {
            const speed = Math.hypot(ptr.vx, ptr.vy);
            if (speed > 300) {
              b.vx += (dx / d) * near * speed * 0.05;
              b.vy += -near * speed * 0.015;
            }
          }
          break;
        }
      }
      const { k, c } = SPR[b.kind];
      // semi-implicit Euler damped spring toward target
      b.vx += (k * (tx - b.x) - c * b.vx) * dt;
      b.x += b.vx * dt;
      b.vy += (k * (ty - b.y) - c * b.vy) * dt;
      b.y += b.vy * dt;
      energy += Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.x - tx) + Math.abs(b.y - ty);
      apply(b);
    }
    const moving = ptr.active && performance.now() - ptr.t < 1200;
    restFrames = energy < 0.05 && !moving ? restFrames + 1 : 0;
    if (restFrames > 30) {
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function apply(b: Body) {
    const s = b.el.style as CSSStyleDeclaration;
    switch (b.kind) {
      case 'repel':
      case 'layer':
        s.translate = `${b.x.toFixed(2)}px ${b.y.toFixed(2)}px`;
        break;
      case 'eyes':
        // local SVG units (CSS px on an SVG element are user units)
        s.translate = `${b.x.toFixed(3)}px ${b.y.toFixed(3)}px`;
        break;
      case 'bend':
      case 'look':
      case 'swing':
        s.rotate = `${b.x.toFixed(2)}deg`;
        break;
      case 'nudge': {
        // vertical velocity squashes/stretches the object
        const sq = Math.max(-0.18, Math.min(0.18, b.vy * -0.004));
        s.translate = `${b.x.toFixed(2)}px ${b.y.toFixed(2)}px`;
        s.scale = `${(1 - sq * 0.6).toFixed(3)} ${(1 + sq).toFixed(3)}`;
        break;
      }
    }
  }

  const onMove = (e: PointerEvent) => {
    const now = performance.now();
    const dt = Math.max(8, now - ptr.t) / 1000;
    if (ptr.active) {
      ptr.vx = ptr.vx * 0.5 + ((e.clientX - ptr.x) / dt) * 0.5;
      ptr.vy = ptr.vy * 0.5 + ((e.clientY - ptr.y) / dt) * 0.5;
    }
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.t = now;
    ptr.active = true;
    wake();
  };
  const onLeave = () => {
    ptr.active = false;
    wake();
  };
  /** Touch: a tap is a little burst of velocity at that point. */
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.vx = (Math.random() > 0.5 ? 1 : -1) * 900;
    ptr.vy = -600;
    ptr.t = performance.now();
    ptr.active = true;
    wake();
    window.setTimeout(() => (ptr.active = false), 500);
  };
  const onVis = () => {
    if (document.hidden && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  scan();
  const mo = new MutationObserver(() => scan());
  mo.observe(root, { subtree: true, childList: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', onVis);

  return {
    rescan: scan,
    /** Programmatic poke, e.g. when a decoration is clicked. */
    poke(el: Element, power = 1) {
      const b = bodies.find((x) => x.el === el);
      if (!b) return;
      b.vx += (Math.random() - 0.5) * 220 * power;
      b.vy -= 260 * power;
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
export type Field = ReturnType<typeof createField>;
