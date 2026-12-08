/**
 * The panda hiding behind a bush. After the camera arrives it pops up and
 * waves; now and then it ducks down and peeks back out. `shy` (used in the
 * app shell) keeps it tucked away most of the time.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bush, Panda, type PandaMood } from './mascots';

export function PeekingPanda({ settled = true, hero = false, cheer = 0, reveal = false, reduced = false, shy = false }: { settled?: boolean; hero?: boolean; cheer?: number; reveal?: boolean; reduced?: boolean; shy?: boolean }) {
  const [pose, setPose] = useState<'hidden' | 'up' | 'peek'>(hero ? 'up' : 'hidden');
  const [mood, setMood] = useState<PandaMood>('wave');
  const timers = useRef<number[]>([]);
  const clipId = useId().replace(/:/g, '');
  useEffect(() => {
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    clear();
    if (!settled) return setPose(hero ? 'up' : 'hidden');
    if (reduced) {
      setPose(shy ? 'hidden' : 'up');
      return;
    }
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    const cycle = (t0: number) => {
      at(t0, () => (setPose('peek'), setMood('peek')));
      at(t0 + 1800, () => (setPose('up'), setMood('wave')));
      at(t0 + 8000, () => setMood('idle'));
      at(t0 + 15000, () => setPose('hidden'));
      at(t0 + 18500, () => cycle(0));
    };
    if (shy) {
      // in the app: stays tucked away, now and then peeks out and waves hello
      const shyCycle = (t0: number) => {
        at(t0, () => (setPose('peek'), setMood('peek')));
        at(t0 + 2600, () => (setPose('up'), setMood('wave')));
        at(t0 + 7000, () => setPose('hidden'));
        at(t0 + 7400, () => shyCycle(38000));
      };
      setPose('hidden');
      shyCycle(9000);
    } else if (hero) {
      setPose('up');
      at(9000, () => setMood('idle'));
      at(16000, () => setPose('hidden'));
      at(19000, () => cycle(0));
    } else cycle(250);
    return clear;
  }, [settled, hero, reduced, shy]);
  // a selection makes the panda pop up and cheer
  useEffect(() => {
    if (!cheer) return;
    setPose('up');
    setMood('happy');
  }, [cheer]);
  // world units: 0 = standing tall, 55 = just the eyes over the leaves, 200 = tucked away
  const y = pose === 'hidden' ? 200 : pose === 'peek' ? 55 : 0;
  return (
    <svg viewBox="-150 -245 300 290" className="sl-inked h-full w-full overflow-visible" aria-hidden>
      <defs>
        <clipPath id={clipId}>
          <rect x={-220} y={-420} width={440} height={460} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <motion.g initial={false} animate={{ y }} transition={{ duration: pose === 'peek' ? 1.2 : 0.8, ease: [0.3, 0.7, 0.3, 1] }}>
          <Panda mood={reveal ? 'happy' : mood} bush={false} />
        </motion.g>
      </g>
      <Bush x={10} y={34} s={1.05} />
    </svg>
  );
}

