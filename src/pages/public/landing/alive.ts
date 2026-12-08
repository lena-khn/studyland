/**
 * StudyLand landing — the "alive" layer.
 *
 * field.ts makes things *react* to the pointer. This layer makes the world
 * *respond* to the visitor, the way Ponpon Mania's comic does:
 *
 *   cursor   an ink ring that trails the pointer on a spring, stretches along
 *            its velocity, swells over anything you can touch and names it
 *   poke     click / tap any character, cloud, flower, tree or bush and it
 *            answers with squash & stretch plus a little physics burst
 *            (hearts, puffs, petals, leaves). Poke a friend five times for a
 *            secret; poke a cloud three times and it rains.
 *   jelly    scroll velocity squashes characters and leans the headlines
 *            (Ponpon feeds `velocity * 0.01` into its sheep; same idea)
 *   desync   every blink / breathe loop gets its own phase and tempo, so
 *            the crowd never blinks in unison
 *   letters  hero letters and chapter-title words hop when brushed
 *
 * Everything is scoped to the landing root and torn down on unmount. Reduced
 * motion never creates it; touch devices skip the cursor.
 */
import type Lenis from 'lenis';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';
import { gsap, EASE } from './motion';
import type { Field } from './field';

gsap.registerPlugin(Physics2DPlugin);

type PokeKind = 'friend' | 'cloud' | 'plant' | 'bush';
const POKE = '[data-fx="look"], [data-fx="repel"], [data-fx="bend"], [data-fx="nudge"], [data-poke]';
const LABEL: Record<PokeKind, string> = { friend: 'say hi', cloud: 'boop', plant: 'tickle', bush: 'rustle' };

const rand = gsap.utils.random;

function kindOf(el: Element): PokeKind {
  const fx = (el as HTMLElement).dataset.fx ?? (el as HTMLElement).dataset.poke;
  if (fx === 'look' || fx === 'friend') return 'friend';
  if (fx === 'repel' || fx === 'cloud') return 'cloud';
  if (fx === 'nudge' || fx === 'bush') return 'bush';
  return 'plant';
}

/* ───────── particle shapes (tiny inline SVGs, ink-outlined like the art) ───────── */
const INK = '#1d2a24';
const SHAPES = {
  heart: (c: string) => `<svg viewBox="-12 -12 24 24" width="22" height="22"><path d="M0 9 C-10 2 -11 -5 -6 -8 C-3 -10 0 -7 0 -5 C0 -7 3 -10 6 -8 C11 -5 10 2 0 9Z" fill="${c}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></svg>`,
  puff: () => `<svg viewBox="-12 -12 24 24" width="20" height="20"><circle r="9" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="-3" cy="-3" r="3" fill="#d8ebf6"/></svg>`,
  petal: (c: string) => `<svg viewBox="-10 -10 20 20" width="16" height="16"><ellipse rx="4.5" ry="8" fill="${c}" stroke="${INK}" stroke-width="1.8"/></svg>`,
  leaf: (c: string) => `<svg viewBox="-10 -10 20 20" width="18" height="18"><path d="M-7 6 C-8 -4 0 -9 8 -8 C8 1 2 8 -7 6Z" fill="${c}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  drop: () => `<svg viewBox="-8 -10 16 20" width="12" height="15"><path d="M0 -8 C4 -2 6 2 6 4 A6 6 0 0 1 -6 4 C-6 2 -4 -2 0 -8Z" fill="#4fc0ee" stroke="${INK}" stroke-width="1.8"/></svg>`,
  star: (c: string) => `<svg viewBox="-12 -12 24 24" width="20" height="20"><path d="M0 -10 C1 -3 3 -1 10 0 C3 1 1 3 0 10 C-1 3 -3 1 -10 0 C-3 -1 -1 -3 0 -10z" fill="${c}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
};
const WARM = ['#ff9cc2', '#ffc93c', '#ff6f61', '#b49cf6', '#fff'];
const GREENS = ['#5cbf4a', '#86d966', '#45a63c', '#b8e98e'];

export function createAlive(root: HTMLElement, opts: { field: Field; lenis: Lenis | null; touch: boolean }) {
  const { field, lenis, touch } = opts;
  const cleanups: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(t: Window | Document | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
    t.addEventListener(type, fn as EventListener, o);
    cleanups.push(() => t.removeEventListener(type, fn as EventListener, o));
  };

  /* ── particle layer ── */
  const fx = document.createElement('div');
  fx.className = 'lw-fx';
  fx.setAttribute('aria-hidden', 'true');
  root.appendChild(fx);

  function burst(x: number, y: number, svg: () => string, n: number, o: { up?: number; spread?: number; gravity?: number; speed?: [number, number]; life?: number } = {}) {
    const { up = -90, spread = 70, gravity = 900, speed = [260, 520], life = 1.3 } = o;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'lw-particle';
      p.innerHTML = svg();
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      fx.appendChild(p);
      gsap.fromTo(p, { scale: 0, rotate: rand(-40, 40) }, { scale: rand(0.8, 1.25), duration: 0.22, ease: EASE.pop });
      gsap.to(p, {
        physics2D: { velocity: rand(speed[0], speed[1]), angle: up + rand(-spread, spread), gravity },
        rotate: `+=${rand(-220, 220)}`,
        duration: life,
        ease: 'none',
      });
      gsap.to(p, { autoAlpha: 0, scale: 0.4, duration: 0.35, delay: life - 0.35, onComplete: () => p.remove() });
    }
  }

  function toast(x: number, y: number, text: string) {
    const t = document.createElement('span');
    t.className = 'lw-toast lw-paper';
    t.textContent = text;
    t.style.left = `${x}px`;
    t.style.top = `${y}px`;
    fx.appendChild(t);
    gsap
      .timeline({ onComplete: () => t.remove() })
      .fromTo(t, { y: 10, scale: 0.3, rotate: -8, autoAlpha: 0 }, { y: -46, scale: 1, rotate: rand(-4, 4), autoAlpha: 1, duration: 0.7, ease: EASE.title })
      .to(t, { y: -80, autoAlpha: 0, duration: 0.4, ease: EASE.in }, 1.9);
  }

  /* ── pokes ── */
  const pokes = new WeakMap<Element, number>();
  const sizeOf = (el: Element) => {
    try {
      return (el as SVGGraphicsElement).getBBox().height || 40;
    } catch {
      return 40;
    }
  };

  function poke(target: Element, x: number, y: number) {
    const kind = kindOf(target);
    const n = (pokes.get(target) ?? 0) + 1;
    pokes.set(target, n);
    const h = sizeOf(target);
    if (kind === 'friend') {
      // anticipation squash → hop → land squash → settle (all local SVG units)
      gsap.timeline({ overwrite: false })
        .to(target, { scaleY: 0.82, scaleX: 1.14, transformOrigin: '50% 100%', duration: 0.09, ease: 'power2.out' })
        .to(target, { y: -h * 0.16, scaleY: 1.12, scaleX: 0.92, duration: 0.2, ease: 'power2.out' })
        .to(target, { y: 0, scaleY: 1, scaleX: 1, duration: 0.2, ease: 'power2.in' })
        .to(target, { keyframes: [{ scaleY: 0.88, scaleX: 1.1, duration: 0.07 }, { scaleY: 1, scaleX: 1, duration: 0.5, ease: EASE.settle }] });
      if (n % 5 === 0) {
        // the secret: a full happy spin, a shower of hearts, and a note
        gsap.to(target, { rotation: '+=360', transformOrigin: '50% 60%', duration: 0.9, ease: 'back.inOut(1.6)', delay: 0.15 });
        burst(x, y, () => SHAPES.heart(WARM[Math.floor(rand(0, 3))]), 14, { spread: 80, speed: [320, 680] });
        toast(x, y - 30, ['best friends now ♥', 'you found a secret!', 'they like you a lot'][(n / 5 - 1) % 3]);
      } else {
        burst(x, y - 10, () => SHAPES.heart(WARM[n % 3]), 3, { spread: 35, speed: [220, 360], gravity: 260, life: 1.1 });
      }
    } else if (kind === 'cloud') {
      field.poke(target, 1.4);
      gsap.fromTo(target, { scaleX: 1.18, scaleY: 0.82 }, { scaleX: 1, scaleY: 1, transformOrigin: '50% 50%', duration: 1, ease: EASE.settle, overwrite: 'auto' });
      burst(x, y, SHAPES.puff, 6, { spread: 170, speed: [120, 300], gravity: -60, life: 1.1 });
      if (n % 3 === 0) {
        // a tiny rain shower from that one cloud
        for (let i = 0; i < 16; i++) {
          gsap.delayedCall(i * 0.06, () => burst(x + rand(-50, 50), y + 20, SHAPES.drop, 1, { up: 90, spread: 4, speed: [80, 140], gravity: 1400, life: 0.9 }));
        }
        toast(x, y - 20, 'pitter patter');
      }
    } else if (kind === 'plant') {
      gsap.fromTo(target, { rotation: 0 }, { keyframes: [{ rotation: 16, duration: 0.08 }, { rotation: -12, duration: 0.12 }, { rotation: 7, duration: 0.14 }, { rotation: 0, duration: 0.6, ease: EASE.settle }], transformOrigin: '50% 100%', overwrite: 'auto' });
      const tree = h > 90;
      burst(x, y, () => (tree ? SHAPES.leaf(GREENS[Math.floor(rand(0, 4))]) : SHAPES.petal(WARM[Math.floor(rand(0, 5))])), tree ? 7 : 6, { spread: 100, speed: [140, 340], gravity: 380, life: 1.6 });
    } else {
      field.poke(target, 1.2);
      burst(x, y, () => SHAPES.leaf(GREENS[Math.floor(rand(0, 4))]), 6, { spread: 120, speed: [160, 360], gravity: 520, life: 1.3 });
    }
  }

  // a drag (e.g. spinning the turntable) is not a poke
  const down = { x: 0, y: 0 };
  on(root, 'pointerdown', (e) => {
    down.x = e.clientX;
    down.y = e.clientY;
  });
  on(root, 'click', (e) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    const t = (e.target as Element).closest?.(POKE);
    if (!t || !root.contains(t) || (e.target as Element).closest('a, button, input, label')) return;
    poke(t, e.clientX, e.clientY);
    bump();
  });

  /* ── letters that hop when brushed ── */
  on(root, 'pointerover', (e) => {
    const el = (e.target as Element).closest?.('[data-title] .sl-c, [data-h] .sl-w');
    if (!el || gsap.isTweening(el)) return;
    gsap.timeline()
      .to(el, { y: '-0.16em', scaleY: 1.14, scaleX: 0.92, rotate: rand(-6, 6), transformOrigin: '50% 100%', duration: 0.16, ease: 'power2.out' })
      .to(el, { y: 0, scaleY: 1, scaleX: 1, rotate: 0, duration: 0.9, ease: EASE.title });
  });

  /* ── blinking and breathing out of phase ── */
  const desync = () => {
    root.querySelectorAll<HTMLElement>('.anim-blink:not([data-ds]), .m-blink:not([data-ds])').forEach((el) => {
      el.dataset.ds = '';
      el.style.animationDuration = `${rand(3.6, 6.8).toFixed(2)}s`;
      el.style.animationDelay = `${-rand(0, 6).toFixed(2)}s`;
    });
    root.querySelectorAll<HTMLElement>('.anim-breathe:not([data-ds]), .m-breathe:not([data-ds]), .lw-breathe:not([data-ds]), .anim-sway:not([data-ds])').forEach((el) => {
      el.dataset.ds = '';
      el.style.animationDuration = `${rand(3.1, 4.4).toFixed(2)}s`;
      el.style.animationDelay = `${-rand(0, 4).toFixed(2)}s`;
    });
  };
  desync();
  const mo = new MutationObserver(desync);
  mo.observe(root, { subtree: true, childList: true });
  cleanups.push(() => mo.disconnect());

  /* ── scroll-velocity jelly ── */
  let vel = 0;
  let written = 0;
  let jelly: Element[] = [];
  let heads: HTMLElement[] = [];
  let frame = 0;
  const jellyTick = () => {
    if (!lenis) return;
    if (frame++ % 45 === 0) {
      jelly = Array.from(root.querySelectorAll('[data-fx="look"]'));
      heads = Array.from(root.querySelectorAll<HTMLElement>('h2[data-h]'));
    }
    const target = gsap.utils.clamp(-1, 1, (lenis.velocity || 0) / 70);
    vel += (target - vel) * 0.12;
    if (Math.abs(vel - written) < 0.004 && Math.abs(vel) > 0.004) return;
    if (Math.abs(vel) <= 0.004 && written === 0) return;
    const v = Math.abs(vel) <= 0.004 ? 0 : vel;
    written = v;
    const a = Math.abs(v);
    // fast scrolling stretches characters along the motion, like jelly toys
    const sc = v ? `${(1 - a * 0.06).toFixed(4)} ${(1 + a * 0.09).toFixed(4)}` : '';
    for (const el of jelly) (el as SVGElement).style.scale = sc;
    for (const el of heads) el.style.transform = v ? `skewY(${(-v * 2.2).toFixed(3)}deg)` : '';
  };
  gsap.ticker.add(jellyTick);
  cleanups.push(() => gsap.ticker.remove(jellyTick));

  /* ── custom cursor ── */
  let bump = () => {};
  if (!touch) {
    const cur = document.createElement('div');
    cur.className = 'lw-cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span class="lw-cursor-ring"></span><span class="lw-cursor-dot"></span><span class="lw-cursor-label"></span>';
    root.appendChild(cur);
    root.classList.add('lw-has-cursor');
    const ring = cur.children[0] as HTMLElement;
    const dot = cur.children[1] as HTMLElement;
    const label = cur.children[2] as HTMLElement;
    const s = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, tx: innerWidth / 2, ty: innerHeight / 2, size: 1, tsize: 1, shown: false };
    let mode = '';
    const setMode = (m: string, text = '') => {
      if (m === mode) return;
      mode = m;
      cur.dataset.mode = m;
      label.textContent = text;
      s.tsize = m === 'poke' ? 2.3 : m === 'link' ? 1.7 : m === 'drag' ? 2.6 : 1;
    };
    on(window, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      s.tx = e.clientX;
      s.ty = e.clientY;
      if (!s.shown) {
        s.shown = true;
        s.x = s.tx;
        s.y = s.ty;
        cur.classList.add('is-on');
      }
      const t = e.target as Element;
      const drag = t.closest?.('[data-cursor]') as HTMLElement | null;
      const link = t.closest?.('a, button, [role="button"]');
      const pk = t.closest?.(POKE);
      if (drag) setMode('drag', drag.dataset.cursor ?? '');
      else if (link) setMode('link');
      else if (pk && root.contains(pk)) setMode('poke', LABEL[kindOf(pk)]);
      else setMode('');
    }, { passive: true });
    on(document, 'pointerleave', () => {
      s.shown = false;
      cur.classList.remove('is-on');
    });
    on(window, 'pointerdown', () => cur.classList.add('is-down'));
    on(window, 'pointerup', () => cur.classList.remove('is-down'));
    bump = () => gsap.fromTo(ring, { scale: 0.6 }, { scale: 1, duration: 0.6, ease: EASE.settle, overwrite: true });
    const tick = (_t: number, dtMs: number) => {
      const dt = Math.min(0.033, dtMs / 1000);
      // ring: damped spring that lags behind; dot: glued to the pointer
      s.vx += (220 * (s.tx - s.x) - 22 * s.vx) * dt;
      s.vy += (220 * (s.ty - s.y) - 22 * s.vy) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.size += (s.tsize - s.size) * Math.min(1, dt * 14);
      const sp = Math.min(1, Math.hypot(s.vx, s.vy) / 2600);
      const ang = Math.atan2(s.vy, s.vx);
      ring.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) rotate(${ang.toFixed(3)}rad) scale(${(s.size * (1 + sp * 0.45)).toFixed(3)}, ${(s.size * (1 - sp * 0.3)).toFixed(3)})`;
      dot.style.transform = `translate3d(${s.tx}px, ${s.ty}px, 0)`;
      label.style.transform = `translate3d(${s.x.toFixed(1)}px, ${(s.y + 30 * s.size).toFixed(1)}px, 0)`;
    };
    gsap.ticker.add(tick);
    cleanups.push(() => {
      gsap.ticker.remove(tick);
      cur.remove();
      root.classList.remove('lw-has-cursor');
    });
  }

  return {
    burst,
    toast,
    destroy() {
      cleanups.forEach((c) => c());
      gsap.killTweensOf(fx.children);
      fx.remove();
    },
  };
}
export type Alive = ReturnType<typeof createAlive>;
