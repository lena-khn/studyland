/**
 * The hero's cloud window: a cream paper mat with a cloud-shaped opening cut
 * into it, through which you look into StudyLand.
 *
 * It is one fragment shader. The opening is a smooth union of circles (a dome,
 * two shoulders, two wings and a row along the bottom) so it reads as one soft
 * cloud, never as overlapping discs. On top of that:
 *   - the edge breathes: every circle has its own slow pulse, plus a little
 *     noise wobble along the line, so the frame feels hand-cut and alive
 *   - the edge reaches for the pointer: the cursor is one more tiny circle in
 *     the union, so when it nears the edge the cloud stretches out toward it
 *     like dough, and lets go when it leaves
 *   - the mat casts a hard comic shadow into the scene and a soft vignette,
 *     so the world sits *behind* the paper, like a diorama
 *   - the whole mat parallaxes a little against the scene on a spring
 *
 * The hero drives it through `frame`: `open` per circle (0 closed → 1 cut) for
 * the iris entrance, `intro` + `exit` (0 framed → 1+ past the screen edges)
 * for the full-bleed moments. No WebGL → no mat: the scene just shows full-bleed.
 */
import { useEffect, useRef } from 'react';

export const MAT = '#faf8f2';
const MAX = 10;

export interface Circle { x: number; y: number; r: number }

/** The cloud opening, in CSS px for a w × h viewport (y down). */
export function frameLayout(w: number, h: number): Circle[] {
  const cx = w / 2;
  if (w / h < 0.9) {
    // phones and tall tablets: a tall dome with low shoulders
    const R = Math.min(w * 0.6, h * 0.34);
    const cy = h * 0.4;
    return [
      { x: cx, y: cy, r: R },
      { x: cx - w * 0.38, y: cy + R * 0.95, r: w * 0.3 },
      { x: cx + w * 0.38, y: cy + R * 0.95, r: w * 0.3 },
      { x: cx - w * 0.28, y: h * 0.86, r: w * 0.36 },
      { x: cx + w * 0.28, y: h * 0.86, r: w * 0.36 },
      { x: cx, y: h * 0.98, r: w * 0.5 },
    ];
  }
  const R = Math.min(h * 0.5, w * 0.27);
  const cy = h * 0.565;
  // the bottom row must always reach up to the side wings: on near-square screens (R limited by
  // width) a 0.58R row stopped short and left a band of paper across the scene above the buttons
  const baseY = h + R * 0.12;
  const reach = baseY - (cy + R * 0.72) + R * 0.12;
  const base = Array.from({ length: 5 }, (_, i) => ({ x: cx + (i - 2) * R * 1.05, y: baseY, r: Math.max(R * 0.58, reach) }));
  return [
    { x: cx, y: cy, r: R },
    { x: cx - R * 1.13, y: cy + R * 0.33, r: R * 0.64 },
    { x: cx + R * 1.13, y: cy + R * 0.33, r: R * 0.64 },
    { x: cx - R * 1.95, y: cy + R * 0.72, r: R * 0.5 },
    { x: cx + R * 1.95, y: cy + R * 0.72, r: R * 0.5 },
    ...base,
  ];
}

/** Live controls, written by the hero's timelines. */
export const frame = {
  /** per-circle cut amount, 0..1 (the iris entrance staggers these) */
  open: new Array<number>(MAX).fill(1),
  /** full-bleed amount from the entrance: 0 = framed, 1 = every edge just past the viewport */
  intro: 0,
  /** full-bleed amount from scrolling away (added to `intro`) */
  exit: 0,
  /** set while the hero is on screen; the loop sleeps otherwise */
  awake: true,
};

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform vec3 uC[${MAX}];
uniform vec3 uPtr;
uniform vec2 uShift;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

// signed distance to the opening (negative inside), in CSS px
float sdf(vec2 p){
  float d = 1e5;
  for (int i = 0; i < ${MAX}; i++) {
    vec3 c = uC[i];
    if (c.z > 0.5) d = smin(d, length(p - c.xy) - c.z, 70.0);
  }
  // the edge reaches toward the pointer (only when it is close)
  if (uPtr.z > 0.0) d = smin(d, length(p - uPtr.xy) - 6.0, 90.0 * uPtr.z);
  // hand-cut wobble
  d += (noise(p * 0.009 + vec2(uTime * 0.12, -uTime * 0.07)) - 0.5) * 9.0;
  return d;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr - uShift;
  float d = sdf(p);
  // the mat casts a soft shadow down into the scene
  float ds = sdf(p - vec2(0.0, 6.0));
  float aa = 0.9;
  float lineW = 1.2;

  vec3 ink = vec3(0.188, 0.22, 0.196);
  vec3 mat = vec3(0.98, 0.973, 0.949);
  mat += (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.018; // paper tooth

  // inside: soft vignette + soft shadow (premultiplied)
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float vig = (1.0 - smoothstep(0.0, 90.0, -d)) * 0.1;
  float shadow = (1.0 - smoothstep(-2.0, 26.0, -ds)) * 0.12;
  float sa = clamp(vig + shadow, 0.0, 0.4) * inside;
  vec4 col = vec4(ink * sa, sa);

  // the paper itself
  float m = smoothstep(-aa, aa, d);
  col = mix(col, vec4(mat, 1.0), m);

  // ink contour on the paper side of the cut
  float line = smoothstep(-aa, aa, d) * (1.0 - smoothstep(lineW - aa, lineW + aa, d));
  col = mix(col, vec4(ink, 1.0), line * 0.28);

  gl_FragColor = col;
}`;

export function HeroFrame({ reduced, touch }: { reduced: boolean; touch: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) {
      canvas.style.display = 'none';
      return;
    }
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      gl.useProgram(prog);
    } catch {
      canvas.style.display = 'none';
      return;
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = U('uRes');
    const uDpr = U('uDpr');
    const uTime = U('uTime');
    const uC = U('uC');
    const uPtr = U('uPtr');
    const uShift = U('uShift');

    let w = 0;
    let h = 0;
    let dpr = 1;
    let base: Circle[] = [];
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      base = frameLayout(w, h);
    };
    size();
    window.addEventListener('resize', size);

    // pointer: target, plus spring-smoothed position for the parallax shift
    const ptr = { x: w / 2, y: h / 2, on: false, reach: 0 };
    const par = { x: 0, y: 0, vx: 0, vy: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      ptr.on = true;
    };
    const onLeave = () => (ptr.on = false);
    if (!touch && !reduced) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave);
    }

    // until the first frame is drawn the canvas is plain paper, so the scene
    // never flashes uncovered before the iris
    canvas.style.background = MAT;
    let painted = false;
    let lastKey = NaN;
    const data = new Float32Array(MAX * 3);
    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!frame.awake || document.hidden) return;
      const t = (now - t0) / 1000;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;

      // parallax: the mat drifts a little *with* the pointer (the scene drifts against it)
      const tx = ptr.on ? ((ptr.x - w / 2) / w) * 14 : 0;
      const ty = ptr.on ? ((ptr.y - h / 2) / h) * 8 : 0;
      par.vx += (38 * (tx - par.x) - 9 * par.vx) * dt;
      par.vy += (38 * (ty - par.y) - 9 * par.vy) * dt;
      par.x += par.vx * dt;
      par.y += par.vy * dt;

      // how far past the screen each circle must grow for "full bleed"
      const diag = Math.hypot(w, h);
      const grow = Math.max(0, frame.intro + frame.exit);
      for (let i = 0; i < MAX; i++) {
        const c = base[i];
        if (!c) {
          data[i * 3 + 2] = 0;
          continue;
        }
        const breathe = reduced ? 1 : 1 + Math.sin(t * (0.55 + i * 0.07) + i * 1.9) * 0.012;
        const o = Math.max(0, frame.open[i] ?? 1);
        const r = (c.r * breathe + grow * diag * 0.9) * o;
        data[i * 3] = c.x;
        data[i * 3 + 1] = c.y;
        data[i * 3 + 2] = r;
      }

      // the edge only reaches for a pointer that is near it and outside the cut
      let reach = 0;
      if (ptr.on && !reduced && grow < 0.05) {
        let d = 1e5;
        for (let i = 0; i < MAX; i++) {
          if (data[i * 3 + 2] > 0.5) d = Math.min(d, Math.hypot(ptr.x - par.x - data[i * 3], ptr.y - par.y - data[i * 3 + 1]) - data[i * 3 + 2]);
        }
        reach = d > -4 && d < 120 ? 1 - Math.max(0, d) / 120 : 0;
      }
      ptr.reach += (reach - ptr.reach) * Math.min(1, dt * 7);

      // reduced motion: nothing breathes, so only redraw when something changed
      let key = canvas.width * 7 + canvas.height + ptr.reach + par.x + par.y;
      for (let i = 0; i < MAX * 3; i++) key += data[i] * (i + 1);
      if (reduced && painted && key === lastKey) return;
      lastKey = key;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDpr, dpr);
      gl.uniform1f(uTime, reduced ? 0 : t);
      gl.uniform3fv(uC, data);
      gl.uniform3f(uPtr, ptr.x - par.x, ptr.y - par.y, ptr.reach);
      gl.uniform2f(uShift, par.x, par.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!painted) {
        painted = true;
        canvas.style.background = '';
      }
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      // (no loseContext: StrictMode re-runs this effect on the same canvas)
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
    };
  }, [reduced, touch]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
