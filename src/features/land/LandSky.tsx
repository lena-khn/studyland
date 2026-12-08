/**
 * My Land sky: one fragment shader, art-directed per time of day.
 *
 * JS owns the palette (top / horizon colour, sun position and warmth, moon, stars,
 * cloud tint, overcast) and eases every uniform toward the target over ~1.8 s, so a
 * change of time or weather is a slow change of light rather than a cut. The shader
 * draws the gradient, an atmospheric glow around the sun, the moon, twinkling stars and
 * two drifting fbm cloud decks that take the light's colour.
 *
 * Cheap on purpose: rendered at ≤60% of the CSS size (the sky is soft), throttled to
 * ~30 fps, paused while the tab is hidden, and drawn once (no time uniform) under
 * reduced motion or the lightweight setting. Falls back to a CSS gradient without WebGL.
 */
import { useEffect, useRef } from 'react';
import type { DayPhase } from '@/world/daynight';

export type LandWeather = 'clear' | 'rain';

type V3 = [number, number, number];
interface SkyLook {
  top: V3;
  hor: V3;
  sun: [number, number]; // uv, y up
  sunCol: V3;
  sunAmt: number;
  moon: number;
  stars: number;
  cloud: V3;
  cloudAmt: number;
}

const hex = (h: string): V3 => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

/** Desaturated, natural skies (not storybook cyan). */
export const SKY_LOOK: Record<DayPhase, SkyLook> = {
  morning: { top: hex('#9fbfd0'), hor: hex('#f4e2c8'), sun: [0.2, 0.5], sunCol: hex('#ffe3b0'), sunAmt: 0.85, moon: 0, stars: 0, cloud: hex('#fbefe0'), cloudAmt: 0.55 },
  afternoon: { top: hex('#8fb6cb'), hor: hex('#e4ede9'), sun: [0.74, 0.8], sunCol: hex('#fff6dc'), sunAmt: 0.7, moon: 0, stars: 0, cloud: hex('#ffffff'), cloudAmt: 0.6 },
  sunset: { top: hex('#7b8fb4'), hor: hex('#f0b58f'), sun: [0.68, 0.3], sunCol: hex('#ffbf86'), sunAmt: 1, moon: 0, stars: 0.15, cloud: hex('#f6c3a6'), cloudAmt: 0.7 },
  night: { top: hex('#141c33'), hor: hex('#34436a'), sun: [0.5, -0.4], sunCol: hex('#000000'), sunAmt: 0, moon: 1, stars: 1, cloud: hex('#4a5878'), cloudAmt: 0.45 },
};
/** Horizon colour per phase, shared with the illustrated layers for atmospheric haze. */
export const HAZE: Record<DayPhase, string> = { morning: '#f1e3cd', afternoon: '#e2ebe7', sunset: '#efc3a2', night: '#36456a' };

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision mediump float;
uniform vec2 uRes; uniform float uTime;
uniform vec3 uTop, uHor, uSunCol, uCloud;
uniform vec2 uSun; uniform float uSunAmt, uMoon, uStars, uCloudAmt, uRain;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f); return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y; }
float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.02 + vec2(1.7, 9.2); a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;
  vec3 top = mix(uTop, vec3(0.52, 0.57, 0.62), uRain * 0.7);
  vec3 hor = mix(uHor, vec3(0.74, 0.77, 0.78), uRain * 0.7);
  vec3 col = mix(top, hor, pow(1.0 - uv.y, 1.6));
  // sun: soft disc + wide atmospheric glow, dimmed by overcast
  float sunVis = uSunAmt * (1.0 - uRain * 0.85);
  float sd = length((uv - uSun) * vec2(asp, 1.0));
  col = mix(col, uSunCol, smoothstep(0.05, 0.044, sd) * sunVis);
  col += uSunCol * (0.32 * exp(-sd * 4.5) + 0.12 * exp(-sd * 1.4)) * sunVis;
  // moon with a soft halo
  vec2 mp = vec2(0.78, 0.78); vec2 md = (uv - mp) * vec2(asp, 1.0);
  float disc = smoothstep(0.04, 0.035, length(md)) - 0.9 * smoothstep(0.04, 0.034, length(md - vec2(0.017, 0.01)));
  col = mix(col, vec3(0.98, 0.95, 0.86), clamp(disc, 0.0, 1.0) * uMoon * (1.0 - uRain));
  col += vec3(0.5, 0.6, 0.9) * 0.16 * exp(-length(md) * 6.0) * uMoon;
  // stars, each twinkling at its own tempo
  vec2 sg = uv * vec2(asp, 1.0) * 80.0; vec2 id = floor(sg); vec2 f = fract(sg) - 0.5; float h = hash(id);
  float star = step(0.985, h) * smoothstep(0.09, 0.0, length(f - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6));
  col += star * (0.6 + 0.4 * sin(uTime * (1.2 + h * 2.0) + h * 50.0)) * uStars * smoothstep(0.25, 0.6, uv.y) * (1.0 - uRain);
  // two cloud decks drifting at different speeds, lit by the sky
  float n1 = fbm(vec2(uv.x * asp * 1.3 + uTime * 0.006, uv.y * 3.2));
  float n2 = fbm(vec2(uv.x * asp * 2.6 - uTime * 0.004 + 4.0, uv.y * 6.0 + 2.0));
  float deck = smoothstep(0.5 - uRain * 0.2, 0.82, n1) * smoothstep(0.35, 0.8, uv.y);
  float wisp = smoothstep(0.62, 0.9, n2) * smoothstep(0.5, 0.95, uv.y) * 0.5;
  vec3 cl = mix(uCloud, vec3(0.66, 0.69, 0.72), uRain);
  col = mix(col, cl, clamp((deck + wisp) * (uCloudAmt + uRain * 0.4), 0.0, 0.9));
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.01; // grain kills banding
  gl_FragColor = vec4(col, 1.0);
}`;

function makeGL(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return null;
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
  /** Free this program and buffer; the context itself stays alive so the canvas can be reused. */
  const dispose = () => {
    gl.deleteBuffer(buf);
    gl.getAttachedShaders(prog)?.forEach((x) => gl.deleteShader(x));
    gl.deleteProgram(prog);
  };
  return { gl, u, dispose };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function LandSky({ phase, weather, still }: { phase: DayPhase; weather: LandWeather; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef({ look: SKY_LOOK[phase], rain: weather === 'rain' ? 1 : 0 });
  target.current = { look: SKY_LOOK[phase], rain: weather === 'rain' ? 1 : 0 };
  const kick = useRef<() => void>(() => undefined);

  useEffect(() => {
    const canvas = ref.current!;
    let ctx: ReturnType<typeof makeGL> = null;
    try {
      ctx = makeGL(canvas);
    } catch {
      ctx = null;
    }
    const css = () => {
      const l = target.current.look;
      const c = (v: V3) => `rgb(${v.map((x) => Math.round(x * 255)).join(',')})`;
      canvas.style.background = `linear-gradient(${c(l.top)}, ${c(l.hor)})`;
    };
    if (!ctx) {
      css();
      kick.current = css;
      return;
    }
    const { gl, u, dispose } = ctx;
    const U = { res: u('uRes'), time: u('uTime'), top: u('uTop'), hor: u('uHor'), sunCol: u('uSunCol'), cloud: u('uCloud'), sun: u('uSun'), sunAmt: u('uSunAmt'), moon: u('uMoon'), stars: u('uStars'), cloudAmt: u('uCloudAmt'), rain: u('uRain') };
    // current (eased) state
    const cur = JSON.parse(JSON.stringify(target.current.look)) as SkyLook;
    let rain = target.current.rain;
    const size = () => {
      const s = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6;
      canvas.width = Math.max(2, Math.round(canvas.clientWidth * s));
      canvas.height = Math.max(2, Math.round(canvas.clientHeight * s));
      draw(0);
    };
    const t0 = performance.now();
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, still ? 0 : t);
      gl.uniform3fv(U.top, cur.top);
      gl.uniform3fv(U.hor, cur.hor);
      gl.uniform3fv(U.sunCol, cur.sunCol);
      gl.uniform3fv(U.cloud, cur.cloud);
      gl.uniform2fv(U.sun, cur.sun);
      gl.uniform1f(U.sunAmt, cur.sunAmt);
      gl.uniform1f(U.moon, cur.moon);
      gl.uniform1f(U.stars, cur.stars);
      gl.uniform1f(U.cloudAmt, cur.cloudAmt);
      gl.uniform1f(U.rain, rain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    /** Ease every uniform toward the target; returns how far there is left to go. */
    const ease = (k: number) => {
      const T = target.current.look;
      let d = 0;
      const v3 = (a: V3, b: V3) => a.forEach((x, i) => ((a[i] = lerp(x, b[i], k)), (d += Math.abs(b[i] - a[i]))));
      v3(cur.top, T.top);
      v3(cur.hor, T.hor);
      v3(cur.sunCol, T.sunCol);
      v3(cur.cloud, T.cloud);
      cur.sun = [lerp(cur.sun[0], T.sun[0], k), lerp(cur.sun[1], T.sun[1], k)];
      for (const key of ['sunAmt', 'moon', 'stars', 'cloudAmt'] as const) {
        cur[key] = lerp(cur[key], T[key], k);
        d += Math.abs(T[key] - cur[key]);
      }
      d += Math.abs(T.sun[1] - cur.sun[1]);
      rain = lerp(rain, target.current.rain, k);
      d += Math.abs(target.current.rain - rain);
      return d;
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - last < 33) return; // ~30 fps is plenty for a sky
      last = now;
      const left = ease(still ? 1 : 0.035);
      draw((now - t0) / 1000);
      if (still && left < 0.001) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      // never loseContext() here: React may re-run this effect on the same canvas (StrictMode,
      // the still toggle) and would get the dead context back. The browser frees it with the canvas.
      dispose();
    };
  }, [still]);

  useEffect(() => kick.current(), [phase, weather]);

  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}
