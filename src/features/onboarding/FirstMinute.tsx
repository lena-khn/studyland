/**
 * The end of onboarding: one practice minute, then the first decoration on your own land.
 *
 * The minute is a warm-up and says so: it earns nothing, because real sessions start at ten. The
 * decoration is real. It's bought with the welcome gift and stays where it lands, so the first thing
 * anyone learns is the whole loop: focus, points, build. Every part can be skipped.
 */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ItemThumb } from '@/assets/registry';
import { Companion, type CompanionKind } from '@/assets/characters';
import { PointCoin } from '@/components/brand';
import { canPlaceObject, withObject } from '@/engine/layout';
import { landBounds } from '@/engine/land';
import { getItem } from '@/engine/catalog';
import { useGame } from '@/stores/game';
import { SPRING } from '@/lib/motion';
import { uid } from '@/lib/utils';
import { WorldButton } from '@/world/WorldUI';

const FIRST = ['flower-bed', 'bush', 'mailbox'];
const SECONDS = 60;

/** Puts one piece on the first free tile near the front of the lot. */
export function placeFirst(item: string): boolean {
  const g = useGame.getState();
  const b = landBounds(g.house);
  for (let y = b.y1 - 2; y >= b.y0; y--)
    for (let x = b.x0 + 1; x < b.x1; x++)
      if (canPlaceObject(g.house, item, 0, x, y, 0, 1).ok) return g.commitHouse(withObject(g.house, { id: uid('obj'), item, level: 0, x, y, rot: 0, color: 0 }), { label: `First decoration · ${getItem(item)?.name}` }).ok;
  return false;
}

const paper = 'w-full max-w-md rounded-sheet border-[2.5px] border-[#1d2a24] bg-[#fff8ec] p-5 text-center text-[#1d2a24] shadow-[4px_6px_0_#1d2a24]';

export function FirstMinute({ companion, reduced, onDone }: { companion: CompanionKind; reduced: boolean; onDone: () => void }) {
  const [step, setStep] = useState<'offer' | 'minute' | 'place'>('offer');
  const [left, setLeft] = useState(SECONDS);
  const [early, setEarly] = useState(false);
  const end = useRef(0);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // braces matter: newer browsers return a promise here, and React would call it as a cleanup and crash
    card.current?.scrollIntoView({ block: 'end', behavior: reduced ? 'auto' : 'smooth' });
  }, [step, reduced]);
  useEffect(() => {
    if (step !== 'minute') return;
    end.current = Date.now() + SECONDS * 1000;
    const t = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(s);
      if (!s) setStep('place');
    }, 250);
    return () => window.clearInterval(t);
  }, [step]);

  if (step === 'offer')
    return (
      <div className="flex flex-col items-center gap-3">
        <WorldButton onClick={() => setStep('minute')}>Try a one-minute warm-up</WorldButton>
        <button type="button" onClick={() => (setEarly(true), setStep('place'))} className="min-h-11 rounded-full bg-[#fff8ec] px-4 text-sm font-bold text-[#1d2a24] shadow-[0_0_0_2px_#1d2a24]">
          Skip to decorating
        </button>
      </div>
    );
  if (step === 'minute')
    return (
      <div ref={card} className={paper}>
        <svg viewBox="-22 -36 44 40" className="mx-auto h-24 w-auto" aria-hidden>
          <Companion kind={companion} mood="focus" />
        </svg>
        <p className="font-display text-5xl font-bold tabular-nums" role="timer">
          {left === 60 ? '1:00' : `0:${String(left).padStart(2, '0')}`}
        </p>
        <p className="mt-1">Breathe out. Think of the one thing you’ll study next.</p>
        <button type="button" onClick={() => (setEarly(true), setStep('place'))} className="mt-2 min-h-11 px-3 font-bold underline underline-offset-4">
          I’m ready now
        </button>
      </div>
    );
  return (
    <div ref={card} className={paper}>
      <h2 className="font-display text-2xl font-bold">{early ? 'Put something on your land' : 'That’s all focusing is.'}</h2>
      <p className="mt-1">{early ? 'It comes out of your welcome gift.' : 'From ten minutes on, every minute earns a Study Point. Spend a few of your welcome points now.'}</p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {FIRST.map((id, i) => {
          const it = getItem(id)!;
          return (
            <li key={id}>
              <motion.button
                type="button"
                initial={reduced ? false : { y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ ...SPRING.bouncy, delay: i * 0.07 }}
                onClick={() => {
                  placeFirst(id);
                  onDone();
                }}
                className="flex h-full w-full flex-col items-center gap-1 rounded-2xl border-2 border-[#1d2a24] bg-white p-2 hover:bg-[#fff3c4]"
              >
                <ItemThumb itemId={id} size={76} className="h-16 w-auto" />
                <span className="text-sm font-bold leading-tight">{it.name}</span>
                <span className="flex items-center gap-1 text-sm tabular-nums">
                  <PointCoin size={15} /> {it.price}
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={onDone} className="mt-3 min-h-11 px-3 font-bold underline underline-offset-4">
        Save my points
      </button>
    </div>
  );
}
