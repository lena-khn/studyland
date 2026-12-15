/**
 * Two things to touch on the landing page, drawn with the app's own house engine:
 *
 *  - PlayDemo: focus → points → unlock → place, in about fifteen seconds. Clearly a sample: nothing here
 *    reads or writes the visitor's timer, points or house.
 *  - Growth: the same plot on day 1, 7, 30 and 90. An example, and labelled as one.
 *
 * Loaded when the visitor gets near it (see Near.tsx), so the first screen never waits for the engine.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { HouseScene } from '@/engine/HouseScene';
import { withObject } from '@/engine/layout';
import { emptyHouse, type HouseLayout } from '@/engine/types';
import { ItemThumb } from '@/assets/registry';
import { CritterArt } from '@/assets/critters';
import { DEFAULT_AVATAR } from '@/assets/characters';
import { PointCoin } from '@/components/brand';
import { getItem } from '@/engine/catalog';
import { focusReward } from '@/game/economy';
import { freeHouse, plusHouse } from '@/features/house/demo';
import { SPRING } from '@/lib/motion';
import { track } from '@/services/analytics';
import { cn } from '@/lib/utils';
import { useLanding } from './stage';

const MEADOW = 'bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#dcebc8_100%)]';

/* ───────────────────────── play ───────────────────────── */
type Step = 'ready' | 'focus' | 'reward' | 'place' | 'done';
const SECONDS = 6;
const MINUTES = 25;
const PICKS = ['armchair', 'bookshelf', 'plant-monstera'].filter((id) => !!getItem(id));
const SPOTS: Record<string, [number, number]> = { armchair: [3, 3], bookshelf: [3, 1], 'plant-monstera': [1, 3] };

/** One warm little room from free pieces, with space for something new. */
function sampleRoom(): HouseLayout {
  const h = emptyHouse(6);
  for (let x = 1; x < 5; x++) for (let y = 1; y < 5; y++) h.floors[`0:${x},${y}`] = { m: 'floor-oak' };
  for (let i = 1; i < 5; i++) {
    h.walls[`0:h:${i},1`] = { m: 'wall-sage-leaf' };
    h.walls[`0:v:1,${i}`] = { m: 'wall-sage-leaf' };
  }
  h.walls['0:h:2,1'].open = 'window-square';
  h.objects.push({ id: 'd1', item: 'desk', level: 0, x: 1, y: 1, rot: 0, color: 0 }, { id: 'd2', item: 'rug-round', level: 0, x: 2, y: 2, rot: 0, color: 0 });
  h.objects = h.objects.filter((o) => getItem(o.item));
  return h;
}

export function PlayDemo({ start }: { start: string }) {
  const { reduced } = useLanding();
  const [step, setStep] = useState<Step>('ready');
  const [left, setLeft] = useState(SECONDS);
  const [pick, setPick] = useState<string | null>(null);
  const reward = focusReward(MINUTES).points;
  const room = useMemo(sampleRoom, []);
  const house = useMemo(() => {
    if (step !== 'done' || !pick) return room;
    const [x, y] = SPOTS[pick];
    return withObject(room, { id: 'demo-pick', item: pick, level: 0, x, y, rot: 0, color: 0 });
  }, [room, step, pick]);

  const ends = useRef(0);
  useEffect(() => {
    if (step !== 'focus') return;
    ends.current = Date.now() + SECONDS * 1000;
    const t = window.setInterval(() => {
      const s = Math.max(0, (ends.current - Date.now()) / 1000);
      setLeft(s);
      if (s === 0) setStep('reward');
    }, 100);
    return () => window.clearInterval(t);
  }, [step]);

  const again = () => {
    setPick(null);
    setLeft(SECONDS);
    setStep('ready');
  };
  // the sample runs 25 minutes' worth of clock in a few seconds
  const shown = Math.ceil((left / SECONDS) * MINUTES * 60);
  const clock = `${String(Math.floor(shown / 60)).padStart(2, '0')}:${String(shown % 60).padStart(2, '0')}`;
  const points = step === 'reward' || step === 'place' ? reward : 0;
  const mood = step === 'focus' ? 'focus' : step === 'reward' || step === 'done' ? 'cheer' : 'idle';

  return (
    <div className="lw-paper grid overflow-hidden rounded-[2rem] lg:grid-cols-[1.35fr_1fr]">
      <div className={cn('relative h-[19rem] border-b-[2.5px] border-[#1d2a24] sm:h-[24rem] lg:h-auto lg:min-h-[29rem] lg:border-b-0 lg:border-r-[2.5px]', MEADOW)}>
        <HouseScene
          house={house}
          view="interior"
          fit="content"
          interactive={false}
          setting="flat"
          avatar={{ cfg: DEFAULT_AVATAR, pose: step === 'focus' ? 'study' : step === 'done' ? 'wave' : 'stand' }}
          companion={COMPANION[mood]}
          reducedMotion={reduced}
          className="absolute inset-0 h-full w-full"
          ariaLabel="A sample room with a desk, a student and a cat"
        />
        <span className="lw-paper absolute left-3 top-3 rounded-full px-3 py-1 text-[13px] font-bold text-[#1d2a24]">Sample. Nothing is saved.</span>
        {points > 0 && (
          <motion.span initial={reduced ? false : { scale: 0.6, y: 10, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={SPRING.bouncy} className="lw-paper absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-lg font-bold tabular-nums text-[#1d2a24]">
            <PointCoin size={20} /> {points}
          </motion.span>
        )}
      </div>

      <div className="flex min-h-[20rem] flex-col justify-center gap-5 p-6 text-[#1d2a24] md:p-8" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="flex flex-col items-start gap-5">
            {step === 'ready' && (
              <>
                <p className="lw-title fw-clock text-[4.2rem]" role="timer">25:00</p>
                <p className="text-[1.05rem]">Press start and watch a {MINUTES}-minute session go by in {SECONDS} seconds.</p>
                <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep('focus')}>
                  Start a sample session
                </button>
              </>
            )}
            {step === 'focus' && (
              <>
                <p className="lw-title fw-clock text-[4.2rem] tabular-nums" role="timer" aria-live="off">{clock}</p>
                <div className="h-3 w-full max-w-xs overflow-hidden rounded-full border-2 border-[#1d2a24] bg-[#fff8ec]" aria-hidden>
                  <div className="h-full origin-left bg-[#46a83a]" style={{ transform: `scaleX(${1 - left / SECONDS})` }} />
                </div>
                <p className="text-[1.05rem]">Heads down. Mochi is reading too.</p>
              </>
            )}
            {step === 'reward' && (
              <>
                <h3 className="font-display text-[2rem] font-bold leading-tight">{reward} Study Points, one for every minute.</h3>
                <p className="text-[1.05rem]">Pick something for the room.</p>
                <div className="flex flex-wrap gap-3">
                  {PICKS.map((id) => (
                    <button key={id} type="button" onClick={() => (setPick(id), setStep('place'))} className="lw-paper flex w-28 flex-col items-center gap-1 rounded-2xl p-2 transition-transform hover:-translate-y-1">
                      <ItemThumb itemId={id} size={84} className="h-20 w-auto" />
                      <span className="text-center text-[13px] font-bold leading-tight">{getItem(id)!.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 'place' && pick && (
              <>
                <motion.div initial={reduced ? false : { rotate: -8, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }} transition={SPRING.bouncy}>
                  <ItemThumb itemId={pick} size={130} className="h-32 w-auto" />
                </motion.div>
                <h3 className="font-display text-[1.7rem] font-bold leading-tight">{getItem(pick)!.name} unlocked.</h3>
                <button type="button" className="lw-btn lw-btn-primary" onClick={() => (track('demo-finished'), setStep('done'))}>
                  Put it in the room
                </button>
              </>
            )}
            {step === 'done' && (
              <>
                <h3 className="font-display text-[2rem] font-bold leading-tight">That’s StudyLand. Every session leaves something behind.</h3>
                <div className="flex flex-wrap gap-3">
                  <Link to={start} className="lw-btn lw-btn-primary">
                    Start studying for free
                  </Link>
                  <button type="button" className="lw-btn lw-btn-ghost" onClick={again}>
                    Play again
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
// stable objects: the scene re-places a companion whenever it gets a new one
const COMPANION = {
  idle: { kind: 'cat', mood: 'idle' },
  focus: { kind: 'cat', mood: 'focus' },
  cheer: { kind: 'cat', mood: 'cheer' },
} as const;

/* ───────────────────────── growth ───────────────────────── */
function dayOne(): HouseLayout {
  return emptyHouse(8);
}
/** Day 7: one small room under a red roof. */
function daySeven(): HouseLayout {
  const h = emptyHouse(8);
  for (let x = 2; x < 5; x++) for (let y = 2; y < 5; y++) h.floors[`0:${x},${y}`] = { m: 'floor-oak' };
  for (let i = 2; i < 5; i++) {
    for (const y of [2, 5]) h.walls[`0:h:${i},${y}`] = { m: 'wall-cream' };
    for (const x of [2, 5]) h.walls[`0:v:${x},${i}`] = { m: 'wall-cream' };
    for (let y = 2; y < 5; y++) h.roofs[`0:${i},${y}`] = { m: 'roof-terracotta' };
  }
  h.walls['0:h:3,5'].open = 'door-wood';
  h.walls['0:v:5,3'].open = 'window-square';
  return h;
}

export function Growth() {
  const { reduced } = useLanding();
  const days = useMemo(
    () => [
      { day: 1, title: 'An empty plot', body: 'Thirty-six tiles of grass and a companion with opinions about them.', house: dayOne() },
      { day: 7, title: 'A small cottage', body: 'One room, one door, one window. It already feels like yours.', house: daySeven() },
      { day: 30, title: 'A garden and a furnished home', body: 'Two rooms, a path to the door, and flowers where the gaps were.', house: freeHouse() },
      { day: 90, title: 'Your own estate', body: 'This one has three storeys and a koi pond, using some Plus pieces. Yours will look like you.', house: plusHouse() },
    ],
    [],
  );
  const [i, setI] = useState(0);
  const d = days[i];
  return (
    <div className="lw-paper overflow-hidden rounded-[2rem]">
      <div className={cn('relative h-[20rem] sm:h-[27rem]', MEADOW)}>
        <AnimatePresence initial={false}>
          <motion.div key={d.day} className="absolute inset-0" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0.2 } : SPRING.soft}>
            <HouseScene house={d.house} view="exterior" fit="land" interactive={false} setting="flat" className="h-full w-full" ariaLabel={`Day ${d.day}: ${d.title}`} />
          </motion.div>
        </AnimatePresence>
        <div className="pointer-events-none absolute bottom-3 right-4 w-20 sm:w-28">
          <CritterArt kind="panda" mood={i === 3 ? 'cheer' : i ? 'happy' : 'idle'} size={110} className="h-auto w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-5 border-t-[2.5px] border-[#1d2a24] p-5 text-[#1d2a24] md:flex-row md:items-center md:justify-between md:p-7">
        <div className="md:max-w-md" aria-live="polite">
          <h3 className="font-display text-[1.6rem] font-bold leading-tight">{d.title}</h3>
          <p className="mt-1 text-[1rem]">{d.body}</p>
        </div>
        <div role="radiogroup" aria-label="Choose a day" className="flex gap-2">
          {days.map((x, n) => (
            <button key={x.day} type="button" role="radio" aria-checked={n === i} onClick={() => setI(n)} className={cn('min-h-12 flex-1 whitespace-nowrap rounded-full border-[2.5px] border-[#1d2a24] px-3.5 font-display font-bold transition-transform hover:-translate-y-0.5 md:flex-none', n === i ? 'bg-[#ffd23f] shadow-[2px_3px_0_#1d2a24]' : 'bg-[#fff8ec]')}>
              Day {x.day}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
