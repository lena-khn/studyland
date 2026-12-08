/**
 * One spring-smoothed pointer for the whole Focus scene.
 *
 * A single rAF loop eases the cursor position (−1…1 on each axis) and writes it
 * to CSS variables (--px, --py) on the scene root, so every parallax layer moves
 * on the compositor without a React render. The 3D companion reads the same
 * values for its gaze. Elements marked [data-repel] drift away from the cursor
 * and spring back (clouds, leaves), Ponpon-style.
 */
import { useEffect, useRef } from 'react';

export type Gaze = { current: { x: number; y: number } };

interface Opts {
  /** 0 = still, 1 = full movement. Lower while a session runs. */
  amount: number;
  reduced: boolean;
}

export function usePointerSpring(root: React.RefObject<HTMLElement>, opts: Opts): Gaze {
  const gaze = useRef({ x: 0, y: 0 });
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const target = { x: 0, y: 0 };
    const pos = { x: 0, y: 0 };
    const vel = { x: 0, y: 0 };
    const mouse = { x: -9999, y: -9999 };
    const repel = new Map<Element, { x: number; y: number; vx: number; vy: number }>();
    let raf = 0;
    let last = performance.now();

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = -((e.clientY / window.innerHeight) * 2 - 1);
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const leave = () => {
      target.x = 0;
      target.y = 0;
      mouse.x = mouse.y = -9999;
    };
    // tilting a phone gently moves the scene too
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      target.x = Math.max(-1, Math.min(1, e.gamma / 30));
      target.y = Math.max(-1, Math.min(1, -(e.beta - 45) / 30));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { amount, reduced } = optsRef.current;
      const a = reduced ? 0 : amount;
      // critically-damped-ish spring: soft follow with a whisper of overshoot
      const k = 38;
      const c = 11;
      for (const ax of ['x', 'y'] as const) {
        const f = k * (target[ax] * a - pos[ax]) - c * vel[ax];
        vel[ax] += f * dt;
        pos[ax] += vel[ax] * dt;
      }
      el.style.setProperty('--px', pos.x.toFixed(4));
      el.style.setProperty('--py', pos.y.toFixed(4));
      gaze.current.x = reduced ? 0 : target.x;
      gaze.current.y = reduced ? 0 : target.y;

      if (!reduced) {
        el.querySelectorAll('[data-repel]').forEach((node) => {
          let s = repel.get(node);
          if (!s) repel.set(node, (s = { x: 0, y: 0, vx: 0, vy: 0 }));
          const r = (node as HTMLElement).getBoundingClientRect?.() ?? (node as SVGGraphicsElement).getBoundingClientRect();
          const cx = r.left + r.width / 2 - s.x;
          const cy = r.top + r.height / 2 - s.y;
          const dx = cx - mouse.x;
          const dy = cy - mouse.y;
          const d = Math.hypot(dx, dy);
          const radius = Math.max(160, r.width * 0.9);
          let fx = -s.x * 14;
          let fy = -s.y * 14;
          if (d < radius && d > 0.01) {
            const push = (1 - d / radius) ** 2 * 900;
            fx += (dx / d) * push;
            fy += (dy / d) * push * 0.5;
          }
          s.vx = (s.vx + fx * dt) * 0.9;
          s.vy = (s.vy + fy * dt) * 0.9;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          (node as HTMLElement).style.translate = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`;
        });
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('deviceorientation', tilt, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('deviceorientation', tilt);
    };
  }, [root]);

  return gaze;
}

/** Parallax offset for a layer at a given depth (px at full deflection). */
export const depth = (x: number, y = x * 0.45) => ({
  transform: `translate3d(calc(var(--px, 0) * ${-x}px), calc(var(--py, 0) * ${y}px), 0)`,
});

/** Low-end devices get fewer pixels, no shadows and fewer ambient details. */
export function isLowPower() {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || !!n.connection?.saveData;
}
