/**
 * The loading screen, after Ponpon Mania's preloader: a cream page, one ink
 * disc holding the mascot's face, and a hairline progress bar underneath.
 * While the world's sprites and fonts load, the panda runs through little
 * expressions (look around, blink, grin, sunglasses, wink), each change landing
 * with a tiny squash. The bar shows *real* progress (see preload.ts). On a warm
 * cache it never appears at all: no fake waiting.
 *
 * Exit: the panda grins, the disc squashes and shrinks to a point in the
 * middle of the page, exactly where the hero's cloud window then irises open,
 * so the disc seems to *become* the window. The loader's cream is the hero
 * mat's cream, so it simply fades out underneath.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from './motion';
import { assetsReady, onProgress } from './preload';

export type Face = 'look' | 'blink' | 'grin' | 'cool' | 'wink' | 'lookL';
const SEQ: Array<[Face, number]> = [
  ['look', 650],
  ['blink', 130],
  ['look', 500],
  ['lookL', 600],
  ['grin', 700],
  ['blink', 130],
  ['cool', 1000],
  ['wink', 450],
];
const SHOW_AFTER = 180; // ms: a warm cache finishes before this and the loader never shows

export function PandaFace({ face }: { face: Face }) {
  const ink = '#1d2a24';
  const lx = face === 'lookL' ? -3 : face === 'look' ? 2 : 0;
  const eye = (cx: number, closed: boolean) =>
    closed ? (
      <path d={`M${cx - 5} 2 q5 4 10 0`} stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    ) : (
      <>
        <circle cx={cx + lx} cy={1} r={3.6} fill="#fff" />
        <circle cx={cx + lx + 1} cy={0} r={1.2} fill={ink} />
      </>
    );
  return (
    <g>
      {/* ears */}
      <circle cx={-27} cy={-27} r={13} fill={ink} />
      <circle cx={27} cy={-27} r={13} fill={ink} />
      <circle cx={-27} cy={-27} r={13} fill="none" stroke="#fff8ec" strokeWidth={2.5} />
      <circle cx={27} cy={-27} r={13} fill="none" stroke="#fff8ec" strokeWidth={2.5} />
      {/* head */}
      <ellipse cx={0} cy={0} rx={40} ry={36} fill="#fff8ec" />
      {/* eye patches */}
      <ellipse cx={-15} cy={0} rx={10} ry={12} transform="rotate(-25 -15 0)" fill={ink} />
      <ellipse cx={15} cy={0} rx={10} ry={12} transform="rotate(25 15 0)" fill={ink} />
      {face === 'cool' ? (
        <g>
          <path d="M-30 -6 h60 v4 h-4 q0 14 -12 14 q-10 0 -12 -12 h-4 q-2 12 -12 12 q-12 0 -12 -14 h-4z" fill={ink} />
          <path d="M-22 -2 l6 0 M8 -2 l6 0" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        </g>
      ) : (
        <>
          {eye(-15, face === 'blink' || face === 'grin')}
          {eye(15, face === 'blink' || face === 'wink' || face === 'grin')}
        </>
      )}
      {/* cheeks */}
      <ellipse cx={-27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      <ellipse cx={27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      {/* nose + mouth */}
      <ellipse cx={0} cy={12} rx={4} ry={2.8} fill={ink} />
      {face === 'grin' || face === 'cool' ? (
        <path d="M-7 17 q7 9 14 0 z" fill={ink} />
      ) : (
        <path d="M-6 17 q3 3 6 0 q3 3 6 0" stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

export function Loader({ reduced, onDone }: { reduced: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [face, setFace] = useState<Face>('look');
  const [pct, setPct] = useState(0);

  // appear only if loading is genuinely taking a moment
  useEffect(() => {
    let ready = false;
    assetsReady.then(() => {
      ready = true;
    });
    const t = window.setTimeout(() => !ready && setVisible(true), SHOW_AFTER);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => onProgress((p) => setPct(Math.round(p * 100))), []);

  // cycle expressions, each with a little squash
  useEffect(() => {
    if (!visible || reduced) return;
    let i = 0;
    let t = 0;
    const step = () => {
      const [f, ms] = SEQ[i % SEQ.length];
      setFace(f);
      if (disc.current && f !== 'blink') gsap.fromTo(disc.current, { scaleY: 0.9, scaleX: 1.06 }, { scaleY: 1, scaleX: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)', overwrite: true });
      i++;
      t = window.setTimeout(step, ms);
    };
    step();
    return () => window.clearTimeout(t);
  }, [visible, reduced]);

  // exit: grin, squash, pop away, lift the page
  useLayoutEffect(() => {
    let cancelled = false;
    assetsReady.then(() => {
      if (cancelled) return;
      if (!root.current || !visible) {
        onDone();
        return;
      }
      setFace('grin');
      const tl = gsap.timeline({ onComplete: onDone });
      if (reduced) {
        tl.to(root.current, { autoAlpha: 0, duration: 0.3 });
        return;
      }
      tl.to(bar.current, { autoAlpha: 0, duration: 0.25 }, 0.25)
        .to(disc.current, { scaleY: 0.78, scaleX: 1.18, duration: 0.16, ease: 'power2.in' }, 0.3)
        .to(disc.current, { scale: 1.18, duration: 0.2, ease: 'back.out(3)' }, 0.46)
        .to(disc.current, { scale: 0, rotate: 30, duration: 0.32, ease: 'back.in(2.2)' }, 0.66)
        .to(root.current, { autoAlpha: 0, duration: 0.2, ease: 'none' }, 0.9);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, reduced, onDone]);

  if (!visible) return null;
  return (
    <div ref={root} className="fixed inset-0 z-[60] grid place-items-center bg-[#fff6ee]" role="status" aria-live="polite" aria-label={`Loading StudyLand, ${pct}%`}>
      <div className="flex flex-col items-center gap-9">
        <div ref={disc} className="grid h-[132px] w-[132px] place-items-center rounded-full bg-[#1d2a24]">
          <svg viewBox="-50 -50 100 100" className="h-[104px] w-[104px] overflow-visible" aria-hidden>
            <g transform="translate(0 6)">
              <PandaFace face={face} />
            </g>
          </svg>
        </div>
        <div ref={bar} className="h-[3px] w-[min(60vw,240px)] overflow-hidden rounded-full bg-[#1d2a24]/15">
          <div className="h-full origin-left rounded-full bg-[#1d2a24] transition-transform duration-300 ease-out" style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
      </div>
    </div>
  );
}
