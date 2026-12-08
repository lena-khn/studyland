/**
 * WebGL sky + cloud veil.
 *
 * The page is one continuous world, so there is one sky behind every scene.
 * It is a single fragment shader with real light transport cues instead of a
 * dark overlay: the gradient, sun height and colour, sun glow, moon, stars and
 * high cirrus all respond to one `phase` uniform (0 day → 0.5 golden hour →
 * 1 night). Scroll timelines write `sky.phase`; the render loop reads it.
 *
 * The second canvas ("veil") sits *over* the page and draws thick puffy fbm
 * clouds for the hero → chapter one flight through the clouds: a shader-based
 * transition driven by `sky.veil` (0 → 1 → 0).
 *
 * No library: ~150 lines of raw WebGL is lighter than OGL for two quads.
 */
import { useEffect, useRef } from 'react';

/**
 * `sun` lets a scene borrow the sun: [x, y, weight] in uv space (y up). The
 * hero parks it right behind the panda's sunburst; weight 0 hands it back to
 * the time-of-day arc.
 */
export const sky = { phase: 0, veil: 0, dirty: true, sun: [0.5, 0.55, 0] as [number, number, number] };

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uPhase;
uniform float uVeil;
uniform float uMode;
uniform vec3 uSun;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;

  if (uMode < 0.5) {
    float p = uPhase;
    float gold = smoothstep(0.08, 0.5, p);
    float night = smoothstep(0.5, 0.95, p);

    // vivid storybook blues, warm golden hour, deep indigo night
    vec3 dayTop = vec3(0.16, 0.56, 0.93), dayHor = vec3(0.66, 0.88, 0.99);
    vec3 golTop = vec3(0.36, 0.47, 0.84), golHor = vec3(1.0, 0.71, 0.47);
    vec3 nTop = vec3(0.04, 0.07, 0.2),    nHor = vec3(0.19, 0.25, 0.5);
    vec3 top = mix(mix(dayTop, golTop, gold), nTop, night);
    vec3 hor = mix(mix(dayHor, golHor, gold), nHor, night);
    float g = pow(1.0 - uv.y, 1.7);
    vec3 col = mix(top, hor, g);

    // sun: sinks and warms through golden hour
    vec2 sunPos = mix(vec2(0.76, mix(0.84, 0.06, smoothstep(0.0, 0.78, p))), uSun.xy, uSun.z);
    float sd = length((uv - sunPos) * vec2(asp, 1.0));
    vec3 sunC = mix(vec3(1.0, 0.94, 0.62), vec3(1.0, 0.55, 0.3), gold);
    float sunVis = 1.0 - night;
    col = mix(col, sunC, smoothstep(0.068, 0.062, sd) * sunVis);
    col += sunC * 0.42 * exp(-sd * 5.0) * sunVis;
    col += vec3(1.0, 0.5, 0.3) * 0.25 * gold * (1.0 - night) * exp(-abs(uv.y - sunPos.y) * 6.0); // horizon band

    // moon rises with the night
    vec2 moonPos = vec2(0.22, mix(-0.15, 0.8, smoothstep(0.62, 1.0, p)));
    vec2 md = (uv - moonPos) * vec2(asp, 1.0);
    float disc = smoothstep(0.052, 0.046, length(md));
    float bite = smoothstep(0.05, 0.044, length(md - vec2(0.024, 0.014)));
    col = mix(col, vec3(1.0, 0.97, 0.85), clamp(disc - bite * 0.92, 0.0, 1.0) * night);
    col += vec3(0.55, 0.65, 1.0) * 0.2 * exp(-length(md) * 7.0) * night;

    // stars, each with its own twinkle
    vec2 sg = uv * vec2(asp, 1.0) * 70.0;
    vec2 id = floor(sg);
    vec2 f = fract(sg) - 0.5;
    float h = hash(id);
    vec2 off = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6;
    float star = step(0.982, h) * smoothstep(0.1, 0.0, length(f - off));
    star *= 0.55 + 0.45 * sin(uTime * (1.5 + h * 2.0) + h * 60.0);
    col += star * smoothstep(0.7, 1.0, p) * smoothstep(0.12, 0.45, uv.y);

    // high cirrus: lit white by day, peach at golden hour, faint blue at night
    float n = fbm(vec2(uv.x * asp * 1.6 + uTime * 0.008, uv.y * 5.0));
    vec3 cirrus = mix(mix(vec3(1.0), vec3(1.0, 0.78, 0.66), gold), vec3(0.32, 0.38, 0.62), night);
    col = mix(col, cirrus, smoothstep(0.56, 0.86, n) * 0.38 * smoothstep(0.42, 0.95, uv.y));

    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012; // grain, kills banding
    gl_FragColor = vec4(col, 1.0);
  } else {
    // veil: billowing cumulus that thickens then parts
    float v = uVeil;
    vec2 q = vec2(uv.x * asp, uv.y) * 1.8;
    float n = fbm(q + vec2(uTime * 0.04, -v * 1.6));
    n += 0.18 * fbm(q * 3.0 - vec2(0.0, uTime * 0.05));
    float edge = 1.05 - v * 1.15;
    float m = smoothstep(edge, edge + 0.07, n + (1.0 - uv.y) * 0.25 * v);
    float lit = smoothstep(edge, edge + 0.45, n);
    vec3 c = mix(vec3(0.8, 0.89, 0.97), vec3(1.0), lit);
    gl_FragColor = vec4(c * m, m);
  }
}`;

function makeGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  return { gl, uRes: u('uRes'), uTime: u('uTime'), uPhase: u('uPhase'), uVeil: u('uVeil'), uMode: u('uMode'), uSun: u('uSun') };
}

/** CSS fallback when WebGL is unavailable. */
function cssSky(phase: number) {
  if (phase < 0.3) return 'linear-gradient(#2a8fed, #a8e0fc)';
  if (phase < 0.7) return 'linear-gradient(#5c78d6, #ffb578)';
  return 'linear-gradient(#0a1233, #303f80)';
}

export function SkyCanvas({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const veil = veilRef.current!;
    let ctx: ReturnType<typeof makeGL> = null;
    let vctx: ReturnType<typeof makeGL> = null;
    try {
      ctx = makeGL(canvas);
      vctx = makeGL(veil);
    } catch {
      ctx = null;
    }
    if (!ctx) {
      canvas.style.background = cssSky(0);
    }
    let raf = 0;
    let lastPhase = -1;
    let lastSun = '';
    const size = () => {
      // the sky is soft: render below device resolution, the GPU thanks us
      const s = Math.min(window.devicePixelRatio || 1, 1) * 0.75;
      for (const c of [canvas, veil]) {
        c.width = Math.round(window.innerWidth * s);
        c.height = Math.round(window.innerHeight * s);
      }
      sky.dirty = true;
    };
    size();
    window.addEventListener('resize', size);
    const t0 = performance.now();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      const t = (performance.now() - t0) / 1000;
      if (!ctx) {
        if (Math.abs(sky.phase - lastPhase) > 0.02) {
          canvas.style.background = cssSky(sky.phase);
          lastPhase = sky.phase;
        }
        return;
      }
      const sunKey = sky.sun.join();
      if (!reduced || sky.dirty || sky.phase !== lastPhase || sunKey !== lastSun) {
        lastSun = sunKey;
        const { gl } = ctx;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(ctx.uRes, canvas.width, canvas.height);
        gl.uniform1f(ctx.uTime, reduced ? 0 : t);
        gl.uniform1f(ctx.uPhase, sky.phase);
        gl.uniform1f(ctx.uMode, 0);
        gl.uniform3f(ctx.uSun, sky.sun[0], sky.sun[1], sky.sun[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        lastPhase = sky.phase;
        sky.dirty = false;
      }
      if (vctx) {
        const on = sky.veil > 0.002;
        veil.style.display = on ? 'block' : 'none';
        if (on) {
          const { gl } = vctx;
          gl.viewport(0, 0, veil.width, veil.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform2f(vctx.uRes, veil.width, veil.height);
          gl.uniform1f(vctx.uTime, t);
          gl.uniform1f(vctx.uVeil, sky.veil);
          gl.uniform1f(vctx.uMode, 1);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
    };
  }, [reduced]);
  return (
    <>
      <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />
      <canvas ref={veilRef} aria-hidden className="pointer-events-none fixed inset-0 z-30 hidden h-full w-full" />
    </>
  );
}
