/**
 * Time-of-day lighting for the town, drawn in world space above the scenery.
 *
 * The scenery itself gets a gentle colour grade per phase (index.css), and
 * this layer adds the light *sources* that make each phase feel designed rather
 * than dimmed: warm pools under streetlights, light spilling from windows,
 * the lighthouse sweeping the sea, moonlight on the water and fireflies at
 * night; mist and birds in the morning; a golden glint on the sea at sunset.
 * Light uses `mix-blend-mode: screen` so it brightens what's underneath.
 */
import { memo } from 'react';
import { iso } from '@/engine/iso';
import { CREEK_X, PLOTS, PLOT_SIZE, SEA_Y, TOWN_W } from '@/game/town';
import type { DayPhase } from '@/world/daynight';
import { BEACH, BUILDINGS, PARK, STREET_LIGHTS, buildingBounds } from './layout';

const screen = { mixBlendMode: 'screen' as const };

function Defs() {
  return (
    <defs>
      <radialGradient id="tl-lamp">
        <stop offset="0%" stopColor="#ffd98a" stopOpacity={0.85} />
        <stop offset="45%" stopColor="#ffb867" stopOpacity={0.35} />
        <stop offset="100%" stopColor="#ff9f5a" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="tl-window">
        <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.75} />
        <stop offset="60%" stopColor="#ffb35c" stopOpacity={0.22} />
        <stop offset="100%" stopColor="#ff9a4d" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="tl-moon">
        <stop offset="0%" stopColor="#dfe8ff" stopOpacity={0.6} />
        <stop offset="100%" stopColor="#9fb6e0" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="tl-sun">
        <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.7} />
        <stop offset="100%" stopColor="#ff8f6b" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="tl-mist">
        <stop offset="0%" stopColor="#ffffff" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="tl-beam" x1="0" x2="1">
        <stop offset="0%" stopColor="#fff4c2" stopOpacity={0.7} />
        <stop offset="100%" stopColor="#fff4c2" stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

/** Lamp heads and the warm pool of light each one throws on the ground. */
function LampLight({ strength }: { strength: number }) {
  return (
    <g style={screen} opacity={strength}>
      {STREET_LIGHTS.map(([x, y], i) => {
        const [gx, gy] = iso(x, y, 0);
        const [hx, hy] = iso(x, y, 44);
        return (
          <g key={i}>
            <ellipse cx={gx} cy={gy} rx={58} ry={29} fill="url(#tl-lamp)" />
            <circle cx={hx} cy={hy} r={16} fill="url(#tl-lamp)" className="anim-glow" style={{ animationDelay: `${(i % 5) * -0.7}s` }} />
          </g>
        );
      })}
    </g>
  );
}

/** Light spilling out of windows and doors onto the ground in front. */
function WindowLight({ homes }: { homes: number[] }) {
  return (
    <g style={screen}>
      {BUILDINGS.map((b) => {
        const r = buildingBounds(b);
        const [fx, fy] = iso(b.x + b.w / 2, b.y + b.d, b.h * 0.42);
        const [gx, gy] = iso(b.x + b.w / 2, r.y1 + 0.3, 0);
        return (
          <g key={b.id}>
            <ellipse cx={fx} cy={fy} rx={b.w * 15} ry={b.h * 0.32} fill="url(#tl-window)" opacity={0.75} />
            <ellipse cx={gx} cy={gy} rx={b.w * 16} ry={b.w * 6} fill="url(#tl-window)" opacity={0.6} />
          </g>
        );
      })}
      {homes.map((id) => {
        const p = PLOTS.find((q) => q.id === id);
        if (!p) return null;
        const [fx, fy] = iso(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE - 1, 26);
        const [gx, gy] = iso(p.x + PLOT_SIZE / 2, p.y + PLOT_SIZE - 0.5, 0);
        return (
          <g key={id}>
            <ellipse cx={fx} cy={fy} rx={34} ry={22} fill="url(#tl-window)" opacity={0.7} />
            <ellipse cx={gx} cy={gy} rx={36} ry={14} fill="url(#tl-window)" opacity={0.5} />
          </g>
        );
      })}
    </g>
  );
}

function LighthouseBeam() {
  const [x, y] = iso(BEACH.lighthouse.x, BEACH.lighthouse.y, 60);
  return (
    <g style={screen} transform={`translate(${x} ${y})`}>
      <g className="tl-beam">
        <path d="M0 0 L-420 -40 L-420 40Z" fill="url(#tl-beam)" transform="scale(-1 1)" opacity={0.55} />
      </g>
      <circle r={18} fill="url(#tl-lamp)" />
    </g>
  );
}

/** Moonlight path across the sea. */
function MoonOnSea() {
  const [x, y] = iso(TOWN_W * 0.55, SEA_Y + 1.5, -5);
  return (
    <g style={screen}>
      <ellipse cx={x} cy={y} rx={240} ry={40} fill="url(#tl-moon)" />
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={x - 60 + ((i * 37) % 120)} y={y - 18 + i * 5} width={22 + (i % 3) * 10} height={2} rx={1} fill="#eef3ff" opacity={0.7} className="anim-shimmer" style={{ animationDelay: `${i * -0.5}s` }} />
      ))}
    </g>
  );
}

function SunOnSea() {
  const [x, y] = iso(TOWN_W * 0.35, SEA_Y + 1.5, -5);
  return (
    <g style={screen}>
      <ellipse cx={x} cy={y} rx={260} ry={46} fill="url(#tl-sun)" />
      {Array.from({ length: 7 }).map((_, i) => (
        <rect key={i} x={x - 70 + ((i * 41) % 140)} y={y - 16 + i * 5} width={26 + (i % 3) * 12} height={2.4} rx={1.2} fill="#ffe3a3" opacity={0.75} className="anim-shimmer" style={{ animationDelay: `${i * -0.6}s` }} />
      ))}
    </g>
  );
}

/** Fireflies drifting over the park, pond and creek banks. */
function Fireflies() {
  const spots: Array<[number, number]> = [
    [PARK.pond.x + 1, PARK.pond.y - 0.4], [PARK.pond.x + 4, PARK.pond.y + 3.6], [PARK.gazebo.x + 2, PARK.gazebo.y + 0.5],
    [PARK.playground.x + 1, PARK.playground.y - 0.5], [CREEK_X - 0.6, 5], [CREEK_X - 0.6, 15], [CREEK_X + 2.6, 22],
    [CREEK_X + 2.6, 12], [17, 18], [3, 13], [8, 24], [33, 24], [30, 7.5], [5, 2],
  ];
  return (
    <g pointerEvents="none">
      {spots.flatMap(([x, y], i) =>
        [0, 1].map((k) => {
          const [sx, sy] = iso(x + k * 0.7, y + k * 0.4, 14 + k * 8);
          return (
            <g key={`${i}-${k}`} transform={`translate(${sx} ${sy})`}>
              <g className="w-firefly" style={{ animationDelay: `${((i + k * 3) % 7) * -0.9}s`, animationDuration: `${5 + ((i + k) % 4)}s` }}>
                <circle r={6} fill="#fff2a6" opacity={0.25} />
                <circle r={1.8} fill="#fffbd6" />
              </g>
            </g>
          );
        }),
      )}
    </g>
  );
}

function MorningMist() {
  const spots: Array<[number, number, number]> = [
    [CREEK_X + 1, 6, 1], [CREEK_X + 1, 18, 1.2], [PARK.pond.x + 2.5, PARK.pond.y + 1.7, 1.4], [10, SEA_Y - 0.5, 2], [30, SEA_Y - 0.4, 2],
  ];
  return (
    <g pointerEvents="none" opacity={0.75}>
      {spots.map(([x, y, s], i) => {
        const [sx, sy] = iso(x, y, 8);
        return (
          <g key={i} transform={`translate(${sx} ${sy})`}>
            <ellipse rx={90 * s} ry={22 * s} fill="url(#tl-mist)" className="tl-mist" style={{ animationDelay: `${i * -4}s` }} />
          </g>
        );
      })}
    </g>
  );
}

/** Little flocks crossing the sky over town. */
function Birds({ count = 2 }: { count?: number }) {
  return (
    <g pointerEvents="none">
      {Array.from({ length: count }).map((_, f) => {
        const [sx, sy] = iso(4 + f * 9, 2 + f * 6, 220 + f * 30);
        return (
          <g key={f} transform={`translate(${sx} ${sy})`}>
            <g className="tl-flock" style={{ animationDelay: `${f * -17}s`, animationDuration: `${46 + f * 9}s` }}>
              {[0, 1, 2].map((b) => (
                <g key={b} transform={`translate(${b * 16 - (b === 1 ? 6 : 0)} ${b === 1 ? -8 : b * 3})`}>
                  <path d="M-6 0 q3 -4 6 0 q3 -4 6 0" stroke="#5b6b7a" strokeWidth={1.6} fill="none" strokeLinecap="round" className="anim-flap" style={{ animationDelay: `${b * -0.15}s` }} />
                </g>
              ))}
            </g>
          </g>
        );
      })}
    </g>
  );
}

const LIGHT_CSS = `
.tl-beam { animation: tl-sweep 9s ease-in-out infinite; transform-origin: 0 0; }
@keyframes tl-sweep { 0%, 100% { transform: rotate(-24deg); } 50% { transform: rotate(18deg); } }
.tl-mist { animation: tl-mist 16s ease-in-out infinite; }
@keyframes tl-mist { 0%, 100% { transform: translateX(-18px); opacity: .7; } 50% { transform: translateX(22px); opacity: 1; } }
.tl-flock { animation: tl-flock 50s linear infinite; }
@keyframes tl-flock { from { transform: translate(-300px, 60px); } to { transform: translate(1900px, -120px); } }
@media (prefers-reduced-motion: reduce) { .tl-beam, .tl-mist, .tl-flock { animation: none !important; } }
`;

/** Lighting for the current phase. `homes` are plot ids with a lived-in house. */
export const TownLighting = memo(function TownLighting({ phase, homes }: { phase: DayPhase; homes: number[] }) {
  return (
    <g pointerEvents="none" aria-hidden>
      <style>{LIGHT_CSS}</style>
      <Defs />
      {phase === 'night' && (
        <>
          <MoonOnSea />
          <WindowLight homes={homes} />
          <LampLight strength={1} />
          <LighthouseBeam />
          <Fireflies />
        </>
      )}
      {phase === 'sunset' && (
        <>
          <SunOnSea />
          <LampLight strength={0.45} />
          <Birds count={1} />
        </>
      )}
      {phase === 'morning' && (
        <>
          <MorningMist />
          <Birds count={3} />
        </>
      )}
      {phase === 'afternoon' && <Birds count={1} />}
    </g>
  );
});
