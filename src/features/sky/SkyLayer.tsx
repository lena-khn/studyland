/** What's in the air for a chosen sky: rain, snow, mist, petals, leaves, pollen or shooting stars. */
import { Rain } from '@/features/land/LandWorld';
import type { Particle, Sky } from './sky';
import './sky.css';

const SHAPES: Partial<Record<Particle, { n: number; size: [number, number]; secs: [number, number] }>> = {
  snow: { n: 70, size: [4, 9], secs: [9, 17] },
  petals: { n: 34, size: [9, 14], secs: [10, 18] },
  leaves: { n: 26, size: [12, 18], secs: [9, 16] },
  pollen: { n: 30, size: [3, 6], secs: [11, 20] },
};
const LEAF = ['#c8743c', '#d99a45', '#b3563a', '#c9a24c'];

function Bit({ air, i }: { air: Particle; i: number }) {
  if (air === 'snow') return <span className="block h-full w-full rounded-full bg-white" style={{ opacity: 0.65 + (i % 4) * 0.1 }} />;
  if (air === 'pollen') return <span className="block h-full w-full rounded-full bg-[#fff0b8] shadow-[0_0_6px_2px_rgba(255,236,170,.55)]" />;
  if (air === 'petals')
    return (
      <svg viewBox="0 0 12 12">
        <path d="M6 .8C9 2.6 10.6 5.8 6 11.2 1.4 5.8 3 2.6 6 .8Z" fill={i % 3 ? '#f6c9d6' : '#fbe1e8'} stroke="#c98a9b" strokeWidth=".7" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16">
      <path d="M2 14C1.6 7 5.8 2 14 2c.4 8-4.6 12.4-12 12Z" fill={LEAF[i % 4]} stroke="#6e3d22" strokeWidth="1" />
      <path d="M3 13 11 5" stroke="#6e3d22" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  );
}

/** `box`: the sky fills a small picture rather than the whole screen. */
export function SkyLayer({ sky, still, box = false }: { sky: Sky; still: boolean; box?: boolean }) {
  const wash = sky.wash && !box && <div aria-hidden className="pointer-events-none absolute inset-0 opacity-50 mix-blend-soft-light" style={{ background: sky.wash }} />;
  // reduced motion and lightweight worlds keep the colour of the sky, and leave the air still
  if (still) return <>{wash}</>;
  const shape = SHAPES[sky.air];
  const n = shape ? Math.round(box ? shape.n / 4 : shape.n) : 0;
  return (
    <span aria-hidden className={box ? 'sky-box pointer-events-none absolute inset-0' : 'pointer-events-none absolute inset-0'}>
      {wash}
      {sky.air === 'rain' && <Rain />}
      {sky.air === 'mist' && (
        <span className="absolute inset-0 overflow-hidden">
          <span className="sky-mist" />
          <span className="sky-mist sky-mist-2" />
        </span>
      )}
      {sky.air === 'stars' && (
        <span className="absolute inset-0 overflow-hidden">
          {Array.from({ length: box ? 3 : 6 }, (_, i) => (
            <span key={i} className="sky-star" style={{ left: `${20 + ((i * 29) % 75)}%`, top: `${(i * 13) % 34}%`, animationDelay: `${i * 2.3}s`, animationDuration: `${12 + (i % 3)}s` }} />
          ))}
        </span>
      )}
      {shape && (
        <span className="absolute inset-0 overflow-hidden">
          {Array.from({ length: n }, (_, i) => {
            const s = (shape.size[0] + ((i * 7) % 10) * ((shape.size[1] - shape.size[0]) / 9)) * (box ? 0.7 : 1);
            const d = shape.secs[0] + ((i * 11) % 10) * ((shape.secs[1] - shape.secs[0]) / 9);
            return (
              <span key={i} className={sky.air === 'pollen' ? 'sky-rise' : 'sky-fall'} style={{ left: `${(i * 37) % 104}%`, width: s, height: s, animationDuration: `${d}s`, animationDelay: `${(-((i * 53) % 100) / 100) * d}s` }}>
                <span className="sky-sway block h-full w-full" style={{ animationDuration: `${2.6 + (i % 5) * 0.5}s`, animationDelay: `${-(i % 7) * 0.4}s` }}>
                  <Bit air={sky.air} i={i} />
                </span>
              </span>
            );
          })}
        </span>
      )}
    </span>
  );
}
