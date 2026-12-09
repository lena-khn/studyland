/**
 * "Try one right now": a real focus timer on the landing page, so a visitor can
 * feel the calm before signing up. It runs entirely in the browser, earns
 * nothing and saves nothing. Timestamps, not ticks, so a background tab stays
 * accurate; the tab title shows the countdown; a soft chime marks the end.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CritterArt } from '@/assets/critters';

const PRESETS = [15, 25, 50];
const R = 118;
const CIRC = 2 * Math.PI * R;

function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [784, 1046.5, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.22;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.7);
    });
    window.setTimeout(() => ctx.close(), 2600);
  } catch {
    /* no audio: the visual finish is enough */
  }
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function ChapterTimer({ start }: { start: string }) {
  const [min, setMin] = useState(25);
  const [state, setState] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [left, setLeft] = useState(25 * 60_000);
  const endAt = useRef(0);
  const title = useRef(typeof document !== 'undefined' ? document.title : '');

  useEffect(() => {
    if (state !== 'running') return;
    const tick = () => {
      const l = endAt.current - Date.now();
      setLeft(l);
      document.title = `${fmt(l)} · focusing · StudyLand`;
      if (l <= 0) {
        setState('done');
        document.title = title.current;
        chime();
      }
    };
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [state]);
  useEffect(() => () => void (document.title = title.current), []);

  const total = min * 60_000;
  const pct = state === 'idle' ? 0 : 1 - Math.max(0, left) / total;
  const pick = (m: number) => {
    setMin(m);
    setLeft(m * 60_000);
    setState('idle');
    document.title = title.current;
  };
  const go = () => {
    endAt.current = Date.now() + (state === 'paused' ? left : total);
    setState('running');
  };
  const pause = () => {
    setLeft(endAt.current - Date.now());
    setState('paused');
    document.title = title.current;
  };

  const mood = state === 'running' ? 'focus' : state === 'done' ? 'cheer' : state === 'paused' ? 'break' : 'idle';
  return (
    <section id="try-focus" aria-labelledby="try-h" className="relative z-[5] bg-[#fff6ee] px-5 pb-20 pt-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="lw-eyebrow"><span className="lw-eyebrow-n" aria-hidden>✦</span><span className="lw-eyebrow-t">try it now</span></p>
          <h2 id="try-h" className="lw-title-ink lw-h2">
            Try one session, <span className="sl-mark">right here</span>.
          </h2>
          <p className="lw-lede mt-4 max-w-md text-[#3b4a42]">
            Pick a length, press start and give one thing your full attention. No account needed; nothing is saved. In StudyLand, every session like this grows your little world.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={start} className="lw-btn lw-btn-primary">
              start my world
            </Link>
          </div>
        </div>

        <div className="lw-paper relative mx-auto flex w-full max-w-[30rem] flex-col items-center gap-5 rounded-[2rem] px-6 py-7">
          <div role="radiogroup" aria-label="Session length" className="flex gap-2">
            {PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={min === m}
                onClick={() => pick(m)}
                disabled={state === 'running'}
                className={`rounded-full border-[2.5px] border-[#1d2a24] px-4 py-1.5 font-display text-[0.95rem] font-bold transition disabled:opacity-50 ${min === m ? 'bg-[#ffd23f] shadow-[2px_3px_0_#1d2a24]' : 'bg-[#fff8ec] hover:-translate-y-0.5'}`}
              >
                {m} min
              </button>
            ))}
          </div>

          <div className="relative grid place-items-center">
            <svg viewBox="-150 -150 300 300" className="h-[17rem] w-[17rem]" aria-hidden>
              <circle r={R + 18} fill="#fffaf0" stroke="#1d2a24" strokeWidth={3} />
              <circle r={R} fill="none" stroke="#e7f3df" strokeWidth={18} />
              <circle r={R} fill="none" stroke="#46a83a" strokeWidth={18} strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - pct)} transform="rotate(-90)" style={{ transition: 'stroke-dashoffset .3s linear' }} />
            </svg>
            <div className="absolute flex flex-col items-center">
              <CritterArt kind="cat" mood={mood} size={70} />
              <p className="font-display text-[3.2rem] font-bold leading-none tabular-nums text-[#1d2a24]" role="timer" aria-live="off">
                {state === 'done' ? 'done!' : fmt(state === 'idle' ? total : left)}
              </p>
              <p className="mt-1 text-[13px] font-semibold text-[#5b6a62]">{state === 'running' ? 'focusing…' : state === 'paused' ? 'paused' : state === 'done' ? 'that was lovely' : 'ready when you are'}</p>
            </div>
          </div>

          <div className="flex gap-3">
            {state === 'running' ? (
              <button type="button" onClick={pause} className="lw-btn lw-btn-ghost h-12 px-7">
                pause
              </button>
            ) : (
              <button type="button" onClick={state === 'done' ? () => (pick(min), go()) : go} className="lw-btn lw-btn-primary h-12 px-7">
                {state === 'paused' ? 'resume' : state === 'done' ? 'again' : 'start'}
              </button>
            )}
            {state !== 'idle' && (
              <button type="button" onClick={() => pick(min)} className="lw-btn lw-btn-ghost h-12 px-6">
                reset
              </button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {state === 'done' ? 'Session finished.' : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
