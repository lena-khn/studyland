/**
 * StudyLand's first-load screen: a tiny short film on a floating island.
 *
 * The page opens on the same cream and sun as index.html's pre-JS frame (so
 * the hand-off is invisible). If the app turns out to be ready almost at once,
 * that frame simply fades away: no forced waiting. Otherwise the island floats
 * up, the panda hops on with its watering can, and the seed grows into a
 * blossoming tree in step with *real* boot progress (see ./boot.ts). Beside it
 * the llama carries planks across and builds the StudyLand signpost, one piece
 * per real milestone, and the name is painted on as the last part loads. A
 * butterfly drifts about and follows a resting cursor. Clicking things does
 * things: the panda hops (and sometimes puts on sunglasses), the llama hops and
 * sends a heart, the sign wobbles, the tree shakes off a leaf, clouds squish,
 * and tapping the grass plants a flower.
 *
 * When everything is ready the tree blooms, the panda cheers, and the camera
 * either pushes through the crown as the clouds part (app routes), or the
 * island folds into the centre where the landing hero's window opens (`iris`).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createEngine, type Engine, type ExitMode } from './engine';
import { Butterfly, CloudSvg, Flower, FLOWERS, Island, LlamaBuilder, PandaGardener, Plant, Signpost, C } from './art';
import { markRevealed, onBoot } from './boot';
import { useSettings } from '@/stores/settings';
import './loading.css';

/**
 * The film is for a first visit. After that, anything under about a second just fades the first frame away,
 * and a page that turns out to be ready never waits for the ending.
 */
const SEEN_KEY = 'sl-film-seen';
const seenBefore = (() => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
})();
const SHOW_AFTER = seenBefore ? 900 : 220; // ms after mount

const LINES = ['Growing your little world', 'Planting a little happiness', 'Preparing your adventure', 'Getting your world ready', 'Opening the doors to StudyLand'];

/** First line by destination, so the wait already speaks about where you're going. */
export function firstLine(path: string) {
  if (path === '/') return 'Opening the doors to StudyLand';
  if (path.startsWith('/app/town')) return 'Lighting up the town';
  if (path.startsWith('/app/focus')) return 'Clearing your desk';
  if (path.startsWith('/app/study') || path.startsWith('/join')) return 'Finding your study friends';
  if (path.startsWith('/app')) return 'Growing your little world';
  return LINES[0];
}

const CLOUDS = [
  { x: 0.06, y: 0.14, w: 190, speed: 7, depth: 0.45, front: false },
  { x: 0.64, y: 0.08, w: 250, speed: 5, depth: 0.55, front: false },
  { x: 0.84, y: 0.4, w: 150, speed: 9, depth: 0.35, front: false },
  { x: -0.06, y: 0.74, w: 400, speed: 11, depth: 1.25, front: true },
  { x: 0.7, y: 0.8, w: 460, speed: 9, depth: 1.45, front: true },
];

const VINE = 'M4 16 C30 4 56 26 90 15 S146 5 176 15';
const VINE_LEAVES = [0.18, 0.38, 0.58, 0.78];

function reducedNow() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || useSettings.getState().reducedMotion || document.documentElement.classList.contains('reduce-motion');
}

function Line({ text }: { text: string }) {
  return (
    <span className="wl-line" aria-hidden>
      {[...`${text}…`].map((ch, i) => (
        <span key={i} style={{ ['--i' as string]: i, ['--r' as string]: ((i % 3) - 1) * 10 }}>
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </span>
  );
}

export function WorldLoader({ exit, first, onDone }: { exit: ExitMode; first: string; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState(first);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [slow, setSlow] = useState(false);
  const [pct, setPct] = useState(0);
  const [cloudY] = useState(() => CLOUDS.map((c) => c.y * window.innerHeight));
  const [breath] = useState(() => `-${Math.round(performance.now() % 4000)}ms`);

  // take over from index.html's first frame (identical pixels), build the engine
  useLayoutEffect(() => {
    document.getElementById('boot')?.remove();
    const e = createEngine(root.current!, {
      reduced: reducedNow,
      onReveal: markRevealed,
      onDone,
    });
    e.setExit(exit);
    engine.current = e;
    return () => e.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // follow the real boot
  useEffect(() => {
    let showTimer = 0;
    let decided = false;
    const off = onBoot((s) => {
      const e = engine.current!;
      e.setProgress(s.progress);
      setPct(Math.round(s.progress * 100));
      setSlow(s.slow);
      setStatus(s.status);
      e.setStatus(s.status);
      if (!decided && s.status === 'ready') {
        decided = true;
        window.clearTimeout(showTimer);
        e.quickExit();
      } else if (s.status === 'ready' && (seenBefore || exit === 'clouds')) e.quickExit();
      if (s.status === 'ready') {
        try {
          localStorage.setItem(SEEN_KEY, '1');
        } catch {
          /* private mode: the film simply plays again */
        }
      }
    });
    showTimer = window.setTimeout(() => {
      if (decided) return;
      decided = true;
      setShown(true);
      engine.current!.start();
    }, SHOW_AFTER);
    return () => {
      off();
      window.clearTimeout(showTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a new line now and then, only while we are genuinely still waiting
  useEffect(() => {
    if (!shown || status !== 'loading') return;
    const id = window.setInterval(() => {
      setLine((l) => {
        const pool = LINES.filter((x) => x !== l);
        return pool[Math.floor(Math.random() * pool.length)];
      });
    }, 3400);
    return () => window.clearInterval(id);
  }, [shown, status]);

  return (
    <div ref={root} className="wl-root" data-shown={shown || undefined}>
      <div data-k="veil" className="wl-veil">
        <div className="wl-bg" />
        {CLOUDS.filter((c) => !c.front).map((c) => {
          const i = CLOUDS.indexOf(c);
          return <Cloud key={i} i={i} c={c} y={cloudY[i]} />;
        })}
        <div data-k="stage" className="wl-stage">
          <div data-k="sun" className="wl-sun">
            <div className="wl-sun-disc" style={{ animationDelay: breath }} />
          </div>
          <svg data-k="scene" className="wl-scene" viewBox="-300 -300 600 600" aria-hidden>
            <g data-k="world" style={{ opacity: 0 }}>
              <Island />
              <g data-k="flowers">
                {FLOWERS.map((f, i) => (
                  <Flower key={i} i={i} c={f.c} s={f.s} />
                ))}
              </g>
              <Plant />
              <Signpost />
              <PandaGardener />
              <LlamaBuilder />
              <g data-k="fx" />
            </g>
            <Butterfly />
          </svg>
          <div data-k="msg" className="wl-msg">
            {status === 'error' ? (
              <div className="wl-error" role="alert">
                <span className="wl-line">
                  <span>The path got a little muddy</span>
                </span>
                <span className="wl-sub">Part of StudyLand couldn’t load. Check your connection and try again.</span>
                <button type="button" className="wl-btn" onClick={() => location.reload()}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                <Line key={line} text={line} />
                <span className="sr-only">Loading StudyLand</span>
                <svg className="wl-vine" viewBox="0 0 180 30" role="progressbar" aria-label="Loading StudyLand" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <path d={VINE} className="wl-vine-track" />
                  <path data-k="vine" d={VINE} className="wl-vine-fill" style={{ strokeDasharray: 400 }} />
                  {VINE_LEAVES.map((f, i) => (
                    <g key={f} data-vleaf-at={f}>
                      <g data-vleaf={f} className="wl-vleaf">
                        <path d="M0 0 C3 -5 9 -6 13 -2 C9 2 3 2 0 0Z" fill={i % 2 ? C.leafLight : C.leaf} transform={`rotate(${i % 2 ? 150 : -30})`} />
                      </g>
                    </g>
                  ))}
                  <g data-k="vineTip">
                    <circle r={4.2} fill={C.pink} />
                    <circle r={1.8} fill={C.gold} />
                  </g>
                </svg>
                {slow && <span className="wl-sub">Still growing. Your connection seems a little slow.</span>}
              </>
            )}
          </div>
        </div>
        {CLOUDS.filter((c) => c.front).map((c) => {
          const i = CLOUDS.indexOf(c);
          return <Cloud key={i} i={i} c={c} y={cloudY[i]} />;
        })}
      </div>
      <svg data-k="puffs" className="wl-puffs" aria-hidden />
    </div>
  );
}

function Cloud({ i, c, y }: { i: number; c: (typeof CLOUDS)[number]; y: number }) {
  return (
    <div
      data-cloud
      data-hit="cloud"
      data-i={i}
      data-x={c.x}
      data-y={y}
      data-speed={c.speed}
      data-depth={c.depth}
      className="wl-cloud"
      style={{ width: `clamp(${Math.round(c.w * 0.5)}px, ${(c.w / 13).toFixed(1)}vw, ${c.w}px)`, opacity: 0 }}
    >
      <CloudSvg />
    </div>
  );
}
