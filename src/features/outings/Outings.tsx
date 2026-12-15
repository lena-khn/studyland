/**
 * Companion outings: a short trip with your companion. Three small moments, each with a choice that
 * changes what happens, then a line to remember it by. No points, no streaks: it's a break.
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CritterArt } from '@/assets/critters';
import { coatColor } from '@/features/plus/coats';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { TrialChip } from '@/features/plus/TrialChip';
import { PlusBadge } from '@/features/plus/PlusMark';
import { Button, Modal } from '@/components/ui';
import { useGame } from '@/stores/game';
import { endUse, startUse, useAllowance } from '@/stores/plus';
import { SPRING, useReducedMotion } from '@/lib/motion';
import type { Mood } from '@/assets/characters';
import { OUTINGS, type OutingDef } from './trips';

function Trip({ outing, onClose }: { outing: OutingDef; onClose: (finished: boolean) => void }) {
  const companion = useGame((s) => s.companion);
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const n = (t: string) => t.replace(/\{n\}/g, companion.name);
  const over = i >= outing.beats.length;
  const beat = outing.beats[Math.min(i, outing.beats.length - 1)];
  const mood: Mood = over ? 'cheer' : pick === null ? 'idle' : beat.choices[pick].mood;
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-60 overflow-hidden rounded-tile shadow-[0_0_0_2px_var(--sl-outline)] sm:h-72">
        <PlaceVignette place={outing.place} />
        <motion.div key={`${i}-${pick}`} className="absolute bottom-[2%] left-1/2 w-[30%] max-w-[11rem] -translate-x-1/2" initial={reduced ? false : { y: 14, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={SPRING.bouncy}>
          <CritterArt kind={companion.kind} mood={mood} color={coatColor(companion.coat)} accessory={companion.accessory} size={180} className="h-auto w-full drop-shadow-[2px_3px_0_rgba(29,42,36,.2)]" />
        </motion.div>
        <span className="absolute left-3 top-3 flex gap-1.5 rounded-full bg-card px-2 py-1.5" role="img" aria-label={over ? 'Finished' : `Moment ${i + 1} of ${outing.beats.length}`}>
          {outing.beats.map((_, d) => (
            <span key={d} className="h-2.5 w-2.5 rounded-full shadow-[0_0_0_1.5px_var(--sl-outline)]" style={{ background: d < i || (d === i && pick !== null) ? 'var(--sl-honey)' : 'transparent' }} />
          ))}
        </span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={over ? 'end' : `${i}-${pick}`}
          aria-live="polite"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="flex min-h-[8.5rem] flex-col items-center gap-4 text-center"
        >
          <p className="max-w-md font-display text-[1.2rem] font-semibold leading-snug">{n(over ? outing.memory : pick === null ? beat.text : beat.choices[pick].then)}</p>
          {over ? (
            <Button autoFocus onClick={() => onClose(true)}>
              Head home
            </Button>
          ) : pick === null ? (
            <div className="flex flex-wrap justify-center gap-2">
              {beat.choices.map((c, k) => (
                <Button key={c.label} variant="secondary" onClick={() => setPick(k)}>
                  {n(c.label)}
                </Button>
              ))}
            </div>
          ) : (
            <Button
              autoFocus
              onClick={() => {
                setPick(null);
                setI(i + 1);
              }}
            >
              {i === outing.beats.length - 1 ? 'Pack up' : 'Go on'}
            </Button>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function Outings() {
  const name = useGame((s) => s.companion.name);
  const { left } = useAllowance('companion-outings');
  const [trip, setTrip] = useState<{ outing: OutingDef; ref: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useRef<string | null>(null);
  const finish = (done: boolean) => {
    if (live.current) void endUse('companion-outings', live.current, !done);
    live.current = null;
    setTrip(null);
  };
  // leaving the page ends the outing too
  useEffect(
    () => () => {
      if (live.current) void endUse('companion-outings', live.current, true);
    },
    [],
  );
  const go = async (o: OutingDef) => {
    setBusy(true);
    const ref = await startUse('companion-outings', {
      title: o.title,
      preview: (
        <span className="block h-52 w-72 overflow-hidden rounded-tile shadow-[0_0_0_2px_var(--sl-outline)]">
          <PlaceVignette place={o.place} />
        </span>
      ),
    });
    setBusy(false);
    if (!ref) return;
    live.current = ref;
    setTrip({ outing: o, ref });
  };
  return (
    <section aria-labelledby="outings-h" className="sl-surface rounded-sheet p-5 md:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="outings-h" className="font-display text-xl font-bold">
            Go out with {name}
          </h2>
          <p className="text-sm text-muted">A few minutes somewhere nice. Lovely in a long break.</p>
        </div>
        <TrialChip feature="companion-outings" />
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {OUTINGS.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void go(o)}
              className="group relative flex h-full w-full flex-col overflow-hidden rounded-tile bg-card text-left shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_45%,transparent)] transition hover:-translate-y-0.5"
            >
              <span className="block h-28 overflow-hidden">
                <PlaceVignette place={o.place} className="transition-transform duration-500 group-hover:scale-105" />
              </span>
              {left === 0 && <PlusBadge className="absolute right-2 top-2" size={22} locked />}
              <span className="px-3 py-2.5">
                <span className="block font-display font-bold leading-tight">{o.title}</span>
                <span className="block text-[12.5px] leading-snug text-muted">{o.blurb}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={!!trip} onClose={() => finish(false)} title={trip?.outing.title ?? ''} wide>
        {trip && <Trip key={trip.ref} outing={trip.outing} onClose={finish} />}
      </Modal>
    </section>
  );
}
