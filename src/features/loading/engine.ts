/**
 * The loading short's engine: one requestAnimationFrame loop that drives every
 * moving part of the island scene by writing attributes directly (no React
 * renders per frame).
 *
 * Motion vocabulary
 *  · springs for everything that reacts (squash & stretch, look-at, pops)
 *  · the tree's growth is a spring chasing *real* progress, so it never jumps
 *    and never runs ahead of what has actually loaded
 *  · ambient life is non-repeating: blinks and looks on random timers, the
 *    pour cycle varies, wind comes from the visitor's own pointer
 *  · two companions share the work: the panda waters the tree while the llama
 *    carries one piece of the StudyLand signpost across per real milestone
 *    (SIGN_PIECES), and the name is painted on as the last stretch loads
 *  · a butterfly drifts around the island and follows the cursor once it rests
 *
 * Exits
 *  · `clouds`: the tree blooms, the panda cheers, the camera pushes into the
 *    crown and the clouds part from there onto the page (organic radial mask
 *    with a ring of cloud puffs riding its edge)
 *  · `iris`: the same bloom, then the whole island folds into the centre of
 *    the screen, exactly where the landing hero's window irises open
 */
import { C, CAN_GRIP, FLOWERS, HEART, LEAF_PATH, LEAVES, LLAMA_AT, PANDA_AT, PETAL, PLANK_FROM, PLANT_AT, PLANT_H, SIGN_AT, SIGN_PAINT, SIGN_PIECES, SPOUT_TIP } from './art';

const SVGNS = 'http://www.w3.org/2000/svg';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inCubic: (t: number) => t * t * t,
  outBack: (t: number) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  inBack: (t: number) => 2.7 * t * t * t - 1.7 * t * t,
  inOutQuart: (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
};
const mixHex = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

class Spring {
  x: number;
  v = 0;
  t: number;
  constructor(
    x: number,
    public k: number,
    public c: number,
  ) {
    this.x = x;
    this.t = x;
  }
  step(dt: number) {
    // two sub-steps keep stiff springs stable on slow frames
    const h = dt / 2;
    for (let i = 0; i < 2; i++) {
      this.v += (this.k * (this.t - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v: number) {
    this.v += v;
  }
}

type Particle = { el: SVGElement; x: number; y: number; vx: number; vy: number; r: number; vr: number; g: number; age: number; life: number; s: number; drag: number; flutter?: number };
type Drop = { el: SVGElement; x0: number; y0: number; x1: number; y1: number; age: number; dur: number; arc: number };
type Tween = { from: number; to: number; dur: number; delay: number; age: number; ease: (t: number) => number; set: (v: number) => void; done?: () => void };

export type ExitMode = 'clouds' | 'iris';
export type Face = 'open' | 'happy' | 'sad' | 'cool';

export function createEngine(root: HTMLElement, opts: { reduced: () => boolean; onReveal: () => void; onDone: () => void }) {
  // read live: the in-app setting arrives with the stores, a moment after the loader mounts
  let reduced = opts.reduced();
  const q = <T extends Element = SVGGraphicsElement>(k: string) => root.querySelector<T & Element>(`[data-k="${k}"]`)!;
  const svg = root.querySelector<SVGSVGElement>('svg[data-k="scene"]')!;
  const el = {
    veil: q<HTMLElement>('veil'),
    stage: q<HTMLElement>('stage'),
    sun: q<HTMLElement>('sun'),
    world: q('world'),
    panda: q('panda'),
    body: q('pandaBody'),
    shadow: q('pandaShadow'),
    head: q('head'),
    eyes: q('eyes'),
    pupils: q('pupils'),
    sprout: q('sprout'),
    can: q('can'),
    sway: q('plantSway'),
    stem: q<SVGPathElement>('stem'),
    crown: q('crown'),
    seed: q('seed'),
    fx: q('fx'),
    vine: q<SVGPathElement>('vine'),
    vineTip: q('vineTip'),
    hang: q('vine-hang'),
    puffs: q<SVGSVGElement>('puffs'),
    msg: q<HTMLElement>('msg'),
    llama: q('llama'),
    llamaBody: q('llamaBody'),
    llamaPlank: q('llamaPlank'),
    signSway: q('signSway'),
    fly: q('fly'),
    flyTilt: q('flyTilt'),
    wingL: q('wingL'),
    wingR: q('wingR'),
  };
  const pieces = [...root.querySelectorAll<SVGGElement>('[data-piece]')].sort((a, b) => Number(a.dataset.piece) - Number(b.dataset.piece));
  const letters = [...root.querySelectorAll<SVGTSpanElement>('[data-letter]')];
  const leaves = [...root.querySelectorAll<SVGGElement>('[data-leaf]')];
  const blossoms = [...root.querySelectorAll<SVGGElement>('[data-blossom]')];
  const flowers = [...root.querySelectorAll<SVGGElement>('[data-flower]')];
  const clouds = [...root.querySelectorAll<HTMLElement>('[data-cloud]')].map((node) => ({
    node,
    depth: Number(node.dataset.depth),
    speed: Number(node.dataset.speed),
    x: Number(node.dataset.x) * innerWidth,
    y: Number(node.dataset.y),
    w: 0,
    sx: new Spring(1, 300, 12),
    sy: new Spring(1, 300, 12),
  }));
  const vineLen = el.vine.getTotalLength();
  const vineLeaves = [...root.querySelectorAll<SVGGElement>('[data-vleaf]')];
  el.vine.style.strokeDasharray = String(vineLen);
  root.querySelectorAll<SVGGElement>('[data-vleaf-at]').forEach((n) => {
    const p = el.vine.getPointAtLength(vineLen * Number(n.dataset.vleafAt));
    n.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
  });

  /* ── state ── */
  let t = 0;
  let raf = 0;
  let last = 0;
  let target = 0;
  let status: 'loading' | 'ready' | 'error' = 'loading';
  let started = false;
  let startedAt = 0;
  let exitAt = -1;
  let exitMode: ExitMode = 'clouds';
  let gone = false;
  let readyTimer = 0;
  const growth = new Spring(0, 16, 8);
  const look = { x: new Spring(0.5, 70, 15), y: new Spring(0.2, 70, 15) };
  const pointer = { x: 0, y: 0, vx: 0, active: false, lastMove: -10 };
  const par = { x: new Spring(0, 38, 9), y: new Spring(0, 38, 9) };
  const wind = new Spring(0, 30, 6);
  const sq = { x: new Spring(1, 320, 13), y: new Spring(1, 320, 13) };
  const hop = new Spring(0, 160, 13);
  const wiggle = new Spring(0, 120, 6);
  const droop = new Spring(0, 40, 10);
  const tilt = new Spring(0, 90, 14);
  const drink = new Spring(1, 260, 9);
  const crown = new Spring(0, 140, 10);
  const leafS = LEAVES.map(() => new Spring(0, 220, 11));
  const bloomS = blossoms.map(() => new Spring(0, 260, 12));
  const flowerS = flowers.map(() => new Spring(0, 220, 10));
  const extraFlowers: Array<{ node: SVGGElement; x: number; y: number; s: Spring; phase: number }> = [];
  const parts: Particle[] = [];
  const drops: Drop[] = [];
  const tweens: Tween[] = [];
  const intro = { island: reduced ? 1 : 0, panda: reduced ? 1 : 0, clouds: reduced ? 1 : 0 };
  const cam = { zoom: 0, fold: 0, ox: 0, oy: 0, hole: 0, holeX: 0, holeY: 0, fade: 1 };
  let face: Face = 'open';
  let faceUntil = 0;
  let blinkAt = rand(1.2, 3);
  let blinkT = -1;
  let wanderAt = 0;
  let wanderX = 0.6;
  let wanderY = 0.3;
  const pour = { phase: 'rest' as 'rest' | 'tilt' | 'pour' | 'back', until: 1.2, nextDrop: 0 };
  let pandaClicks = 0;
  // the llama builder and its signpost
  const lsq = { x: new Spring(1, 300, 12), y: new Spring(1, 300, 12) };
  const lhop = new Spring(0, 160, 13);
  const signWob = new Spring(0, 120, 5);
  const pieceS = SIGN_PIECES.map(() => new Spring(0, 240, 11));
  const built = SIGN_PIECES.map(() => false);
  const queued = SIGN_PIECES.map(() => false);
  let nextFlight = 0;
  let painted = 0;
  const planks: Array<{ el: SVGGElement; i: number; age: number; dur: number }> = [];
  // the butterfly
  const fly = { x: new Spring(-150, 7, 3.4), y: new Spring(-120, 7, 3.4), wx: -150, wy: -120, nextAt: 0, seen: 0 };
  let puffRing: Array<{ a: number; r: number; d: number; c1: SVGCircleElement; c2: SVGCircleElement }> = [];

  const tween = (tw: Omit<Tween, 'age'>) => tweens.push({ ...tw, age: 0 });

  /* ── faces ── */
  function setFace(f: Face, hold = 0) {
    face = f;
    faceUntil = hold ? t + hold : 0;
    const mouth = f === 'happy' || f === 'cool' ? 'open' : f === 'sad' ? 'frown' : 'smile';
    root.querySelectorAll<SVGElement>('[data-face]').forEach((n) => (n.style.display = n.dataset.face === f ? '' : 'none'));
    root.querySelectorAll<SVGElement>('[data-mouth]').forEach((n) => (n.style.display = n.dataset.mouth === mouth ? '' : 'none'));
  }

  /* ── coordinates ── */
  function toStage(clientX: number, clientY: number) {
    const m = svg.getScreenCTM();
    // the exit folds the stage to scale 0, where the matrix has no inverse
    if (!m || Math.abs(m.a * m.d - m.b * m.c) < 1e-9) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function screenOf(node: Element) {
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /* ── particles ── */
  function spawn(shape: 'heart' | 'petal' | 'leaf' | 'spark' | 'dot', x: number, y: number, o: Partial<Particle> & { fill?: string } = {}) {
    let node: SVGElement;
    if (shape === 'spark') {
      node = document.createElementNS(SVGNS, 'path');
      node.setAttribute('d', 'M0 -6 C1 -2 2 -1 6 0 C2 1 1 2 0 6 C-1 2 -2 1 -6 0 C-2 -1 -1 -2 0 -6Z');
    } else if (shape === 'dot') {
      node = document.createElementNS(SVGNS, 'circle');
      node.setAttribute('r', '3');
    } else {
      node = document.createElementNS(SVGNS, 'path');
      node.setAttribute('d', shape === 'heart' ? HEART : shape === 'petal' ? PETAL : LEAF_PATH);
    }
    node.setAttribute('fill', o.fill ?? '#fff');
    el.fx.appendChild(node);
    parts.push({ el: node, x, y, vx: 0, vy: 0, r: 0, vr: 0, g: 0, age: 0, life: 1, s: 1, drag: 0, ...o });
  }

  function dropWater() {
    const a = (tilt.x * Math.PI) / 180;
    const lx = SPOUT_TIP.x * Math.cos(a) - SPOUT_TIP.y * Math.sin(a) + CAN_GRIP.x;
    const ly = SPOUT_TIP.x * Math.sin(a) + SPOUT_TIP.y * Math.cos(a) + CAN_GRIP.y;
    const x0 = PANDA_AT.x + lx * PANDA_AT.s;
    const y0 = PANDA_AT.y + (ly + hop.x) * PANDA_AT.s;
    const node = document.createElementNS(SVGNS, 'ellipse');
    node.setAttribute('rx', String(rand(1.8, 2.6)));
    node.setAttribute('ry', String(rand(2.6, 3.6)));
    node.setAttribute('fill', C.water);
    el.fx.appendChild(node);
    drops.push({ el: node, x0, y0, x1: PLANT_AT.x + rand(-14, 10), y1: PLANT_AT.y - 4, age: 0, dur: rand(0.36, 0.48), arc: rand(10, 22) });
  }

  /* ── reactions ── */
  function pokePanda() {
    pandaClicks++;
    sq.y.x = 0.78;
    sq.x.x = 1.18;
    window.setTimeout(() => hop.kick(-520), 90);
    if (status === 'error') {
      spawn('dot', PANDA_AT.x + 30, PANDA_AT.y - 100, { fill: C.water, vy: -30, g: 120, life: 0.9 });
      return;
    }
    if (pandaClicks % 4 === 0) setFace('cool', 1.8);
    else setFace('happy', 0.9);
    spawn('heart', PANDA_AT.x + rand(-6, 12), PANDA_AT.y - 108, { fill: C.coral, vy: -60, vx: rand(-14, 14), life: 1.1, s: 0.1, vr: rand(-30, 30) });
  }
  function pokePlant() {
    wiggle.kick(rand(0, 1) > 0.5 ? 260 : -260);
    drink.x = 0.9;
    const top = PLANT_AT.y - PLANT_H * ease.outCubic(seg(growth.x, 0.03, 0.72));
    for (let i = 0; i < (growth.x > 0.5 ? 3 : 1); i++)
      spawn('leaf', PLANT_AT.x + rand(-30, 30), top - rand(0, 60) * seg(growth.x, 0.4, 1), { fill: i % 2 ? C.leafLight : C.leaf, vx: rand(-40, 40), vy: rand(-90, -40), g: 90, drag: 1.6, vr: rand(-200, 200), life: 2.2, flutter: rand(2, 4) });
  }
  function plantFlower(x: number, y: number) {
    if (extraFlowers.length >= 10) return;
    if (Math.abs(x - PANDA_AT.x) < 30 && y < 70) return;
    if (Math.abs(x - PLANT_AT.x) < 22) return;
    const g = document.createElementNS(SVGNS, 'g');
    const colors = [C.pink, '#fff', C.gold, C.coral, C.lavender];
    const c = colors[extraFlowers.length % colors.length];
    g.innerHTML = `<g><path d="M0 0 q-2 -8 0 -16" stroke="${C.leafDark}" stroke-width="2.4" fill="none" stroke-linecap="round"/><g transform="translate(0 -18)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4.6" rx="3.4" ry="4.6" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="2.6" fill="${c === C.gold ? C.coral : C.gold}"/></g></g>`;
    el.world.querySelector('[data-k="flowers"]')!.appendChild(g);
    const s = new Spring(0, 260, 10);
    s.t = rand(0.8, 1);
    extraFlowers.push({ node: g, x, y, s, phase: rand(0, 6) });
    for (let i = 0; i < 4; i++) spawn('spark', x, y - 16, { fill: C.gold, vx: rand(-70, 70), vy: rand(-110, -50), g: 200, life: 0.6, s: 0.5, vr: rand(-300, 300) });
  }
  function pokeLlama() {
    lsq.y.x = 0.8;
    lsq.x.x = 1.16;
    window.setTimeout(() => lhop.kick(-480), 80);
    spawn('heart', LLAMA_AT.x - 14, LLAMA_AT.y - 76, { fill: C.pink, vy: -60, vx: rand(-14, 10), life: 1.1, s: 0.1, vr: rand(-30, 30) });
  }
  function pokeSign() {
    signWob.kick(rand(0, 1) > 0.5 ? 140 : -140);
    if (painted >= letters.length) for (let i = 0; i < 3; i++) spawn('spark', SIGN_AT.x + rand(-24, 24), SIGN_AT.y - 48, { fill: C.gold, vx: rand(-50, 50), vy: rand(-90, -40), g: 200, life: 0.6, s: 0.4, vr: rand(-300, 300) });
  }
  /** Carry piece `i` across: the llama hops and a plank arcs from its back onto the sign. */
  function launchPiece(i: number) {
    queued[i] = true;
    if (reduced) {
      built[i] = true;
      pieceS[i].x = pieceS[i].t = 1;
      return;
    }
    lsq.y.x = 0.84;
    lsq.x.x = 1.12;
    window.setTimeout(() => lhop.kick(-360), 60);
    const node = document.createElementNS(SVGNS, 'g');
    node.innerHTML = `<rect x="-14" y="-4" width="28" height="8" rx="3" fill="${C.plank}"/><rect x="-14" y="1.5" width="28" height="2.5" rx="1.2" fill="${C.plankShade}"/>`;
    el.fx.appendChild(node);
    planks.push({ el: node, i, age: 0, dur: 0.62 });
  }
  function landPiece(i: number) {
    built[i] = true;
    pieceS[i].t = 1;
    pieceS[i].x = 0.35;
    signWob.kick(i % 2 ? 60 : -60);
    const y = SIGN_AT.y - (i === 0 ? 4 : i === 1 ? 40 : 54);
    for (let k = 0; k < 5; k++) spawn('dot', SIGN_AT.x + rand(-20, 20), y, { fill: k % 2 ? '#fff' : C.stone, vx: rand(-60, 60), vy: rand(-70, -20), g: 260, life: 0.5, s: 0.4 });
    if (i === SIGN_PIECES.length - 1) for (let k = 0; k < 6; k++) spawn(k % 2 ? 'petal' : 'spark', SIGN_AT.x + 22, SIGN_AT.y - 70, { fill: k % 2 ? C.pink : C.gold, vx: rand(-70, 70), vy: rand(-120, -50), g: 160, drag: 1.2, life: 1, s: k % 2 ? 1 : 0.4, vr: rand(-240, 240), flutter: k % 2 ? 2 : undefined });
  }
  function pokeCloud(i: number) {
    const c = clouds[i];
    c.sy.x = 0.78;
    c.sx.x = 1.16;
    c.speed *= 1.6;
  }

  /* ── input ── */
  const onMove = (e: PointerEvent) => {
    const nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.vx = (nx - pointer.x) * 60;
    pointer.x = nx;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
    pointer.active = true;
    pointer.lastMove = t;
  };
  const onDown = (e: PointerEvent) => {
    if (exitAt >= 0 || reduced) return;
    onMove(e);
    const hit = (e.target as Element).closest<HTMLElement | SVGElement>('[data-hit]');
    if (!hit) return;
    const kind = hit.dataset.hit;
    if (kind === 'panda') pokePanda();
    else if (kind === 'plant') pokePlant();
    else if (kind === 'llama') pokeLlama();
    else if (kind === 'sign') pokeSign();
    else if (kind === 'grass') {
      const p = toStage(e.clientX, e.clientY);
      if (p) plantFlower(p.x - par.x.x * 10, p.y - (Math.sin(t * 1.1) * 5 + par.y.x * 6));
    } else if (kind === 'cloud') pokeCloud(Number(hit.dataset.i));
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('pointerdown', onDown);

  /* ── one frame ── */
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    reduced = opts.reduced();
    // (development: `__slTimeScale = 0.2` in the console slows the whole short down)
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60) * (import.meta.env.DEV ? ((window as { __slTimeScale?: number }).__slTimeScale ?? 1) : 1);
    last = now;
    t += dt;

    // tweens
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.age += dt;
      const u = clamp((tw.age - tw.delay) / tw.dur);
      if (tw.age >= tw.delay) tw.set(lerp(tw.from, tw.to, tw.ease(u)));
      if (u >= 1) {
        tweens.splice(i, 1);
        tw.done?.();
      }
    }

    // growth chases real progress (never backwards)
    growth.t = Math.max(growth.t, status === 'ready' ? 1 : target);
    if (reduced) growth.x += (growth.t - growth.x) * Math.min(1, dt * 6);
    else growth.step(dt);
    const g = clamp(growth.x);

    // ready and fully grown: roll the ending
    if (status === 'ready' && exitAt < 0 && started && g > 0.965 && t - startedAt > (reduced ? 0 : 0.5)) beginExit();

    // pointer, parallax, wind
    pointer.vx *= Math.pow(0.02, dt);
    const idle = t - pointer.lastMove > 2.6;
    if (!reduced) {
      par.x.t = pointer.active ? pointer.x : 0;
      par.y.t = pointer.active ? pointer.y : 0;
      par.x.step(dt);
      par.y.step(dt);
      wind.t = clamp(pointer.vx * 0.6, -1.4, 1.4);
      wind.step(dt);
    }

    // where the panda looks: the pointer, the plant while pouring, or around
    if (t > wanderAt) {
      wanderAt = t + rand(1.6, 3.4);
      wanderX = rand(-0.4, 1);
      wanderY = rand(-0.6, 0.4);
    }
    let lx = wanderX;
    let ly = wanderY;
    if (pour.phase === 'pour' || pour.phase === 'tilt') {
      lx = 0.9;
      ly = 0.55;
    } else if (!idle && pointer.active) {
      const ps = screenOf(el.head);
      lx = clamp((pointer.x * innerWidth * 0.5 + innerWidth * 0.5 - ps.x) / 260, -1, 1);
      ly = clamp((pointer.y * innerHeight * 0.5 + innerHeight * 0.5 - ps.y) / 260, -1, 1);
    }
    if (exitAt >= 0) {
      lx = 0.2;
      ly = -0.8;
    }
    look.x.t = lx;
    look.y.t = ly;
    look.x.step(dt);
    look.y.step(dt);

    // face timers and blinking
    if (faceUntil && t > faceUntil) setFace(status === 'error' ? 'sad' : 'open');
    if (!reduced && face === 'open' && t > blinkAt) {
      blinkT = 0;
      blinkAt = t + (Math.random() < 0.2 ? 0.22 : rand(2.2, 5.2)); // sometimes a double blink
    }
    let eyeS = 1;
    if (blinkT >= 0) {
      blinkT += dt;
      eyeS = 1 - Math.sin(Math.PI * clamp(blinkT / 0.14)) * 0.9;
      if (blinkT > 0.14) blinkT = -1;
    }

    // the pour cycle (only while there is still growing to do)
    if (!reduced && status === 'loading' && started) {
      if (t > pour.until) {
        const next = { rest: 'tilt', tilt: 'pour', pour: 'back', back: 'rest' } as const;
        pour.phase = next[pour.phase];
        pour.until = t + (pour.phase === 'rest' ? rand(0.7, 1.6) : pour.phase === 'pour' ? rand(1, 1.6) : 0.4);
      }
      tilt.t = pour.phase === 'tilt' || pour.phase === 'pour' ? 34 : 0;
      if (pour.phase === 'pour' && t > pour.nextDrop) {
        dropWater();
        pour.nextDrop = t + rand(0.05, 0.09);
      }
    } else tilt.t = status === 'error' ? 70 : 0;
    tilt.step(dt);

    // springs
    sq.x.step(dt);
    sq.y.step(dt);
    hop.t = 0;
    const wasUp = hop.x < -2;
    hop.step(dt);
    if (hop.x > 0) {
      if (wasUp && hop.v > 200) {
        sq.y.x = 0.86;
        sq.x.x = 1.1;
      }
      hop.x = 0;
      hop.v = Math.min(0, hop.v);
    }
    wiggle.step(dt);
    drink.step(dt);
    droop.t = status === 'error' ? 1 : 0;
    droop.step(dt);

    /* ── draw: camera & world ── */
    const bob = reduced ? 0 : Math.sin(t * 1.1) * 5;
    const roll = reduced ? 0 : Math.sin(t * 0.55) * 0.8;
    const enter = intro.island;
    el.world.setAttribute(
      'transform',
      `translate(${(par.x.x * 10).toFixed(2)} ${(bob + par.y.x * 6 + (1 - enter) * 160).toFixed(2)}) rotate(${(roll + (1 - enter) * 6).toFixed(2)})`,
    );
    el.world.style.opacity = String(clamp(enter * 2));
    el.sun.style.transform = `translate(${(-par.x.x * 8).toFixed(2)}px, ${(-par.y.x * 5).toFixed(2)}px)`;
    let stageT = '';
    if (cam.zoom > 0) stageT = `scale(${(1 + cam.zoom * 1.9).toFixed(4)})`;
    if (cam.fold > 0) stageT = `scale(${Math.max(0, 1 + 0.06 * Math.sin(Math.min(1, cam.fold * 3.2) * Math.PI) - ease.inBack(cam.fold)).toFixed(4)}) rotate(${(cam.fold * 22).toFixed(2)}deg)`;
    el.stage.style.transform = stageT;

    // panda
    el.panda.style.opacity = String(intro.panda > 0 ? 1 : 0);
    el.body.setAttribute('transform', `translate(0 ${hop.x.toFixed(2)}) scale(${sq.x.x.toFixed(4)} ${sq.y.x.toFixed(4)})`);
    el.shadow.setAttribute('transform', `scale(${(1 + hop.x / 400).toFixed(3)})`);
    const breathe = reduced ? 0 : Math.sin(t * 2.2) * 1.4;
    el.head.setAttribute('transform', `rotate(${(look.x.x * 6 + droop.x * -8).toFixed(2)} 4 -110) translate(${(look.x.x * 4).toFixed(2)} ${(look.y.x * 3 + breathe + droop.x * 6).toFixed(2)})`);
    el.pupils.setAttribute('transform', `translate(${(look.x.x * 2.2).toFixed(2)} ${(look.y.x * 2).toFixed(2)})`);
    el.eyes.setAttribute('transform', `translate(0 ${-154 * (1 - eyeS)}) scale(1 ${eyeS.toFixed(3)})`);
    el.sprout.setAttribute('transform', `rotate(${(Math.sin(t * 2.4) * 4 + wind.x * 10 - look.x.v * 2).toFixed(2)} 9 -201)`);
    el.can.setAttribute('transform', `translate(${CAN_GRIP.x} ${CAN_GRIP.y}) rotate(${tilt.x.toFixed(2)})`);

    // plant
    const H = PLANT_H * ease.outCubic(seg(g, 0.03, 0.72)) * lerp(1, 0.86, droop.x);
    const sway = reduced ? 0 : Math.sin(t * 1.3) * 3 * seg(g, 0.1, 0.6) + wind.x * 10;
    const xt = sway + droop.x * 26;
    const p1 = { x: -6, y: -H * 0.35 };
    const p2 = { x: 8 + droop.x * 20, y: -H * 0.7 };
    el.stem.setAttribute('d', `M0 0 C${p1.x} ${p1.y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} ${xt.toFixed(2)} ${(-H).toFixed(2)}`);
    el.stem.setAttribute('stroke-width', (3 + 8 * seg(g, 0.35, 0.9)).toFixed(2));
    el.stem.setAttribute('stroke', mixHex(C.leaf, C.trunk, seg(g, 0.42, 0.8)));
    el.sway.setAttribute('transform', `rotate(${(wiggle.x * 0.06).toFixed(2)}) scale(${(2 - drink.x).toFixed(4)} ${drink.x.toFixed(4)})`);
    el.seed.style.opacity = String(1 - seg(g, 0.03, 0.08));
    const bez = (f: number) => {
      const u = 1 - f;
      return {
        x: 3 * u * u * f * p1.x + 3 * u * f * f * p2.x + f * f * f * xt,
        y: 3 * u * u * f * p1.y + 3 * u * f * f * p2.y + f * f * f * -H,
      };
    };
    LEAVES.forEach((l, i) => {
      const s = leafS[i];
      s.t = g > l.at ? 1 : 0;
      s.step(dt);
      const p = bez(l.f);
      const flap = reduced ? 0 : Math.sin(t * 2 + i) * 4 + wind.x * 12;
      leaves[i].setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${(l.side > 0 ? -28 : 28) + flap + droop.x * 40 * l.side}) scale(${(l.side * s.x).toFixed(4)} ${s.x.toFixed(4)})`);
    });
    crown.t = seg(g, 0.46, 0.94) * (1 - droop.x * 0.1);
    crown.step(dt);
    const cS = Math.max(0, crown.x);
    el.crown.setAttribute('transform', `translate(${xt.toFixed(2)} ${(-H + 8).toFixed(2)}) rotate(${(sway * 0.4 + droop.x * 12).toFixed(2)}) scale(${cS.toFixed(4)})`);
    blossoms.forEach((b, i) => {
      const s = bloomS[i];
      if (exitAt < 0) s.t = g > 0.76 + i * 0.022 ? 1 : 0;
      s.step(dt);
      b.setAttribute('transform', `rotate(${(t * 20 + i * 40) % 360}) scale(${Math.max(0, s.x).toFixed(4)})`);
    });

    // flowers
    FLOWERS.forEach((f, i) => {
      const s = flowerS[i];
      s.t = g > f.at ? 1 : 0;
      s.step(dt);
      const a = reduced ? 0 : Math.sin(t * 1.6 + i * 1.7) * 5 + wind.x * 16;
      flowers[i].setAttribute('transform', `translate(${f.x} ${f.y}) rotate(${a.toFixed(2)}) scale(${Math.max(0, s.x).toFixed(4)})`);
    });
    extraFlowers.forEach((f) => {
      f.s.step(dt);
      const a = Math.sin(t * 1.6 + f.phase) * 5 + wind.x * 16;
      f.node.setAttribute('transform', `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${a.toFixed(2)}) scale(${Math.max(0, f.s.x).toFixed(4)})`);
    });
    if (!reduced) el.hang.setAttribute('transform', `rotate(${(Math.sin(t * 1.2) * 3 + wind.x * 6).toFixed(2)} 128 98)`);

    // the llama builder: one piece of the sign per real milestone, never ahead of progress
    lsq.x.step(dt);
    lsq.y.step(dt);
    lhop.t = 0;
    const lUp = lhop.x < -2;
    lhop.step(dt);
    if (lhop.x > 0) {
      if (lUp && lhop.v > 200) {
        lsq.y.x = 0.88;
        lsq.x.x = 1.08;
      }
      lhop.x = 0;
      lhop.v = Math.min(0, lhop.v);
    }
    if (started && intro.panda && status !== 'error') {
      const due = SIGN_PIECES.findIndex((at, i) => !queued[i] && g >= at);
      if (due >= 0 && (reduced || t >= nextFlight)) {
        launchPiece(due);
        nextFlight = t + 0.45;
      }
    }
    for (let i = planks.length - 1; i >= 0; i--) {
      const f = planks[i];
      f.age += dt;
      const u = clamp(f.age / f.dur);
      const tx = SIGN_AT.x;
      const ty = SIGN_AT.y - (f.i === 0 ? 30 : f.i === 1 ? 40 : 54);
      const x = lerp(PLANK_FROM.x, tx, ease.inOutCubic(u));
      const y = lerp(PLANK_FROM.y, ty, u) - Math.sin(u * Math.PI) * 46;
      f.el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(-u * 360 * (f.i === 0 ? 0.25 : 1)).toFixed(1)}) scale(${(1 - u * 0.3).toFixed(3)})`);
      if (u >= 1) {
        f.el.remove();
        planks.splice(i, 1);
        landPiece(f.i);
      }
    }
    el.llamaPlank.style.opacity = queued.every(Boolean) && !planks.length ? '0' : '1';
    el.llamaBody.setAttribute('transform', `translate(0 ${(lhop.x / LLAMA_AT.s).toFixed(2)}) scale(${lsq.x.x.toFixed(4)} ${lsq.y.x.toFixed(4)})`);
    el.llama.style.opacity = String(intro.panda > 0 ? 1 : 0);
    pieces.forEach((n, i) => {
      const s = pieceS[i];
      s.step(dt);
      const v = Math.max(0, s.x);
      n.style.opacity = built[i] ? '1' : '0';
      n.setAttribute('transform', `${i === 3 ? 'translate(22 -56) ' : ''}scale(${(1 + (1 - Math.min(1, v)) * 0.3).toFixed(3)} ${v.toFixed(3)})`);
    });
    // the name is painted on letter by letter over the last stretch of loading
    const want = built[1] ? Math.floor(letters.length * seg(g, SIGN_PAINT[0], SIGN_PAINT[1]) + 1e-6) : 0;
    while (painted < want) {
      letters[painted].style.opacity = '1';
      if (!reduced) spawn('dot', SIGN_AT.x - 22 + painted * 5.4, SIGN_AT.y - 38, { fill: C.gold, vx: rand(-20, 20), vy: rand(-50, -20), g: 120, life: 0.4, s: 0.3 });
      painted++;
    }
    signWob.step(dt);
    el.signSway.setAttribute('transform', `rotate(${(signWob.x * 0.05 + (reduced ? 0 : wind.x * 2)).toFixed(2)} 0 0)`);

    // the butterfly: wanders the island; follows a resting cursor
    if (reduced) el.fly.style.opacity = '0';
    else {
      const sp = exitAt < 0 && pointer.active && t - pointer.lastMove < 4 ? toStage((pointer.x + 1) * 0.5 * innerWidth, (pointer.y + 1) * 0.5 * innerHeight) : null;
      const near = !!sp;
      if (sp) {
        fly.x.t = clamp(sp.x + 18, -280, 280);
        fly.y.t = clamp(sp.y - 16, -280, 200);
      } else {
        if (t > fly.nextAt) {
          fly.nextAt = t + rand(1.8, 3.4);
          fly.wx = rand(-160, 150);
          fly.wy = rand(-170, 20);
        }
        fly.x.t = fly.wx;
        fly.y.t = fly.wy;
      }
      fly.x.step(dt);
      fly.y.step(dt);
      const flap = Math.abs(Math.sin(t * (near ? 15 : 11)));
      const fx = fly.x.x + Math.sin(t * 2.3) * 6;
      const fy = fly.y.x + Math.sin(t * 3.1) * 8;
      el.fly.setAttribute('transform', `translate(${fx.toFixed(2)} ${fy.toFixed(2)})`);
      el.flyTilt.setAttribute('transform', `rotate(${clamp(fly.x.v * 0.25, -30, 30).toFixed(1)})`);
      el.wingL.setAttribute('transform', `scale(${(0.25 + flap * 0.75).toFixed(3)} 1)`);
      el.wingR.setAttribute('transform', `scale(${(0.25 + flap * 0.75).toFixed(3)} 1)`);
      el.fly.style.opacity = String(clamp(intro.clouds) * (1 - cam.fold) * (cam.zoom > 0 ? 1 - cam.zoom : 1));
    }

    // water drops (each lands on the soil and the plant takes a sip)
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      const u = clamp(d.age / d.dur);
      const x = lerp(d.x0, d.x1, u);
      const y = lerp(d.y0, d.y1, u * u) - Math.sin(u * Math.PI) * d.arc * (1 - u);
      d.el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      if (u >= 1) {
        d.el.remove();
        drops.splice(i, 1);
        if (Math.random() < 0.35) drink.x = Math.min(drink.x, 0.96);
        if (Math.random() < 0.4) spawn('dot', d.x1, d.y1, { fill: C.water, vx: rand(-40, 40), vy: rand(-70, -30), g: 400, life: 0.35, s: 0.5 });
      }
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.el.remove();
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt;
      p.x += (p.vx + (p.flutter ? Math.sin(p.age * p.flutter * 2) * 30 : 0)) * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      const s = p.s < 0.5 ? ease.outBack(clamp(p.age / 0.25)) * (1 - seg(k, 0.7, 1)) : 1;
      p.el.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.r.toFixed(1)}) scale(${s.toFixed(3)})`);
      p.el.setAttribute('opacity', (1 - seg(k, 0.6, 1)).toFixed(3));
    }

    // clouds
    clouds.forEach((c) => {
      c.w ||= c.node.offsetWidth;
      if (!reduced) {
        c.x += c.speed * dt;
        c.speed = lerp(c.speed, Number(c.node.dataset.speed), dt * 0.5);
      }
      if (c.x > innerWidth + 40) c.x = -c.w - 40;
      c.sx.step(dt);
      c.sy.step(dt);
      const spread = (cam.zoom + cam.fold) * c.depth * 900 * (c.x + c.w / 2 > innerWidth / 2 ? 1 : -1);
      c.node.style.transform = `translate(${(c.x + par.x.x * c.depth * 26 + spread).toFixed(1)}px, ${(c.y + par.y.x * c.depth * 10).toFixed(1)}px) scale(${c.sx.x.toFixed(3)}, ${c.sy.x.toFixed(3)})`;
      c.node.style.opacity = String(intro.clouds * (1 - cam.fold));
    });

    // progress vine
    el.vine.style.strokeDashoffset = String(vineLen * (1 - g));
    const tip = el.vine.getPointAtLength(vineLen * g);
    el.vineTip.setAttribute('transform', `translate(${tip.x.toFixed(2)} ${tip.y.toFixed(2)}) scale(${(0.6 + 0.4 * seg(g, 0, 0.1) + (status === 'ready' ? 0.4 : 0)).toFixed(3)})`);
    vineLeaves.forEach((n) => n.classList.toggle('on', g >= Number(n.dataset.vleaf)));

    // exit: the clouds part from the crown
    if (cam.hole > 0) {
      const r = cam.hole;
      const m = `radial-gradient(circle at ${cam.holeX.toFixed(1)}px ${cam.holeY.toFixed(1)}px, transparent ${r.toFixed(1)}px, #000 ${(r + 1.5).toFixed(1)}px)`;
      el.veil.style.maskImage = m;
      el.veil.style.webkitMaskImage = m;
      const grow = 1 + r / 520;
      const fade = 1 - seg(r, maxHole() * 0.72, maxHole());
      puffRing.forEach((p) => {
        const d = r + p.d * grow;
        const x = cam.holeX + Math.cos(p.a) * d;
        const y = cam.holeY + Math.sin(p.a) * d;
        const rr = p.r * grow;
        p.c1.setAttribute('cx', x.toFixed(1));
        p.c1.setAttribute('cy', (y + rr * 0.16).toFixed(1));
        p.c1.setAttribute('r', rr.toFixed(1));
        p.c2.setAttribute('cx', x.toFixed(1));
        p.c2.setAttribute('cy', y.toFixed(1));
        p.c2.setAttribute('r', rr.toFixed(1));
      });
      el.puffs.style.opacity = fade.toFixed(3);
    }
    if (cam.fade < 1) root.style.opacity = cam.fade.toFixed(3);
  }

  const maxHole = () => Math.hypot(Math.max(cam.holeX, innerWidth - cam.holeX), Math.max(cam.holeY, innerHeight - cam.holeY)) + 60;

  function buildPuffs() {
    el.puffs.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
    // every shadow under every puff, so the ring reads as one soft cloud bank
    const shades = document.createElementNS(SVGNS, 'g');
    const whites = document.createElementNS(SVGNS, 'g');
    el.puffs.append(shades, whites);
    const n = 22;
    puffRing = Array.from({ length: n }, (_, i) => {
      const c1 = document.createElementNS(SVGNS, 'circle');
      const c2 = document.createElementNS(SVGNS, 'circle');
      c1.setAttribute('fill', '#f3e7d8');
      c2.setAttribute('fill', '#fff');
      shades.append(c1);
      whites.append(c2);
      // puffs sit just *outside* the hole so the cream edge is always hidden behind cloud
      const r = rand(42, 78);
      return { a: (i / n) * Math.PI * 2 + rand(-0.08, 0.08), r, d: r * rand(0.05, 0.35), c1, c2 };
    });
  }

  /* ── choreography ── */
  function beginExit() {
    exitAt = t;
    el.msg.classList.add('is-leaving');
    if (reduced) {
      opts.onReveal();
      tween({ from: 1, to: 0, dur: 0.3, delay: 0.05, ease: (u) => u, set: (v) => (cam.fade = v), done: finish });
      return;
    }
    // bloom & cheer
    setFace('happy', 3);
    sq.y.x = 0.8;
    sq.x.x = 1.16;
    window.setTimeout(() => hop.kick(-620), 100);
    lsq.y.x = 0.8;
    lsq.x.x = 1.16;
    window.setTimeout(() => lhop.kick(-560), 220);
    bloomS.forEach((s, i) => {
      s.t = 1;
      window.setTimeout(() => s.kick(9), i * 26);
    });
    crown.kick(2.4);
    const top = { x: PLANT_AT.x, y: PLANT_AT.y - PLANT_H - 40 };
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(80, 200);
      spawn(i % 4 === 0 ? 'spark' : 'petal', top.x + Math.cos(a) * 30, top.y + Math.sin(a) * 26, {
        fill: i % 4 === 0 ? C.gold : i % 3 ? C.pink : '#fff',
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        g: 140,
        drag: 1.4,
        vr: rand(-260, 260),
        life: rand(1, 1.6),
        s: i % 4 === 0 ? 0.3 : 1,
        flutter: i % 4 === 0 ? undefined : rand(1.5, 3),
      });
    }

    if (exitMode === 'iris') {
      const sr = el.stage.getBoundingClientRect();
      el.stage.style.transformOrigin = `${innerWidth / 2 - sr.left}px ${innerHeight / 2 - sr.top}px`;
      tween({ from: 0, to: 1, dur: 0.62, delay: 0.5, ease: (u) => u, set: (v) => (cam.fold = v) });
      tween({ from: 1, to: 0, dur: 0.32, delay: 1.0, ease: ease.outCubic, set: (v) => (cam.fade = v), done: finish });
      window.setTimeout(opts.onReveal, 1000);
      return;
    }

    // clouds: push into the crown, part the clouds from there
    const cr = screenOf(el.crown);
    const sr = el.stage.getBoundingClientRect();
    el.stage.style.transformOrigin = `${cr.x - sr.left}px ${cr.y - sr.top}px`;
    cam.holeX = cr.x;
    cam.holeY = cr.y;
    buildPuffs();
    tween({ from: 0, to: 1, dur: 1.15, delay: 0.42, ease: ease.inOutCubic, set: (v) => (cam.zoom = v) });
    tween({ from: 0.01, to: maxHole() + 160, dur: 1.05, delay: 0.62, ease: ease.inOutQuart, set: (v) => (cam.hole = v), done: finish });
    window.setTimeout(opts.onReveal, 800);
  }

  function finish() {
    if (gone) return;
    gone = true;
    opts.onDone();
  }

  /** The scene's entrance: the island floats up, the panda hops on, clouds drift in. */
  function start() {
    if (started) return;
    started = true;
    startedAt = t;
    if (!raf) raf = requestAnimationFrame(frame);
    if (reduced) return;
    tween({ from: 0, to: 1, dur: 0.95, delay: 0, ease: ease.outBack, set: (v) => (intro.island = v) });
    tween({ from: 0, to: 1, dur: 0.9, delay: 0.1, ease: ease.outCubic, set: (v) => (intro.clouds = v) });
    tween({
      from: 0,
      to: 1,
      dur: 0.01,
      delay: 0.42,
      ease: (u) => u,
      set: (v) => {
        if (v < 1 || intro.panda) return;
        intro.panda = 1;
        hop.x = -260;
        hop.v = 0;
      },
    });
  }

  setFace('open');
  raf = requestAnimationFrame(frame);

  return {
    start,
    setProgress(p: number) {
      target = clamp(p);
    },
    setStatus(s: 'loading' | 'ready' | 'error') {
      if (status === s) return;
      status = s;
      if (s === 'ready') {
        growth.k = 190;
        growth.c = 26;
        // safety net in real time: a throttled or background tab must never keep a
        // ready app behind the loader (the choreography itself is ~2s)
        readyTimer = window.setTimeout(() => {
          opts.onReveal();
          finish();
        }, 4000);
      }
      if (s === 'error') {
        setFace('sad');
        pour.phase = 'rest';
      }
    },
    setExit(mode: ExitMode) {
      exitMode = mode;
    },
    /** Skip the scene entirely (it never had to show): fade out quickly. */
    quickExit() {
      if (exitAt >= 0) return;
      exitAt = t;
      opts.onReveal();
      tween({ from: 1, to: 0, dur: reduced ? 0.15 : 0.32, delay: 0, ease: ease.outCubic, set: (v) => (cam.fade = v), done: finish });
      if (!raf) raf = requestAnimationFrame(frame);
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.clearTimeout(readyTimer);
      window.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerdown', onDown);
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
